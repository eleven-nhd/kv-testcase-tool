// Chụp cây accessibility của trang để Claude đặt locator theo trang thật thay vì đoán.
// Cây accessibility không chứa script hay mã nguồn của trang.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type * as Playwright from '@playwright/test';
import { EnvError, InputError, loadConfig, pbiDir, type Config } from './common.ts';
import { stripAnsi } from './classify.ts';
import { findPlaywright } from './playwright.ts';
import { runtime } from './runtime.ts';
import { resetApp, seedApp, startApp } from './server.ts';

export async function snapshot(project: string, pbi: string, requested: string[], as?: string) {
  const config = loadConfig(project);
  // Git Bash đổi tham số bắt đầu bằng "/" thành đường dẫn Windows, nên nhận cả dạng không có "/" đầu.
  const paths = requested.length
    ? requested.map((p) => p === '.' || p === './' ? '/' : /^(?:\/|[a-z][a-z0-9+.-]*:)/i.test(p) ? p : `/${p}`)
    : [config.startUrl];
  for (const p of paths) {
    if (!/^\/(?!\/)/.test(p)) {
      throw new InputError(`Đường dẫn phải là đường dẫn trong app, ví dụ "books" hoặc "./" cho trang gốc: ${p}`);
    }
  }
  const user = as === undefined ? undefined : config.auth?.users[as];
  if (as !== undefined && (!user || !config.auth?.ui)) {
    throw new InputError(`--as ${as}: cần auth.users.${as} và auth.ui trong qc.config.json`);
  }
  findPlaywright(project);
  const { chromium } = createRequire(join(project, 'noop.js'))('@playwright/test') as typeof Playwright;

  const temp = mkdtempSync(join(tmpdir(), 'qc-snapshot-'));
  const app = await startApp(config, project, join(temp, 'app.log'));
  const pages: { path: string; state: string; aria: string }[] = [];
  const blocked = new Set<string>();
  try {
    await resetApp(config);
    const browser = await chromium.launch().catch((error: Error) => {
      throw new EnvError(`Không mở được trình duyệt. Chạy: npx playwright install chromium\n${stripAnsi(error.message).slice(0, 500)}`);
    });
    try {
      const context = await browser.newContext({ baseURL: config.target.baseUrl, ...config.browser });
      await context.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (config.allowedHosts.includes(url.hostname)) return route.continue();
        blocked.add(url.hostname);
        return route.abort();
      });
      const page = await context.newPage();
      const capture = async (state: string, vars: Record<string, unknown>) => {
        for (const wanted of paths) {
          let path: string;
          try {
            path = runtime.fill(wanted, vars);
          } catch (error) {
            throw new InputError(`Đường dẫn ${wanted}: ${(error as Error).message}`);
          }
          await page.goto(path, { waitUntil: 'networkidle', timeout: 20_000 });
          pages.push({ path: wanted, state, aria: await page.locator('body').ariaSnapshot() });
        }
      };
      // Đường dẫn có chỗ thế {{tên}} hoặc cần đăng nhập thì chỉ chụp được sau khi có dữ liệu mẫu.
      const needsData = user !== undefined || paths.some((p) => p.includes('{{'));
      if (!needsData) await capture('sau reset', {});
      if (config.seed.length || needsData) {
        const vars = config.seed.length ? await seedApp(config) : {};
        if (user) {
          await runtime.uiLogin(page, config.auth!.ui!, user).catch((error: Error) => {
            throw new EnvError(`Đăng nhập giao diện bằng "${as}" thất bại: ${stripAnsi(error.message).slice(0, 500)}`);
          });
        }
        const state = config.seed.length ? 'có dữ liệu mẫu' : 'sau reset';
        await capture(user ? `${state}, đăng nhập "${as}"` : state, vars);
        await resetApp(config);
      }
    } finally {
      await browser.close();
    }
  } finally {
    await app.stop();
    rmSync(temp, { recursive: true, force: true });
  }

  const dir = join(pbiDir(project, pbi), 'snapshots');
  mkdirSync(dir, { recursive: true });
  const body = pages.map((p) => `## ${p.path} (${p.state})\n\n\`\`\`yaml\n${p.aria}\n\`\`\``).join('\n\n');
  writeFileSync(join(dir, 'ui.md'), `# Cây accessibility, engine chụp\n\nĐây là hành vi hiện tại của app: dùng để đặt locator, **không** dùng làm kỳ vọng.\n\n${body}\n`);
  return { file: `qc/pbi/${pbi}/snapshots/ui.md`, pages: pages.length, blockedHosts: [...blocked] };
}
