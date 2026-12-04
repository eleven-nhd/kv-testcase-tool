import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { EnvError, type Config } from './common.ts';
import { runtime, type Send } from './runtime.ts';

const INHERITED = [
  'PATH', 'Path', 'PATHEXT', 'SystemRoot', 'SystemDrive', 'ComSpec', 'TEMP', 'TMP', 'HOME', 'USERPROFILE',
  'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'ProgramFiles', 'PLAYWRIGHT_BROWSERS_PATH',
];

/** Không chuyển biến môi trường của người dùng (khóa, token) cho app hay test. */
export function cleanEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const key of INHERITED) if (process.env[key] !== undefined) env[key] = process.env[key];
  return { ...env, ...extra };
}

/** npm và npx trên Windows là file .cmd; chạy thẳng bản JS để không cần shell. */
function resolveCommand(command: string[]): [string, string[]] {
  const [head, ...rest] = command as [string, ...string[]];
  if (head === 'node') return [process.execPath, rest];
  if (head === 'npx' || head === 'npm') {
    const cli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', `${head}-cli.js`);
    if (existsSync(cli)) return [process.execPath, [cli, ...rest]];
  }
  return [head, rest];
}

const portBusy = (port: number, host: string) => new Promise<boolean>((done) => {
  const socket = connect({ port, host });
  const finish = (busy: boolean) => { socket.destroy(); done(busy); };
  socket.once('connect', () => finish(true));
  socket.once('error', () => finish(false));
  socket.setTimeout(1000, () => finish(false));
});

/** Trả true khi health trả 2xx; app trả lời nhưng sai "healthExpect" thì báo lỗi ngay. */
async function healthy(config: Config): Promise<boolean> {
  const { target } = config;
  let body: string;
  try {
    const res = await fetch(target.baseUrl + target.health, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return false;
    body = await res.text();
  } catch {
    return false;
  }
  if (!target.healthExpect) return true;
  let data: unknown = null;
  try { data = JSON.parse(body); } catch { /* không phải JSON thì coi như sai */ }
  const wrong = Object.entries(target.healthExpect)
    .filter(([key, value]) => JSON.stringify(runtime.select(data, key)) !== JSON.stringify(value));
  if (wrong.length) {
    throw new EnvError(`App tại ${target.baseUrl} không đúng bản mong đợi: ${wrong
      .map(([key, value]) => `${key} phải là ${JSON.stringify(value)}, đang là ${JSON.stringify(runtime.select(data, key))}`).join('; ')}`);
  }
  return true;
}

export interface App {
  alive(): boolean;
  stop(): Promise<void>;
}

/** Đường dẫn chương trình có dấu phân cách thì tính từ gốc project khai báo nó; tên trần thì tìm trong PATH. */
export const programPath = (program: string, root: string) =>
  /[\\/]/.test(program) && !isAbsolute(program) ? resolve(root, program) : program;

export async function startApp(config: Config, project: string, logPath: string, waitMs = 60_000): Promise<App> {
  const { target } = config;
  if (target.mode === 'external') {
    if (!(await healthy(config))) throw new EnvError(`App ngoài không trả lời tại ${target.baseUrl}${target.health}`);
    return { alive: () => true, stop: async () => {} };
  }
  if (await portBusy(target.port, target.host)) {
    throw new EnvError(`Cổng ${target.port} đang bận. Tắt tiến trình đang dùng, nếu không engine có thể test nhầm app.`);
  }
  const root = resolve(target.root ?? project);
  // Mỗi lần khởi động có một thư mục dữ liệu mới, rỗng; xóa khi tắt app.
  const dataDir = JSON.stringify([target.command, target.cwd, target.env]).includes('{dataDir}')
    ? mkdtempSync(join(tmpdir(), 'qc-data-')) : '';
  const fill = (s: string) => s.replaceAll('{port}', String(target.port)).replaceAll('{dataDir}', dataDir)
    .replaceAll('{root}', root);
  const removeData = () => {
    if (!dataDir) return;
    try {
      rmSync(dataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch { /* còn bị khóa: để lại trong thư mục tạm */ }
  };
  const [program, ...rest] = target.command.map(fill);
  const [file, args] = resolveCommand([programPath(program!, root), ...rest]);
  const env = cleanEnv(Object.fromEntries(Object.entries(target.env).map(([k, v]) => [k, fill(String(v))])));
  const log = openSync(logPath, 'w');
  let child: ChildProcess;
  let exited = false;
  let spawnError = '';
  try {
    child = spawn(file, args, {
      cwd: resolve(root, fill(target.cwd)), env, stdio: ['ignore', log, log],
      detached: process.platform !== 'win32', windowsHide: true,
    });
  } catch (error) {
    removeData();
    throw new EnvError(`Không chạy được ${target.command.join(' ')}: ${(error as Error).message}`);
  } finally {
    closeSync(log);
  }
  child.once('exit', () => { exited = true; });
  child.once('error', (error) => { exited = true; spawnError = error.message; });

  const stop = async () => {
    if (!exited && child.pid) {
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
      else try { process.kill(-child.pid, 'SIGKILL'); } catch { /* đã thoát */ }
    }
    for (let i = 0; i < 50 && (!exited || (await portBusy(target.port, target.host))); i++) await sleep(100);
    removeData();
  };

  const deadline = Date.now() + waitMs;
  try {
    while (Date.now() < deadline) {
      if (exited) break;
      if (await healthy(config)) return { alive: () => !exited, stop };
      await sleep(250);
    }
  } catch (error) {
    await stop();
    throw error;
  }
  const reason = exited ? 'tiến trình thoát' : 'quá thời gian chờ health';
  const tail = spawnError || readFileSync(logPath, 'utf8').slice(-1500);
  await stop();
  throw new EnvError(`App không khởi động được (${reason}). Log:\n${tail}`);
}

export async function resetApp(config: Config): Promise<void> {
  if (!config.reset) return;
  const url = config.target.baseUrl + config.reset.path;
  const res = await fetch(url, {
    method: config.reset.method, headers: config.reset.headers ?? {}, signal: AbortSignal.timeout(15_000),
  }).catch((error: Error) => { throw new EnvError(`Reset thất bại: ${error.message}`); });
  if (!res.ok) throw new EnvError(`Reset trả mã ${res.status} (${config.reset.method} ${config.reset.path})`);
}

export const sender = (baseUrl: string): Send => async (method, path, headers, body) => {
  const res = await fetch(baseUrl + path, {
    method,
    headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  return { ok: res.ok, status: res.status, text: await res.text() };
};

/** Chạy các bước seed của config, trả các giá trị đã lưu. */
export const seedApp = (config: Config) => runtime.runSeed(sender(config.target.baseUrl), config.seed)
  .catch((error: Error) => { throw new EnvError(`Dữ liệu mẫu: ${error.message}`); });
