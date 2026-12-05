// Lớp bọc làm "managed command" cho engine: Gitea không có endpoint reset.
// Dựng một lần dữ liệu chuẩn (app.ini SQLite, INSTALL_LOCK, migrate, admin bằng CLI), chạy gitea ở cổng
// nội bộ và mở proxy chuyển tiếp nguyên vẹn ở 127.0.0.1:<port>, thêm:
//   POST /__qc/reset   (header X-QC-Token)  dừng gitea, khôi phục dữ liệu chuẩn, khởi động lại, chờ sẵn sàng
//   POST /__qc/login   {username,password}  trả {token}: access token tạo qua API bằng basic auth
// Dùng: node wrapper.mjs --binary <gitea.exe> --data <thư mục rỗng> --port <cổng>
// Biến môi trường: QC_RESET_TOKEN, QC_ADMIN_PASSWORD (chỉ cho app cục bộ trên dữ liệu tạm).
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { userInfo } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

const HOST = '127.0.0.1';
const ADMIN = 'qc_admin';
const { values } = parseArgs({ options: { binary: { type: 'string' }, data: { type: 'string' }, port: { type: 'string' } } });
const { QC_RESET_TOKEN: resetToken, QC_ADMIN_PASSWORD: adminPassword } = process.env;
if (!values.binary || !values.data || !values.port || !resetToken || !adminPassword) {
  console.error('Cần --binary, --data, --port và biến môi trường QC_RESET_TOKEN, QC_ADMIN_PASSWORD');
  process.exit(2);
}

const binary = resolve(values.binary);
const data = resolve(values.data);
const port = Number(values.port);
const live = join(data, 'live');
const golden = join(data, 'golden');
const ini = join(data, 'conf', 'app.ini');
const slash = (path) => path.replaceAll('\\', '/');
const user = userInfo().username;
// Gitea cần biết người dùng hệ điều hành; engine không chuyển USERNAME cho tiến trình con.
const env = { ...process.env, USERNAME: user };
delete env.QC_RESET_TOKEN;
delete env.QC_ADMIN_PASSWORD;
const common = ['--work-path', live, '--custom-path', join(live, 'custom'), '--config', ini];

const freePort = () => new Promise((done, failed) => {
  const server = net.createServer();
  server.once('error', failed);
  server.listen(0, HOST, () => {
    const { port: found } = server.address();
    server.close(() => done(found));
  });
});

const secret = (name) => execFileSync(binary, ['generate', 'secret', name], { env, cwd: data, windowsHide: true })
  .toString().trim();

function writeConfig(internal) {
  const dir = slash(live);
  writeFileSync(ini, `APP_NAME = Gitea
RUN_MODE = prod
RUN_USER = ${user}
WORK_PATH = ${dir}

[server]
PROTOCOL = http
HTTP_ADDR = ${HOST}
HTTP_PORT = ${internal}
DOMAIN = ${HOST}
ROOT_URL = http://${HOST}:${port}/
LOCAL_ROOT_URL = http://${HOST}:${internal}/
APP_DATA_PATH = ${dir}/data
DISABLE_SSH = true
START_SSH_SERVER = false
OFFLINE_MODE = true

[database]
DB_TYPE = sqlite3
PATH = ${dir}/data/gitea.db

[repository]
ROOT = ${dir}/data/repositories

[security]
INSTALL_LOCK = true
ALLOWED_HOST_LIST = loopback
SECRET_KEY = ${secret('SECRET_KEY')}
INTERNAL_TOKEN = ${secret('INTERNAL_TOKEN')}

[oauth2]
JWT_SECRET = ${secret('JWT_SECRET')}

[service]
DISABLE_REGISTRATION = true
ALLOW_ONLY_EXTERNAL_REGISTRATION = false
REGISTER_EMAIL_CONFIRM = false
ENABLE_NOTIFY_MAIL = false
ENABLE_CAPTCHA = false

[openid]
ENABLE_OPENID_SIGNIN = false
ENABLE_OPENID_SIGNUP = false

[oauth2_client]
ENABLE_AUTO_REGISTRATION = false

[mailer]
ENABLED = false

[migrations]
ALLOWED_DOMAINS = migrations.qc.invalid
ALLOW_LOCALNETWORKS = false

[federation]
ENABLED = false

[cron.update_checker]
ENABLED = false

[actions]
DEFAULT_ACTIONS_URL = self

# Tắt kênh sự kiện đẩy: SharedWorker của nó làm trang không bao giờ đạt "networkidle" (lệnh snapshot).
[ui.notification]
EVENT_SOURCE_UPDATE_TIME = -1

[indexer]
ISSUE_INDEXER_TYPE = db
REPO_INDEXER_ENABLED = false

[log]
MODE = console
LEVEL = Warn
ROOT_PATH = ${dir}/log
`);
}

let internal = 0;
let gitea = null; // { child, exited: Promise, expected: boolean }

function killTree(pid) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true });
  else try { process.kill(pid, 'SIGKILL'); } catch { /* đã thoát */ }
}

const ready = () => new Promise((done) => {
  const req = http.get({ host: HOST, port: internal, path: '/api/v1/version', timeout: 1000, agent: false }, (res) => {
    res.resume();
    done(res.statusCode === 200);
  });
  req.on('timeout', () => req.destroy());
  req.on('error', () => done(false));
});

async function startGitea(waitMs) {
  const child = spawn(binary, ['web', ...common], { env, cwd: data, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true });
  const run = { child, expected: false, done: false };
  run.exited = new Promise((done) => {
    const end = (why) => {
      run.done = true;
      done();
      if (!run.expected) {
        console.error(`[wrapper] gitea tự thoát: ${why}`);
        process.exit(1);
      }
    };
    child.once('exit', (code) => end(`mã ${code}`));
    child.once('error', (error) => end(error.message));
  });
  gitea = run;
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    if (await ready()) return;
    await sleep(100);
  }
  throw new Error('gitea không sẵn sàng trong thời gian chờ');
}

async function stopGitea() {
  if (!gitea || gitea.done) return;
  gitea.expected = true;
  killTree(gitea.child.pid);
  await gitea.exited;
}

// Dừng proxy bằng cách nào cũng dừng gitea. Bị giết cứng thì job object của libuv trên Windows dọn tiến trình con.
function shutdown() {
  if (gitea && !gitea.done) {
    gitea.expected = true;
    killTree(gitea.child.pid);
  }
}
process.on('exit', shutdown);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(signal, () => process.exit(0));

const copy = (from, to) => cpSync(from, to, { recursive: true });
const remove = (path) => rmSync(path, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });

let resetting = null;
async function reset() {
  const started = Date.now();
  await stopGitea();
  remove(live);
  copy(golden, live);
  await startGitea(12_000);
  return Date.now() - started;
}

function send(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}

const readBody = async (req) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65_536) throw new Error('body quá lớn');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
};

async function login(req, res) {
  let input;
  try { input = JSON.parse(await readBody(req)); } catch { return send(res, 400, { message: 'body phải là JSON' }); }
  const { username, password } = input ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') return send(res, 400, { message: 'cần username, password' });
  const answer = await fetch(`http://${HOST}:${internal}/api/v1/users/${encodeURIComponent(username)}/tokens`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`, 'content-type': 'application/json' },
    body: JSON.stringify({ name: `qc-${randomBytes(6).toString('hex')}`, scopes: ['all'] }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await answer.json().catch(() => ({}));
  if (!answer.ok) return send(res, answer.status, body);
  return send(res, 200, { token: body.sha1 });
}

async function control(req, res, path) {
  if (req.method !== 'POST') return send(res, 405, { message: 'chỉ nhận POST' });
  if (path === '/__qc/reset') {
    if (req.headers['x-qc-token'] !== resetToken) return send(res, 403, { message: 'sai token' });
    req.resume();
    resetting ??= reset().finally(() => { resetting = null; });
    try {
      const ms = await resetting;
      console.log(`[wrapper] reset ${ms} ms`);
      return send(res, 200, { ok: true, ms });
    } catch (error) {
      console.error(`[wrapper] reset lỗi: ${error.stack}`);
      send(res, 500, { message: error.message });
      return setTimeout(() => process.exit(1), 100); // dữ liệu dở dang: không phục vụ tiếp
    }
  }
  if (path === '/__qc/login') {
    if (resetting) return send(res, 503, { message: 'đang reset' });
    return login(req, res);
  }
  return send(res, 404, { message: 'không có' });
}

function forward(req, res) {
  if (resetting) return send(res, 503, { message: 'đang reset' });
  const upstream = http.request(
    { host: HOST, port: internal, method: req.method, path: req.url, headers: req.headers, agent: false },
    (answer) => {
      res.writeHead(answer.statusCode, answer.statusMessage, answer.rawHeaders);
      res.flushHeaders();
      answer.pipe(res);
      answer.on('error', () => res.destroy());
    });
  upstream.on('error', (error) => {
    if (res.headersSent) res.destroy();
    else send(res, 502, { message: error.message });
  });
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
}

const proxy = http.createServer((req, res) => {
  const path = req.url.split('?', 1)[0];
  if (path.startsWith('/__qc/')) {
    control(req, res, path).catch((error) => (res.headersSent ? res.destroy() : send(res, 500, { message: error.message })));
  } else forward(req, res);
});

proxy.on('upgrade', (req, socket, head) => {
  const upstream = net.connect({ host: HOST, port: internal }, () => {
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    upstream.write(`${lines.join('\r\n')}\r\n\r\n`);
    upstream.write(head);
    upstream.pipe(socket).pipe(upstream);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
  socket.on('close', () => upstream.destroy());
});

const began = Date.now();
mkdirSync(join(data, 'conf'), { recursive: true });
mkdirSync(live, { recursive: true });
internal = await freePort();
writeConfig(internal);
const cli = (...args) => execFileSync(binary, [...args, ...common], { env, cwd: data, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true, timeout: 45_000 });
cli('migrate');
cli('admin', 'user', 'create', '--admin', '--username', ADMIN, '--password', adminPassword,
  '--email', `${ADMIN}@example.test`, '--must-change-password=false');
// Chạy một lần cho gitea tạo hết file khởi tạo rồi mới chụp bản chuẩn.
await startGitea(45_000);
await stopGitea();
copy(live, golden);
await startGitea(30_000);
proxy.listen(port, HOST, () => console.log(`[wrapper] sẵn sàng tại http://${HOST}:${port} sau ${Date.now() - began} ms`));
proxy.on('error', (error) => {
  console.error(`[wrapper] không mở được proxy: ${error.message}`);
  process.exit(1);
});
