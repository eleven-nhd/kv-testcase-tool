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
}

export function loadConfig(project: string): Config {
  const path = join(project, 'qc', 'qc.config.json');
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
  const maxRepair = raw.maxRepair ?? 2;
  need(Number.isInteger(maxRepair) && maxRepair >= 0, 'maxRepair');
  return {
    allowedHosts,
    maxRepair,
    target: {
      mode, baseUrl, health: t.health,
      command: t.command ?? [], cwd: t.cwd ?? '.', env: t.env ?? {}, port: t.port ?? 0,
    },
    reset: raw.reset ?? null,
  };
}

export function checkPbi(pbi: string | undefined): string {
  if (!pbi || !/^[A-Za-z0-9_]+$/.test(pbi)) throw new InputError('Cần --pbi <mã> (chữ, số, gạch dưới)');
  return pbi;
}

export const pbiDir = (project: string, pbi: string) => join(project, 'qc', 'pbi', pbi);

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

export function suiteHash(suite: Suite): string {
  return sha256(JSON.stringify([suite.files.map((f) => [f.file, sha256(f.text)]), suite.stray]));
}

export interface Checked {
  results: FileResult[];
  violations: Violation[];
  rejected: string[];
}

export function checkSuite(suite: Suite, opts: GuardOptions, baseline?: Suite): Checked {
  const results = analyzeSuite(suite.files, opts);
  const violations = results.flatMap((r) => r.violations);
  for (const file of suite.stray) {
    // File lạ (tsconfig, package.json, .js...) có thể đổi cách nạp test.
    violations.push({ rule: 'G1', severity: 'error', file, line: 1, message: 'Chỉ cho phép file *.spec.ts và *.md' });
  }
  if (baseline) violations.push(...compareSuites(analyzeSuite(baseline.files, opts), results));
  const rejected = [...new Set(violations.filter((v) => v.severity === 'error').map((v) => v.file))].sort();
  return { results, violations, rejected };
}
