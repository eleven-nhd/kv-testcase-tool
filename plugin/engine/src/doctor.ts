import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig, type Config } from './common.ts';
import { runtime } from './runtime.ts';
import { findPlaywright } from './playwright.ts';
import { resetApp, seedApp, sender, startApp, type App } from './server.ts';
import { loadVariant } from './variant.ts';

/** Với biến thể: chỉ kiểm bản đó khởi động, reset và nhận dữ liệu mẫu. */
export async function doctor(project: string, variant?: { name: string; file?: string }) {
  const checks: { name: string; ok: boolean; detail: string }[] = [];
  const check = async (name: string, action: () => unknown): Promise<boolean> => {
    try {
      checks.push({ name, ok: true, detail: String((await action()) ?? 'ok') });
      return true;
    } catch (error) {
      checks.push({ name, ok: false, detail: (error as Error).message });
      return false;
    }
  };
  await check('node', () => {
    const major = Number(process.versions.node.split('.')[0]);
    if (major < 22) throw new Error(`Cần Node 22 trở lên, đang là ${process.versions.node}`);
    return process.versions.node;
  });
  let config: Config | undefined;
  await check('config', () => {
    const base = loadConfig(project);
    config = variant ? loadVariant(project, base, variant.name, variant.file).config : base;
  });
  await check('playwright', () => findPlaywright(project));
  if (config) {
    const loaded = config;
    const temp = mkdtempSync(join(tmpdir(), 'qc-doctor-'));
    let app: App | undefined;
    try {
      if (await check('app', async () => { app = await startApp(loaded, project, join(temp, 'app.log')); })) {
        await check('reset', async () => {
          if (!loaded.reset) return 'không khai báo';
          await resetApp(loaded);
        });
        if (loaded.seed.length) {
          await check('seed', async () => {
            await resetApp(loaded);
            await seedApp(loaded);
            return `${loaded.seed.length} bước`;
          });
          const login = variant ? undefined : loaded.auth?.login;
          if (login) {
            for (const [name, user] of Object.entries(loaded.auth!.users)) {
              await check(`login ${name}`, async () => {
                await runtime.runLogin(sender(loaded.target.baseUrl), login, user);
              });
            }
          }
          await check('reset sau seed', () => resetApp(loaded));
        }
      }
    } finally {
      await app?.stop();
      rmSync(temp, { recursive: true, force: true });
    }
  }
  return { checks, ok: checks.every((c) => c.ok) };
}
