// Chạy từng file test bằng Playwright của project và đọc báo cáo thô do reporter của engine ghi.
// Chạy từng file vì một file lỗi nạp sẽ làm Playwright bỏ cả lượt.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { classify, describeVacuous, stripAnsi, type RawResult, type TestClass } from './classify.ts';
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

// actionTimeout phải nhỏ hơn timeout của test, để thao tác hỏng luôn cho cùng một loại lỗi.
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
  reporter: [['./reporter.mjs']],
  use: { actionTimeout: 10_000, baseURL: ` + JSON.stringify(baseUrl) + ` },
};
`;

// Reporter ghi dữ liệu thô: bước expect nào đã chạy, lỗi nào phát ra trong hook, mọi lần thử của một test.
const REPORTER = `import { writeFileSync } from 'node:fs';

export default class QcReporter {
  tests = new Map();
  errors = [];

  onTestEnd(test, result) {
    let expects = 0;
    let swallowed = 0;
    let hookFailed = false;
    const lines = [];
    const walk = (steps, inHook, inExpect) => {
      for (const step of steps) {
        const isExpect = step.category === 'expect';
        const hook = inHook || step.category === 'hook';
        if (!inHook && step.category === 'hook' && step.error) hookFailed = true;
        if (isExpect && step.duration >= 0) {
          if (!hook && step.location?.file === test.location.file) lines.push(step.location.line);
          if (!inExpect) {
            if (!hook) expects++;
            if (step.error) swallowed++;
            if (hook && step.error) hookFailed = true;
          }
        }
        walk(step.steps, hook, inExpect || isExpect);
      }
    };
    walk(result.steps, false, false);
    const errors = result.errors.map((e) => String(e.message ?? e.value ?? ''));
    const entry = this.tests.get(test.id) ?? { title: test.title, results: [] };
    entry.results.push({ status: result.status, errors, expects, swallowed, hookFailed, lines });
    this.tests.set(test.id, entry);
  }

  onError(error) {
    this.errors.push(String(error.message ?? error.value ?? ''));
  }

  onEnd() {
    const report = { schema: 'qc.raw/1', tests: [...this.tests.values()], errors: this.errors };
    writeFileSync(process.env.QC_REPORT, JSON.stringify(report, null, 1) + '\\n');
  }

  printsToStdio() {
    return false;
  }
}
`;

/** Sinh lại tests/_qc: helper reset, cấu hình Playwright, tsconfig, reporter. Ghi đè mọi thứ trong đó. */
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
  writeFileSync(join(dir, 'reporter.mjs'), REPORTER);
  // Ép Playwright dùng tsconfig này, để "paths" trong tsconfig nào khác không thay được "@playwright/test".
  writeFileSync(join(dir, 'tsconfig.json'), '{ "compilerOptions": {} }\n');
  return configPath;
}

export interface Outcome {
  title: string;
  class: TestClass;
  message: string;
  retried: boolean;
  lines: number[];
}

export interface FileRun {
  outcomes: Outcome[];
  loadError: string | null;
}

export async function runFile(args: {
  cli: string; configPath: string; project: string; filePath: string; reportPath: string; outputDir: string;
  timeoutMs?: number;
}): Promise<void> {
  rmSync(args.reportPath, { force: true }); // không bao giờ đọc lại báo cáo cũ
  const env = cleanEnv({
    QC_FILE: args.filePath, QC_REPORT: args.reportPath, QC_OUTPUT: args.outputDir, FORCE_COLOR: '0',
  });
  const tsconfig = join(dirname(args.configPath), 'tsconfig.json');
  let output = '';
  await new Promise<void>((done, fail) => {
    const child = spawn(process.execPath, [args.cli, 'test', '--config', args.configPath, '--tsconfig', tsconfig], {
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
}

export const readReport = (path: string): FileRun => parseReport(JSON.parse(readFileSync(path, 'utf8')));

export function parseReport(report: any): FileRun {
  const outcomes: Outcome[] = (report.tests ?? []).map((t: any) => {
    // Luôn lấy lần thử đầu; có thử lại nghĩa là test không ổn định.
    const first: RawResult = t.results?.[0]
      ?? { status: 'skipped', errors: [], expects: 0, swallowed: 0, hookFailed: false, lines: [] };
    const cls = classify(first);
    const message = cls === 'vacuous' ? describeVacuous(first) : stripAnsi(first.errors.join('\n'));
    return {
      title: t.title, class: cls, message: message.slice(0, 2000),
      retried: (t.results?.length ?? 0) > 1, lines: first.lines,
    };
  });
  const top = (report.errors ?? []).map((e: any) => stripAnsi(String(e))).join('\n');
  return { outcomes, loadError: outcomes.length === 0 ? (top || 'Không nạp được test nào').slice(0, 2000) : null };
}
