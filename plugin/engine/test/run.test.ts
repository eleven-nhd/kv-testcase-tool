// Chạy trọn freeze → run bằng Playwright thật, với một app nhỏ trong thư mục tạm có khoảng trắng.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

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
  if (req.url === '/page') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end('<h1>Kệ ' + items.length + '</h1><button>Thêm</button><button disabled>Khóa</button><script>window.__BI_MAT__ = 1</script>');
  }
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
  startUrl: '/page',
  seed: [{ method: 'POST', path: '/items' }],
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
    spec(`JSON.parse('{'); // lỗi ngay khi nạp file\n${one('001-api-04', '/items', 200)}`));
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

test('snapshot ghi cây accessibility ở trạng thái rỗng và có dữ liệu, không lộ script', () => {
  const { status, out } = qc('snapshot', '--pbi', '001');
  assert.equal(status, 0, JSON.stringify(out));
  const text = readFileSync(join(project, out.data.file), 'utf8');
  assert.match(text, /Kệ 0/);
  assert.match(text, /Kệ 1/);
  assert.match(text, /button "Thêm"/);
  assert.doesNotMatch(text, /__BI_MAT__/);
  assert.equal(qc('snapshot', '--pbi', '001', '--path', '//evil.test/x').status, 2);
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
  assert.equal(qc('run', '--pbi', '001', '--repeat', '1').status, 2, 'một lượt thì không phát hiện được flaky');
  const { out } = qc('run', '--pbi', '001', '--repeat', '2');
  assert.equal(classes(out.data)['001-api-04'], 'missing');
  assert.equal(out.data.totals.declared, 6);
  assert.equal(out.data.rates.retention.count, 4, 'test missing và rejected không được tính là giữ lại');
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

// Một vòng đời đầy đủ trên PBI 002: chạy bản gốc, sửa, chạy lại, lập báo cáo.
const second = join(project, 'qc', 'pbi', '002', 'tests');
const writeSecond = (file: string, body: string[]) => writeFileSync(join(second, 'api', file), spec(body.join('\n')));
const total = (id: string, expected: string, extra = '') => `test('${id} ca', async ({ request }) => {
  const body = await (await request.get('/items')).json();
  ${extra}
  // spec: AC1
  expect(body.total).toBe(${expected});
});`;
const locked = (line: string) => `test('002-ui-04 nút khóa', async ({ page }) => {
  await page.goto('/page');
  ${line}
});`;
const ORIGINAL = [
  total('002-api-01', '0'), total('002-api-02', '1'), total('002-api-03', '0', 'const x: any = undefined; x.id;'),
  locked("await page.getByRole('button', { name: 'Khóa' }).click();\n  // spec: AC2\n  await expect(page.getByRole('heading')).toBeVisible();"),
];
const HELPED = ['const none = () => 0;', total('002-api-05', 'none()')];

test('C6: thao tác trên nút bị khóa cho cùng một loại ở mọi lượt', () => {
  mkdirSync(join(second, 'api'), { recursive: true });
  writeSecond('a.spec.ts', ORIGINAL);
  writeSecond('b.spec.ts', HELPED);
  assert.equal(qc('freeze', '--pbi', '002').status, 0);
  const { out } = qc('run', '--pbi', '002');
  assert.deepEqual(classes(out.data), {
    '002-api-01': 'passed', '002-api-02': 'assertion_failure', '002-api-03': 'script_error',
    '002-ui-04': 'locator_error', '002-api-05': 'passed',
  }, JSON.stringify(out.data.notStablePass, null, 2));
  assert.equal(out.data.rates.flaky.count, 0);
});

test('A2: sửa test đã pass hoặc đã fail ở lần đầu thì test đó bị loại, test lỗi script được sửa', () => {
  // Đổi kỳ vọng của test fail, đổi hàm dùng chung của test pass; định dạng lại test khác không sao.
  writeSecond('a.spec.ts', [
    total('002-api-01', '0').replace('const body =', '// ghi chú\n  const body\n    ='),
    total('002-api-02', '0'), total('002-api-03', '0'),
    locked("// spec: AC2\n  await expect(page.getByRole('button', { name: 'Khóa' })).toBeDisabled();"),
  ]);
  writeSecond('b.spec.ts', ['const none = () => 1 - 1;', total('002-api-05', 'none()')]);
  const [id] = readdirSync(join(project, 'qc', 'pbi', '002', 'runs'));
  const checked = qc('guard', '--pbi', '002', '--against', `qc/pbi/002/runs/${id}/original`);
  assert.equal(checked.status, 1, JSON.stringify(checked.out));
  assert.deepEqual(checked.out.data.rejectedTests.sort(), ['002-api-02 ca', '002-api-05 ca']);
  assert.deepEqual(checked.out.data.rejectedFiles, []);
  const { out } = qc('run', '--pbi', '002');
  assert.deepEqual(classes(out.data), {
    '002-api-01': 'passed', '002-api-02': 'rejected', '002-api-03': 'passed',
    '002-ui-04': 'passed', '002-api-05': 'rejected',
  }, JSON.stringify(out.data.notStablePass, null, 2));
  const reported = qc('report', '--pbi', '002');
  assert.equal(reported.status, 0, JSON.stringify(reported.out));
  const { data } = reported.out;
  assert.deepEqual(data.rates.retention, { count: 3, of: 5, value: 0.6 });
  assert.equal(data.beforeRepair.totals.assertion_failure, 1);
  assert.equal(data.changedBodies, 4);
  assert.deepEqual(data.transitions.map((t: any) => [t.test, t.from]),
    [['002-api-03', 'script_error'], ['002-ui-04', 'locator_error']]);
});

test('D5, B2, A4: config đổi, chạy lần đầu trên bản đã sửa, hay node_modules phía trên test đều bị từ chối', () => {
  const config = join(project, 'qc', 'qc.config.json');
  const kept = readFileSync(config, 'utf8');
  writeFileSync(config, kept.replace('"maxRepair":1', '"maxRepair":2'));
  const changed = qc('run', '--pbi', '002');
  assert.equal(changed.status, 4);
  assert.match(changed.out.errors[0], /đã đổi sau khi đóng băng/);
  writeFileSync(config, kept);

  assert.equal(qc('freeze', '--pbi', '002').status, 0);
  writeSecond('b.spec.ts', HELPED);
  const early = qc('run', '--pbi', '002');
  assert.equal(early.status, 4);
  assert.match(early.out.errors[0], /bản đóng băng/);

  const fake = join(project, 'qc', 'pbi', '002', 'node_modules');
  mkdirSync(fake);
  assert.equal(qc('freeze', '--pbi', '002').status, 2);
  assert.equal(qc('run', '--pbi', '002').status, 2);
  rmSync(fake, { recursive: true });
});
