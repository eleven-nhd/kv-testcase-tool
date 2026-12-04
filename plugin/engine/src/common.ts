import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { analyzeSuite, compareSuites, type FileResult, type GuardOptions, type Violation } from './guard.ts';

export class InputError extends Error {}
export class EnvError extends Error {}
export class LimitError extends Error {}

export interface Config {
  allowedHosts: string[];
  maxRepair: number;
  target: {
    mode: 'managed' | 'external';
    command: string[];
    cwd: string;
    env: Record<string, string>;
    port: number;
    health: string;
    baseUrl: string;
  };
  reset: { method: string; path: string } | null;
  startUrl: string;
  seed: { method: string; path: string; body?: unknown }[];
}

export const MAX_REPAIR = 2;

export const configPathOf = (project: string) => join(project, 'qc', 'qc.config.json');

export function loadConfig(project: string): Config {
  const path = configPathOf(project);
  if (!existsSync(path)) throw new InputError(`Không có ${path}`);
  let raw: any;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new InputError(`qc.config.json không phải JSON hợp lệ: ${(error as Error).message}`);
  }
  const need = (ok: boolean, field: string) => {
    if (!ok) throw new InputError(`qc.config.json thiếu hoặc sai trường "${field}"`);
  };
  const strings = (v: unknown) => Array.isArray(v) && v.every((s) => typeof s === 'string');
  need(strings(raw.allowedHosts), 'allowedHosts');
  const t = raw.target ?? {};
  const mode = t.mode ?? 'managed';
  need(mode === 'managed' || mode === 'external', 'target.mode');
  need(typeof t.health === 'string', 'target.health');
  if (mode === 'managed') {
    need(strings(t.command) && t.command.length > 0, 'target.command');
    need(Number.isInteger(t.port), 'target.port');
  } else need(typeof t.baseUrl === 'string', 'target.baseUrl');
  const baseUrl: string = mode === 'managed' ? `http://localhost:${t.port}` : t.baseUrl.replace(/\/+$/, '');
  const allowedHosts: string[] = raw.allowedHosts.map((h: string) => h.toLowerCase());
  let host: string;
  try {
    host = new URL(baseUrl).hostname;
  } catch {
    throw new InputError(`target.baseUrl không hợp lệ: ${baseUrl}`);
  }
  need(allowedHosts.includes(host), `allowedHosts (phải chứa "${host}")`);
  if (raw.reset) need(typeof raw.reset.method === 'string' && /^\/(?!\/)/.test(raw.reset.path ?? ''), 'reset');
  const local = (p: unknown) => typeof p === 'string' && /^\/(?!\/)/.test(p);
  const startUrl = raw.startUrl ?? '/';
  need(local(startUrl), 'startUrl');
  const seed = raw.seed ?? [];
  need(Array.isArray(seed) && seed.every((s) => typeof s?.method === 'string' && local(s.path)), 'seed');
  const maxRepair = raw.maxRepair ?? 2;
  need(Number.isInteger(maxRepair) && maxRepair >= 0 && maxRepair <= MAX_REPAIR, `maxRepair (từ 0 đến ${MAX_REPAIR})`);
  return {
    allowedHosts,
    maxRepair,
    target: {
      mode, baseUrl, health: t.health,
      command: t.command ?? [], cwd: t.cwd ?? '.', env: t.env ?? {}, port: t.port ?? 0,
    },
    reset: raw.reset ?? null,
    startUrl,
    seed,
  };
}

export function checkPbi(pbi: string | undefined): string {
  if (!pbi || !/^[A-Za-z0-9_]+$/.test(pbi)) throw new InputError('Cần --pbi <mã> (chữ, số, gạch dưới)');
  return pbi;
}

export const pbiDir = (project: string, pbi: string) => join(project, 'qc', 'pbi', pbi);

/** File phía trên thư mục test có thể đổi cách nạp "@playwright/test": có mặt thì không đo. */
export function assertNoForeignModules(project: string, pbi: string): void {
  const found: string[] = [];
  for (const dir of [join(project, 'qc'), join(project, 'qc', 'pbi'), pbiDir(project, pbi)]) {
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === 'package.json' || /^(?:ts|js)config.*\.json$/.test(name)) {
        found.push(relative(project, join(dir, name)).replaceAll('\\', '/'));
      }
    }
  }
  if (found.length) {
    throw new InputError(`Không được có ${found.join(', ')}: chúng có thể thay "@playwright/test" khi chạy test. Hãy kiểm tra rồi xóa tay.`);
  }
}

export interface Suite {
  files: { file: string; text: string }[];
  stray: string[];
}

/** Đọc bộ test. Thư mục _qc do engine sinh nên không tính. */
export function readSuite(dir: string): Suite {
  const files: Suite['files'] = [];
  const stray: string[] = [];
  const walk = (current: string) => {
    for (const name of readdirSync(current).sort()) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) {
        if (!(current === dir && name === '_qc')) walk(path);
        continue;
      }
      const file = relative(dir, path).replaceAll('\\', '/');
      if (name.endsWith('.spec.ts')) files.push({ file, text: readFileSync(path, 'utf8') });
      else if (!name.endsWith('.md')) stray.push(file);
    }
  };
  walk(dir);
  return { files, stray };
}

export const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

/** Chuẩn hóa xuống dòng trước khi băm, để checkout CRLF hay LF cho cùng hash. */
export const textHash = (text: string) => sha256(text.replaceAll('\r\n', '\n'));

export const fileHash = (path: string) => existsSync(path) ? textHash(readFileSync(path, 'utf8')) : null;

export function suiteHash(suite: Suite): string {
  return sha256(JSON.stringify([suite.files.map((f) => [f.file, textHash(f.text)]), suite.stray]));
}

export interface Checked {
  results: FileResult[];
  violations: Violation[];
  rejected: string[];
}

export function checkSuite(suite: Suite, opts: GuardOptions, baseline?: Suite, frozen?: ReadonlySet<string>): Checked {
  const results = analyzeSuite(suite.files, opts);
  const violations = results.flatMap((r) => r.violations);
  for (const file of suite.stray) {
    // File lạ (tsconfig, package.json, .js...) có thể đổi cách nạp test.
    violations.push({ rule: 'G1', severity: 'error', file, line: 1, message: 'Chỉ cho phép file *.spec.ts và *.md' });
  }
  if (baseline) violations.push(...compareSuites(analyzeSuite(baseline.files, opts), results, frozen));
  const rejected = [...new Set(violations.filter((v) => v.severity === 'error' && v.scope !== 'test').map((v) => v.file))].sort();
  return { results, violations, rejected };
}
