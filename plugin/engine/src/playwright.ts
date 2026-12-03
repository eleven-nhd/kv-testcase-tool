// Chạy từng file test bằng Playwright của project và đọc báo cáo JSON.
// Chạy từng file vì một file lỗi nạp sẽ làm Playwright bỏ cả lượt.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { classify, stripAnsi, type TestClass } from './classify.ts';
import { EnvError, type Config } from './common.ts';
import { cleanEnv } from './server.ts';

const MARKER = '.qc-engine';

export function findPlaywright(project: string): string {
  try {
    const manifest = createRequire(join(project, 'noop.js')).resolve('@playwright/test/package.json');
    return join(dirname(manifest), 'cli.js');
  } catch {
    throw new EnvError('Project chưa cài @playwright/test. Chạy: npm i -D @playwright/test');
  }
}

const CONFIG = (baseUrl: string) => String.raw`const escape = (s) => s.replace(/[.*+?^$` + String.raw`{}()|[\]\\]/g, '\\$&');

export default {
  testDir: '..',
  testMatch: new RegExp(escape(process.env.QC_FILE) + '$'),
  workers: 1,
  retries: 0,
  fullyParallel: false,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  outputDir: process.env.QC_OUTPUT,
  reporter: [['json', { outputFile: process.env.QC_REPORT }]],
  use: { baseURL: ` + JSON.stringify(baseUrl) + ` },
};
`;

/** Sinh lại tests/_qc: helper reset và cấu hình Playwright. Ghi đè mọi thứ trong đó. */
export function writeHarness(testsDir: string, config: Config): string {
  const dir = join(testsDir, '_qc');
  if (existsSync(dir)) {
    if (!existsSync(join(dir, MARKER))) {
      throw new EnvError(`${dir} không do engine tạo. Engine không xóa thư mục lạ; hãy kiểm tra rồi xóa tay.`);
    }
    rmSync(dir, { recursive: true, force: true });
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, MARKER), 'Thư mục do QC engine sinh, sẽ bị ghi đè mỗi lần chạy.\n');

  const reset = config.reset
    ? `  const res = await request.fetch(${JSON.stringify(config.reset.path)}, { method: ${JSON.stringify(config.reset.method)} });
  if (!res.ok()) throw new Error('QC_RESET_FAILED: mã ' + res.status());`
    : `  void request;
  throw new Error('QC_RESET_FAILED: qc.config.json không khai báo reset');`;
  writeFileSync(join(dir, 'helpers.ts'), `import type { APIRequestContext } from '@playwright/test';

export async function resetApp(request: APIRequestContext): Promise<void> {
${reset}
}
`);

  const configPath = join(dir, 'playwright.config.mjs');
  writeFileSync(configPath, CONFIG(config.target.baseUrl));
  return configPath;
}

export interface Outcome {
  title: string;
  class: TestClass;
  message: string;
}

export interface FileRun {
  outcomes: Outcome[];
  loadError: string | null;
}

export async function runFile(args: {
  cli: string; configPath: string; project: string; filePath: string; reportPath: string; outputDir: string;
  timeoutMs?: number;
}): Promise<FileRun> {
  rmSync(args.reportPath, { force: true }); // không bao giờ đọc lại báo cáo cũ
  const env = cleanEnv({
    QC_FILE: args.filePath, QC_REPORT: args.reportPath, QC_OUTPUT: args.outputDir, FORCE_COLOR: '0',
  });
  let output = '';
  await new Promise<void>((done, fail) => {
    const child = spawn(process.execPath, [args.cli, 'test', '--config', args.configPath], {
      cwd: args.project, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    });
    const keep = (chunk: Buffer) => { output = (output + chunk.toString()).slice(-4000); };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    const timer = setTimeout(() => child.kill('SIGKILL'), args.timeoutMs ?? 15 * 60_000);
    child.once('error', fail);
    child.once('close', () => { clearTimeout(timer); done(); });
  });
  if (!existsSync(args.reportPath)) {
    throw new EnvError(`Playwright không tạo báo cáo. Đầu ra:\n${stripAnsi(output)}`);
  }
  return parseReport(JSON.parse(readFileSync(args.reportPath, 'utf8')));
}

export function parseReport(report: any): FileRun {
  const outcomes: Outcome[] = [];
  const walk = (suite: any) => {
    for (const spec of suite.specs ?? []) {
      const result = spec.tests?.[0]?.results?.at(-1);
      const errors: string[] = (result?.errors ?? []).map((e: any) => String(e.message ?? ''));
      if (!errors.length && result?.error?.message) errors.push(String(result.error.message));
      outcomes.push({
        title: spec.title,
        class: classify(result?.status ?? 'skipped', errors),
        message: stripAnsi(errors.join('\n')).slice(0, 2000),
      });
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of report.suites ?? []) walk(suite);
  const top = (report.errors ?? []).map((e: any) => stripAnsi(String(e.message ?? ''))).join('\n');
  return { outcomes, loadError: outcomes.length === 0 ? (top || 'Không nạp được test nào').slice(0, 2000) : null };
}
