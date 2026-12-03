import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { closeSync, existsSync, openSync, readFileSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { EnvError, type Config } from './common.ts';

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

const portBusy = (port: number) => new Promise<boolean>((done) => {
  const socket = connect({ port, host: 'localhost' });
  const finish = (busy: boolean) => { socket.destroy(); done(busy); };
  socket.once('connect', () => finish(true));
  socket.once('error', () => finish(false));
  socket.setTimeout(1000, () => finish(false));
});

async function healthy(config: Config): Promise<boolean> {
  try {
    const res = await fetch(config.target.baseUrl + config.target.health, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

export interface App {
  alive(): boolean;
  stop(): Promise<void>;
}

export async function startApp(config: Config, project: string, logPath: string, waitMs = 60_000): Promise<App> {
  const { target } = config;
  if (target.mode === 'external') {
    if (!(await healthy(config))) throw new EnvError(`App ngoài không trả lời tại ${target.baseUrl}${target.health}`);
    return { alive: () => true, stop: async () => {} };
  }
  if (await portBusy(target.port)) {
    throw new EnvError(`Cổng ${target.port} đang bận. Tắt tiến trình đang dùng, nếu không engine có thể test nhầm app.`);
  }
  const fill = (s: string) => s.replaceAll('{port}', String(target.port));
  const [file, args] = resolveCommand(target.command.map(fill));
  const env = cleanEnv(Object.fromEntries(Object.entries(target.env).map(([k, v]) => [k, fill(String(v))])));
  const log = openSync(logPath, 'w');
  let child: ChildProcess;
  let exited = false;
  let spawnError = '';
  try {
    child = spawn(file, args, {
      cwd: resolve(project, target.cwd), env, stdio: ['ignore', log, log],
      detached: process.platform !== 'win32', windowsHide: true,
    });
  } catch (error) {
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
    for (let i = 0; i < 50 && (await portBusy(target.port)); i++) await sleep(100);
  };

  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    if (exited) break;
    if (await healthy(config)) return { alive: () => !exited, stop };
    await sleep(250);
  }
  const reason = exited ? 'tiến trình thoát' : 'quá thời gian chờ health';
  await stop();
  const tail = (spawnError || readFileSync(logPath, 'utf8')).slice(-1500);
  throw new EnvError(`App không khởi động được (${reason}). Log:\n${tail}`);
}

export async function resetApp(config: Config): Promise<void> {
  if (!config.reset) return;
  const url = config.target.baseUrl + config.reset.path;
  const res = await fetch(url, { method: config.reset.method, signal: AbortSignal.timeout(5000) })
    .catch((error: Error) => { throw new EnvError(`Reset thất bại: ${error.message}`); });
  if (!res.ok) throw new EnvError(`Reset trả mã ${res.status} (${config.reset.method} ${config.reset.path})`);
}
