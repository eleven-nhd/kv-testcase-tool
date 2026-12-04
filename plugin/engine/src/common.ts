import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { analyzeSuite, compareSuites, DEFAULT_ADMIN_PATHS, type FileResult, type GuardOptions, type Violation } from './guard.ts';
import type { Auth, SeedStep } from './runtime.ts';

export class InputError extends Error {}
export class EnvError extends Error {}
export class LimitError extends Error {}

export interface Target {
  mode: 'managed' | 'external';
  command: string[];
  cwd: string;
  env: Record<string, string>;
  host: string;
  port: number;
  health: string;
  healthExpect: Record<string, unknown> | null; // trường JSON của health phải đúng, để không đo nhầm bản
  baseUrl: string;
  root?: string; // gốc để tính đường dẫn tương đối; mặc định là project
}

export interface Config {
  allowedHosts: string[];
  maxRepair: number;
  target: Target;
  reset: { method: string; path: string; headers?: Record<string, string> } | null;
  startUrl: string;
  seed: SeedStep[];
  auth: Auth | null;
  browser: { locale?: string; timezoneId?: string };
  guard: { adminPaths: string[]; secrets: string[] };
}

export const MAX_REPAIR = 2;

export const configPathOf = (project: string) => join(project, 'qc', 'qc.config.json');

export function readConfigFile(path: string): any {
  if (!existsSync(path)) throw new InputError(`Không có ${path}`);
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new InputError(`${path} không phải JSON hợp lệ: ${(error as Error).message}`);
  }
}

export const loadConfig = (project: string): Config => parseConfig(readConfigFile(configPathOf(project)));

/** Băm config trừ "variants": khai báo thêm biến thể để chấm không đổi cách test chạy trên bản gốc. */
export function coreConfigHash(project: string): string {
  const { variants, ...core } = readConfigFile(configPathOf(project));
  return sha256(JSON.stringify(core));
}

const isObject = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStringMap = (v: unknown) => isObject(v) && Object.values(v).every((s) => typeof s === 'string');
const isLocal = (p: unknown) => typeof p === 'string' && /^\/(?!\/)/.test(p);
const templates = (v: unknown) => [...JSON.stringify(v ?? null).matchAll(/\{\{\s*([\w-]+)\s*\}\}/g)].map((m) => m[1]!);
const isLocate = (v: any) => ['role', 'label', 'placeholder', 'text', 'testid'].includes(v?.by)
  && (v.by === 'role' ? typeof v.role === 'string' : typeof v.name === 'string');

function checkSeed(seed: any, need: (ok: boolean, field: string) => void): void {
  need(Array.isArray(seed) && seed.every((s) => typeof s?.method === 'string' && isLocal(s.path)), 'seed');
  const saved = new Set<string>();
  (seed as SeedStep[]).forEach((s, i) => {
    need(s.headers === undefined || isStringMap(s.headers), `seed[${i}].headers`);
    need(s.save === undefined || (isStringMap(s.save) && Object.keys(s.save).every((k) => /^\w+$/.test(k))),
      `seed[${i}].save (tên chỉ gồm chữ, số, gạch dưới)`);
    const unknown = templates([s.path, s.headers, s.body]).find((n) => !saved.has(n));
    need(!unknown, `seed[${i}]: "{{${unknown}}}" chưa được bước trước lưu`);
    Object.keys(s.save ?? {}).forEach((k) => saved.add(k));
  });
}

function checkAuth(auth: any, need: (ok: boolean, field: string) => void): void {
  need(isObject(auth) && isObject(auth.users) && Object.values(auth.users).every(isStringMap), 'auth.users');
  const { login, ui } = auth;
  if (login) {
    need(typeof login.method === 'string' && isLocal(login.path) && typeof login.token === 'string', 'auth.login');
    need(login.headers === undefined || isStringMap(login.headers), 'auth.login.headers');
  }
  if (ui) {
    need(isLocal(ui.path) && Array.isArray(ui.steps) && ui.steps.every((s: any) => isLocate(s)
      && ['fill', 'click', 'check'].includes(s.action) && (s.action !== 'fill' || typeof s.value === 'string')), 'auth.ui.steps');
    need(isObject(ui.done) && (isLocal(ui.done.url) || isLocate(ui.done)), 'auth.ui.done (url hoặc locator)');
  }
}

export function parseConfig(raw: any): Config {
  const need = (ok: boolean, field: string) => {
    if (!ok) throw new InputError(`qc.config.json thiếu hoặc sai trường "${field}"`);
  };
  const strings = (v: unknown) => Array.isArray(v) && v.every((s) => typeof s === 'string');
  need(strings(raw.allowedHosts), 'allowedHosts');
  const t = raw.target ?? {};
  const mode = t.mode ?? 'managed';
  need(mode === 'managed' || mode === 'external', 'target.mode');
  need(typeof t.health === 'string', 'target.health');
  need(t.healthExpect === undefined || isObject(t.healthExpect), 'target.healthExpect');
  need(t.env === undefined || isObject(t.env), 'target.env');
  const hostName = t.host ?? 'localhost';
  need(typeof hostName === 'string' && /^[A-Za-z0-9.-]+$/.test(hostName), 'target.host');
  if (mode === 'managed') {
    need(strings(t.command) && t.command.length > 0, 'target.command');
    need(Number.isInteger(t.port), 'target.port');
  } else need(typeof t.baseUrl === 'string', 'target.baseUrl');
  const baseUrl: string = mode === 'managed' ? `http://${hostName}:${t.port}` : t.baseUrl.replace(/\/+$/, '');
  const allowedHosts: string[] = raw.allowedHosts.map((h: string) => h.toLowerCase());
  let host: string;
  try {
    host = new URL(baseUrl).hostname;
  } catch {
    throw new InputError(`target.baseUrl không hợp lệ: ${baseUrl}`);
  }
  need(allowedHosts.includes(host), `allowedHosts (phải chứa "${host}")`);
  if (raw.reset) {
    need(typeof raw.reset.method === 'string' && isLocal(raw.reset.path), 'reset');
    need(raw.reset.headers === undefined || isStringMap(raw.reset.headers), 'reset.headers');
  }
  const startUrl = raw.startUrl ?? '/';
  need(isLocal(startUrl), 'startUrl');
  const seed = raw.seed ?? [];
  checkSeed(seed, need);
  const auth: Auth | null = raw.auth ?? null;
  if (auth) checkAuth(auth, need);
  const browser = raw.browser ?? {};
  need(isStringMap(browser) && Object.keys(browser).every((k) => k === 'locale' || k === 'timezoneId'),
    'browser (chỉ locale, timezoneId)');
  const adminPaths = raw.guard?.adminPaths ?? [];
  need(strings(adminPaths) && adminPaths.every((p: string) => p.length > 1), 'guard.adminPaths');
  const maxRepair = raw.maxRepair ?? 2;
  need(Number.isInteger(maxRepair) && maxRepair >= 0 && maxRepair <= MAX_REPAIR, `maxRepair (từ 0 đến ${MAX_REPAIR})`);
  return {
    allowedHosts,
    maxRepair,
    target: {
      mode, baseUrl, health: t.health, healthExpect: t.healthExpect ?? null, host: hostName,
      command: t.command ?? [], cwd: t.cwd ?? '.', env: t.env ?? {}, port: t.port ?? 0,
    },
    reset: raw.reset ?? null,
    startUrl,
    seed,
    auth,
    browser,
    // Test không được tự gọi đường dẫn quản trị hay dùng token reset: chỉ helper của engine làm việc đó.
    guard: {
      adminPaths: [...new Set<string>([...DEFAULT_ADMIN_PATHS, ...adminPaths, ...(raw.reset ? [raw.reset.path] : [])])],
      secrets: Object.values((raw.reset?.headers ?? {}) as Record<string, string>)
        .map((v) => v.replace(/^(?:Bearer|Token|Basic)\s+/i, '')).filter((v) => v.length >= 8),
    },
  };
}

export const guardOptions = (config: Config, pbi: string): GuardOptions =>
  ({ pbi, allowedHosts: config.allowedHosts, ...config.guard });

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
