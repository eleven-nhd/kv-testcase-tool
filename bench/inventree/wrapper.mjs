// Lớp bọc làm "managed command" cho engine: InvenTree không có endpoint reset.
// Chạy serve.py (waitress trong venv của đúng phiên bản, dữ liệu chuẩn đã dựng sẵn bằng "serve.py prepare") ở
// cổng nội bộ và mở proxy chuyển tiếp nguyên vẹn ở 127.0.0.1:<port>, thêm:
//   POST /__qc/reset   (header X-QC-Token)  khôi phục db và media về bản chuẩn, xóa cache (xem serve.py)
//   POST /__qc/login   {username,password}  trả {token}: API token lấy qua /api/user/me/token/ bằng basic auth
// Dùng: node wrapper.mjs --home <external/inventree/phiên bản> --data <thư mục rỗng> --port <cổng>
// Biến môi trường: QC_RESET_TOKEN.
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HOST = '127.0.0.1';
const { values } = parseArgs({ options: { home: { type: 'string' }, data: { type: 'string' }, port: { type: 'string' } } });
const { QC_RESET_TOKEN: resetToken } = process.env;
if (!values.home || !values.data || !values.port || !resetToken) {
  console.error('Cần --home, --data, --port và biến môi trường QC_RESET_TOKEN');
  process.exit(2);
}

const home = resolve(values.home);
const data = resolve(values.data);
const port = Number(values.port);
const python = join(home, 'venv', 'Scripts', 'python.exe');
if (!existsSync(join(home, 'golden', 'db.sqlite3'))) {
  console.error(`Chưa có dữ liệu chuẩn: chạy "serve.py prepare ${home}" trước`);
  process.exit(2);
}
const internalToken = randomBytes(24).toString('hex');

const freePort = () => new Promise((done, failed) => {
  const server = net.createServer();
  server.once('error', failed);
  server.listen(0, HOST, () => {
    const { port: found } = server.address();
    server.close(() => done(found));
  });
});

const internal = await freePort();
const env = { ...process.env, QC_INTERNAL_TOKEN: internalToken, QC_PUBLIC_PORT: String(port) };
delete env.QC_RESET_TOKEN;
const began = Date.now();
const app = spawn(python, ['-X', 'utf8', join(dirname(fileURLToPath(import.meta.url)), 'serve.py'),
  'run', home, join(data, 'live'), String(internal)], { env, cwd: data, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true });
let stopping = false;
const gone = (why) => {
  if (stopping) return;
  console.error(`[wrapper] app tự thoát: ${why}`);
  process.exit(1);
};
app.once('exit', (code) => gone(`mã ${code}`));
app.once('error', (error) => gone(error.message));

// Dừng proxy bằng cách nào cũng dừng app. Bị giết cứng thì job object của libuv trên Windows dọn tiến trình con.
process.on('exit', () => {
  stopping = true;
  if (app.exitCode === null && app.pid) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(app.pid), '/T', '/F'], { windowsHide: true });
    else app.kill('SIGKILL');
  }
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(signal, () => process.exit(0));

const ready = () => new Promise((done) => {
  const req = http.get({ host: HOST, port: internal, path: '/api/', timeout: 5000, agent: false }, (res) => {
    res.resume();
    done(res.statusCode === 200);
  });
  req.on('timeout', () => req.destroy());
  req.on('error', () => done(false));
});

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
  const answer = await fetch(`http://${HOST}:${internal}/api/user/me/token/?name=qc-${randomBytes(6).toString('hex')}`, {
    headers: { authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` },
    signal: AbortSignal.timeout(10_000),
  });
  const body = await answer.json().catch(() => ({}));
  if (!answer.ok) return send(res, answer.status, body);
  return send(res, 200, { token: body.token });
}

async function control(req, res, path) {
  if (req.method !== 'POST') return send(res, 405, { message: 'chỉ nhận POST' });
  if (path === '/__qc/reset') {
    if (req.headers['x-qc-token'] !== resetToken) return send(res, 403, { message: 'sai token' });
    req.resume();
    const answer = await fetch(`http://${HOST}:${internal}/__qc_internal/reset`, {
      method: 'POST', headers: { 'x-qc-internal': internalToken }, signal: AbortSignal.timeout(13_000),
    });
    const body = await answer.json().catch(() => ({}));
    console.log(`[wrapper] reset ${answer.status} ${body.ms} ms`);
    return send(res, answer.status, body);
  }
  if (path === '/__qc/login') return login(req, res);
  return send(res, 404, { message: 'không có' });
}

function forward(req, res) {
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
  } else if (path.startsWith('/__qc_internal')) send(res, 404, { message: 'không có' });
  else forward(req, res);
});

const deadline = began + 55_000;
while (!(await ready())) {
  if (Date.now() > deadline) {
    console.error('[wrapper] app không sẵn sàng trong thời gian chờ');
    process.exit(1);
  }
  await sleep(200);
}
proxy.listen(port, HOST, () => console.log(`[wrapper] sẵn sàng tại http://${HOST}:${port} sau ${Date.now() - began} ms`));
proxy.on('error', (error) => {
  console.error(`[wrapper] không mở được proxy: ${error.message}`);
  process.exit(1);
});
