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
import { resetApp, startApp } from './server.ts';

async function seedData(config: Config): Promise<void> {
  for (const s of config.seed) {
    const res = await fetch(config.target.baseUrl + s.path, {
      method: s.method,
      headers: s.body === undefined ? {} : { 'content-type': 'application/json' },
      body: s.body === undefined ? undefined : JSON.stringify(s.body),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new EnvError(`Dữ liệu mẫu ${s.method} ${s.path} trả mã ${res.status}`);
  }
}

export async function snapshot(project: string, pbi: string, requested: string[]) {
  const config = loadConfig(project);
  const paths = requested.length ? requested : [config.startUrl];
  for (const p of paths) {
    if (!/^\/(?!\/)/.test(p)) throw new InputError(`Đường dẫn phải bắt đầu bằng "/": ${p}`);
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
      const context = await browser.newContext({ baseURL: config.target.baseUrl });
      await context.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (config.allowedHosts.includes(url.hostname)) return route.continue();
        blocked.add(url.hostname);
        return route.abort();
      });
      const page = await context.newPage();
      const capture = async (state: string) => {
        for (const path of paths) {
          await page.goto(path, { waitUntil: 'networkidle', timeout: 20_000 });
          pages.push({ path, state, aria: await page.locator('body').ariaSnapshot() });
        }
      };
      await capture('sau reset');
      if (config.seed.length) {
        await seedData(config);
        await capture('có dữ liệu mẫu');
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
