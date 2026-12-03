// Chạy trọn freeze → run bằng Playwright thật, với một app nhỏ trong thư mục tạm có khoảng trắng.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { classify } from '../src/classify.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const engine = join(root, 'qc.mjs');
mkdirSync(join(root, '.tmp'), { recursive: true });
const project = mkdtempSync(join(root, '.tmp', 'qc run '));
const testsDir = join(project, 'qc', 'pbi', '001', 'tests');
after(() => rmSync(project, { recursive: true, force: true }));

const APP = `
import { createServer } from 'node:http';
let items = [];
createServer((req, res) => {
  const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (req.url === '/health') return send(200, { ok: true });
  if (req.url === '/__reset') { items = []; return send(200, {}); }
  if (req.url === '/env') return send(200, { secret: process.env.QC_TEST_SECRET ?? null });
  if (req.method === 'POST') { items.push(1); return send(201, { total: items.length }); }
  send(200, { total: items.length });
}).listen(Number(process.env.PORT));
`;

const spec = (body: string) => [
  "import { test, expect } from '@playwright/test';",
  "import { resetApp } from '../_qc/helpers';",
  'test.beforeEach(async ({ request }) => { await resetApp(request); });',
  body,
].join('\r\n');

const one = (id: string, path: string, code: number, extra = '') => `test('${id} ca', async ({ request }) => {
  const res = await request.get('${path}');
  ${extra}
  // spec: AC1
  expect(res.status()).toBe(${code});
});`;

const freePort = () => new Promise<number>((done) => {
  const s = createServer().listen(0, () => {
    const { port } = s.address() as { port: number };
    s.close(() => done(port));
  });
});

let port = 0;
const writeConfig = (command = ['node', 'app.mjs']) => writeFileSync(join(project, 'qc', 'qc.config.json'), JSON.stringify({
  allowedHosts: ['localhost'],
  target: { command, env: { PORT: '{port}' }, port, health: '/health' },
  reset: { method: 'POST', path: '/__reset' },
  maxRepair: 1,
}));

before(async () => {
  port = await freePort();
  mkdirSync(join(testsDir, 'api'), { recursive: true });
  writeFileSync(join(project, 'app.mjs'), APP);
  writeConfig();
  writeFileSync(join(testsDir, 'api', 'a.spec.ts'), spec([
    one('001-api-01', '/items', 200),
    one('001-api-02', '/items', 404),
    one('001-api-03', '/items', 200, 'const x: any = undefined; x.id;'),
    `test('001-api-06 sạch và kín', async ({ request }) => {
  expect((await (await request.post('/items')).json()).total).toBe(1); // spec: AC4
  expect((await (await request.get('/env')).json()).secret).toBe(null); // spec: N1
});`,
  ].join('\n')));
  writeFileSync(join(testsDir, 'api', 'broken.spec.ts'),
    spec(`import { nothing } from '../_qc/absent';\n${one('001-api-04', '/items', 200, 'nothing();')}`));
  writeFileSync(join(testsDir, 'api', 'banned.spec.ts'), spec(one('001-api-05', '/items', 200, 'test.skip();')));
});

const qc = (...args: string[]) => {
  const r = spawnSync(process.execPath, [engine, ...args, '--project', project], {
    encoding: 'utf8', env: { ...process.env, QC_TEST_SECRET: 'khong-duoc-lo' },
  });
  assert.ok(r.stdout, r.stderr);
  return { status: r.status, out: JSON.parse(r.stdout) };
};
const full = (data: any) => JSON.parse(readFileSync(join(project, data.resultFile), 'utf8'));
const classes = (data: any) => Object.fromEntries(full(data).tests.map((t: any) => [t.tcId, t.class]));

test('doctor khởi động app, reset và tắt sạch', () => {
  const { status, out } = qc('doctor');
  assert.equal(status, 0, JSON.stringify(out));
});

test('freeze rồi run: phân loại đúng và mẫu số gồm mọi test khai báo', () => {
  const frozen = qc('freeze', '--pbi', '001');
  assert.equal(frozen.out.data.declaredTests, 6, JSON.stringify(frozen.out));
  const { status, out } = qc('run', '--pbi', '001');
  assert.equal(status, 1, JSON.stringify(out));
  assert.deepEqual(classes(out.data), {
    '001-api-01': 'passed', '001-api-02': 'assertion_failure', '001-api-03': 'script_error',
    '001-api-04': 'load_error', '001-api-05': 'rejected', '001-api-06': 'passed',
  }, JSON.stringify(out.data.tests, null, 2));
  assert.deepEqual(out.data.rates.executable, { count: 3, of: 6, value: 0.5 });
  assert.equal(out.data.rates.stablePass.count, 2);
  assert.equal(out.data.rates.flaky.count, 0);
  assert.equal(out.data.repeat, 2);
  assert.equal(out.data.notStablePass.length, 4, 'test xanh ổn định không in ra màn hình');
});

test('xóa test khi sửa: vẫn nằm trong mẫu số, retention giảm', () => {
  rmSync(join(testsDir, 'api', 'broken.spec.ts'));
  const { out } = qc('run', '--pbi', '001', '--repeat', '1');
  assert.equal(classes(out.data)['001-api-04'], 'missing');
  assert.equal(out.data.totals.declared, 6);
  assert.equal(out.data.rates.retention.count, 5);
  assert.equal(out.data.repairsUsed, 1);
});

test('quá số vòng sửa thì dừng với mã 4', () => {
  rmSync(join(testsDir, 'api', 'banned.spec.ts'));
  assert.equal(qc('run', '--pbi', '001').status, 4);
});

test('sửa bản đóng băng thì từ chối chạy', () => {
  const { out } = qc('freeze', '--pbi', '001');
  const frozen = join(project, 'qc', 'pbi', '001', 'runs', out.data.runId, 'original', 'api', 'a.spec.ts');
  writeFileSync(frozen, `${readFileSync(frozen, 'utf8')}\n`);
  assert.equal(qc('run', '--pbi', '001', '--run', out.data.runId).status, 4);
});

test('app không khởi động được là lỗi môi trường, mã 3', () => {
  writeConfig(['node', 'khong-co.mjs']);
  assert.equal(qc('freeze', '--pbi', '001').status, 0);
  assert.equal(qc('run', '--pbi', '001').status, 3);
  writeConfig();
});

test('engine không xóa thư mục _qc lạ', () => {
  rmSync(join(testsDir, '_qc'), { recursive: true, force: true });
  mkdirSync(join(testsDir, '_qc'));
  writeFileSync(join(testsDir, '_qc', 'cua-toi.txt'), 'x');
  qc('freeze', '--pbi', '001');
  assert.equal(qc('run', '--pbi', '001').status, 3);
  assert.ok(existsSync(join(testsDir, '_qc', 'cua-toi.txt')));
  rmSync(join(testsDir, '_qc'), { recursive: true, force: true });
});

test('phân loại: không tìm thấy phần tử không phải assertion (bẫy T4)', () => {
  const missing = "Error: expect(locator).toBeVisible() failed\n\nLocator: getByRole('button')\nExpected: visible\nError: element(s) not found";
  assert.equal(classify('failed', [missing]), 'locator_error');
  assert.equal(classify('failed', ['Error: locator.click: Error: strict mode violation: ...']), 'locator_error');
  assert.equal(classify('timedOut', ['Test timeout of 30000ms exceeded.', "Error: locator.click: waiting for getByRole('x')"]), 'locator_error');
  assert.equal(classify('failed', ['Error: expect(locator).toHaveText(expected) failed\nExpected: "a"\nReceived: "b"']), 'assertion_failure');
  assert.equal(classify('failed', ['Error: số lượng sai\n\nexpect(received).toBe(expected)']), 'assertion_failure');
  assert.equal(classify('failed', ['Error: apiRequestContext.get: connect ECONNREFUSED 127.0.0.1:1']), 'env_error');
  assert.equal(classify('timedOut', ['Test timeout of 30000ms exceeded.']), 'timeout');
});
