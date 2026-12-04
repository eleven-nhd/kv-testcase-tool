// Phân loại được kiểm bằng Playwright và Chromium thật, qua đúng reporter, config và tsconfig engine sinh.
// Guard không tham gia ở đây: nhiều ca dưới đây là thứ guard chặn, reporter phải bắt được nếu chúng lọt qua.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Config } from '../src/common.ts';
import { analyzeSource } from '../src/guard.ts';
import { findPlaywright, readReport, runFile, writeHarness, type FileRun, type Outcome } from '../src/playwright.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
mkdirSync(join(root, '.tmp'), { recursive: true });
const project = mkdtempSync(join(root, '.tmp', 'qc classify '));
const pbi = join(project, 'qc', 'pbi', '001');
const testsDir = join(pbi, 'tests');

const PAGE = '<title>T</title><h1>Trang</h1><p role="status">A</p><p role="status">B</p><button disabled>Lưu</button><ul></ul>';
let server: Server;
let baseUrl = '';
let closed = ''; // cổng không có ai nghe
let flaky = 0;

before(async () => {
  server = createServer((req, res) => {
    const send = (code: number, type: string, body: string) => { res.writeHead(code, { 'content-type': type }); res.end(body); };
    if (req.url === '/p') return send(200, 'text/html; charset=utf-8', PAGE);
    if (req.url === '/500') return send(500, 'application/json', '{"error":"items.map is not a function"}');
    if (req.url === '/503') return send(503, 'text/plain', 'TypeError: x\nError: apiRequestContext.get: connect ECONNREFUSED 1\nQC_RESET_FAILED\nMatcher error: y');
    if (req.url === '/__bad') return send(500, 'text/plain', 'x');
    if (req.url === '/flaky') return send(++flaky < 3 ? 500 : 200, 'text/plain', 'x');
    send(200, 'application/json', '{"items":[]}');
  });
  await new Promise<void>((done) => server.listen(0, done));
  baseUrl = `http://localhost:${(server.address() as { port: number }).port}`;
  const spare = createServer();
  await new Promise<void>((done) => spare.listen(0, done));
  closed = `http://localhost:${(spare.address() as { port: number }).port}`;
  await new Promise((done) => spare.close(done));
  mkdirSync(join(testsDir, 'api'), { recursive: true });
});
after(() => {
  server.close();
  rmSync(project, { recursive: true, force: true });
});

/** Chạy một file bằng harness của engine, rút ngắn thời gian chờ để test engine chạy nhanh. */
async function execute(name: string, source: string): Promise<FileRun> {
  const config = { target: { baseUrl }, reset: { method: 'POST', path: '/__bad' } } as Config;
  const configPath = writeHarness(testsDir, config);
  const text = readFileSync(configPath, 'utf8').replace('timeout: 30_000', 'timeout: 8_000')
    .replace('timeout: 5_000', 'timeout: 700').replace('actionTimeout: 10_000', 'actionTimeout: 1_500');
  writeFileSync(configPath, text);
  const filePath = join(testsDir, 'api', `${name}.spec.ts`);
  writeFileSync(filePath, `import { test, expect } from '@playwright/test';\nimport { resetApp } from '../_qc/helpers';\n${source}`);
  const reportPath = join(project, `${name}.json`);
  await runFile({ cli: findPlaywright(project), configPath, project, filePath, reportPath, outputDir: join(project, 'output') });
  rmSync(filePath);
  return readReport(reportPath);
}

const ui = (title: string, line: string) => `test('${title}', async ({ page }) => {\n  await page.goto('/p');\n  ${line}\n});`;
const api = (title: string, line: string) => `test('${title}', async ({ request }) => {\n  ${line}\n});`;

function check(run: FileRun, expected: Record<string, Outcome['class']>) {
  assert.equal(run.loadError, null, run.loadError ?? '');
  const actual = Object.fromEntries(run.outcomes.map((o) => [o.title, o.class]));
  assert.deepEqual(actual, expected, run.outcomes.map((o) => `${o.title} ${o.class}\n${o.message}`).join('\n---\n'));
}

test('A1: lỗi của matcher vì thiếu hoặc trùng phần tử là element_mismatch; thao tác hỏng mới là locator_error', async () => {
  const cases: [string, string, Outcome['class']][] = [
    ['thiếu thông báo', `await expect(page.getByRole('alert')).toBeVisible();`, 'element_mismatch'],
    ['thiếu chữ', `await expect(page.getByRole('alert')).toHaveText('Lỗi');`, 'element_mismatch'],
    ['danh sách rỗng', `await expect(page.getByRole('listitem')).toHaveCount(2);`, 'assertion_failure'],
    ['hiện trùng', `await expect(page.getByRole('status')).toHaveText('Đã lưu');`, 'element_mismatch'],
    ['hiện trùng có lời riêng', `await expect(page.getByRole('status'), 'một thông báo').toBeVisible();`, 'element_mismatch'],
    ['phủ định trên phần tử thiếu', `await expect(page.getByRole('textbox')).not.toHaveValue('a');`, 'element_mismatch'],
    ['nút bị khóa, kỳ vọng mở', `await expect(page.getByRole('button')).toBeEnabled();`, 'assertion_failure'],
    ['chữ của app giống lời báo', `await expect(page.getByRole('heading')).toHaveText('element(s) not found');`, 'assertion_failure'],
    ['soft thiếu phần tử rồi fail', `await expect.soft(page.getByRole('alert')).toBeVisible();\n  expect(1).toBe(2);`, 'element_mismatch'],
    ['bấm nút bị khóa', `await page.getByRole('button').click();\n  expect(1).toBe(1);`, 'locator_error'],
    ['bấm thứ không có', `await page.getByRole('link').click();`, 'locator_error'],
    ['bấm trúng hai thứ', `await page.getByRole('status').click();`, 'locator_error'],
  ];
  check(await execute('a1', cases.map(([t, line]) => ui(t, line)).join('\n')),
    Object.fromEntries(cases.map(([t, , c]) => [t, c])));
});

test('C1, C2: chữ trong body hay diff của app không đổi loại lỗi; chỉ lỗi kết nối thật mới là env_error', async () => {
  const run = await execute('c12', [
    api('app 500 có chữ lỗi script', `expect(await (await request.get('/500')).json()).toEqual({ ok: true });`),
    api('app 503 có chữ lỗi môi trường', `expect(await (await request.get('/503')).text()).toBe('ok');`),
    api('toBeOK in cả body', `await expect(await request.get('/503')).toBeOK();`),
    api('lời riêng lấy từ body', `const r = await request.get('/503');\n  expect(r.status(), await r.text()).toBe(200);`),
    api('kết nối bị từ chối', `await request.get('${closed}/x');`),
    api('kết nối bị từ chối trong poll', `await expect.poll(async () => (await request.get('${closed}/x')).status(), { timeout: 300 }).toBe(200);`),
    ui('goto bị từ chối', `await page.goto('${closed}/x');`),
    api('reset hỏng trong thân', `await resetApp(request);`),
  ].join('\n'));
  check(run, {
    'app 500 có chữ lỗi script': 'assertion_failure', 'app 503 có chữ lỗi môi trường': 'assertion_failure',
    'toBeOK in cả body': 'assertion_failure', 'lời riêng lấy từ body': 'assertion_failure',
    'kết nối bị từ chối': 'env_error', 'kết nối bị từ chối trong poll': 'env_error',
    'goto bị từ chối': 'env_error', 'reset hỏng trong thân': 'env_error',
  });
});

test('C3, C4: lỗi script ở bất kỳ đâu là script_error; fail trong hook là harness_error', async () => {
  const hooked = (title: string, hook: string) =>
    `test.describe('${title}', () => {\n  ${hook}\n  test('${title}', async () => { expect(1).toBe(1); });\n});`;
  const run = await execute('c34', [
    api('soft fail rồi TypeError', `expect.soft(1).toBe(2);\n  const x: any = undefined; x.id;`),
    api('dùng sai matcher', `expect(1).toHaveLength(1);`),
    api('matcher locator trên số', `await expect(1 as any).toBeVisible();`),
    api('TypeError trong poll', `await expect.poll(() => (undefined as any).id, { timeout: 300 }).toBe(2);`),
    api('chỉ soft fail', `expect.soft(1).toBe(2);`),
    api('throw thường', `throw new Error('abc');`),
    `test('quá giờ', async () => { test.setTimeout(1000); await new Promise(() => {}); });`,
    hooked('beforeEach fail', `test.beforeEach(async () => { expect('seed').toBe('x'); });`),
    hooked('beforeEach soft fail', `test.beforeEach(async () => { expect.soft(1).toBe(2); });`),
    hooked('beforeAll fail', `test.beforeAll(async () => { expect(1).toBe(2); });`),
    hooked('afterEach fail', `test.afterEach(async () => { expect(1).toBe(2); });`),
    hooked('hook bấm hỏng', `test.beforeEach(async ({ page }) => { await page.goto('/p'); await page.getByRole('link').click(); });`),
    hooked('hook TypeError', `test.beforeEach(async () => { (undefined as any).a; });`),
    hooked('hook reset hỏng', `test.beforeEach(async ({ request }) => { await resetApp(request); });`),
  ].join('\n'));
  check(run, {
    'soft fail rồi TypeError': 'script_error', 'dùng sai matcher': 'script_error', 'matcher locator trên số': 'script_error',
    'TypeError trong poll': 'script_error', 'chỉ soft fail': 'assertion_failure', 'throw thường': 'harness_error',
    'quá giờ': 'timeout', 'beforeEach fail': 'harness_error', 'beforeEach soft fail': 'harness_error',
    'beforeAll fail': 'harness_error', 'afterEach fail': 'harness_error', 'hook bấm hỏng': 'harness_error',
    'hook TypeError': 'script_error', 'hook reset hỏng': 'env_error',
  });
});

test('A3: pass mà không expect nào chạy, hoặc expect fail bị nuốt, là vacuous', async () => {
  const run = await execute('a3', [
    api('che tên expect', `const expect = (_: unknown) => ({ toBe(_v: unknown) {} });\n  expect(1).toBe(999);`),
    api('hàm không gọi', `const f = () => { expect(1).toBe(999); };\n  void f;`),
    api('vòng lặp rỗng', `const body = await (await request.get('/items')).json();\n  for (const i of body.items) expect(i.price).toBe(999);`),
    ui('then nuốt lỗi', `await expect(page.getByRole('alert')).toBeVisible().then(() => 0, () => 0);`),
    ui('allSettled', `await Promise.allSettled([expect(page.getByRole('alert')).toBeVisible()]);`),
    api('catch trên hàm phụ', `const f = async () => { expect(1).toBe(999); };\n  expect(1).toBe(1);\n  await f().catch(() => {});`),
    `test.describe('hook', () => {\n  test.beforeEach(async () => { expect(1).toBe(1); });\n  test('chỉ có expect trong hook', async () => {});\n});`,
    api('toPass thử lại rồi đạt', `let i = 0;\n  await expect(async () => { expect(++i).toBe(3); }).toPass({ timeout: 5000 });`),
    api('expect trong test.step', `await test.step('bước', async () => { expect(1).toBe(1); });`),
    api('vòng lặp rỗng sau status', `const res = await request.get('/items');\n  expect(res.status()).toBe(200);\n  for (const i of (await res.json()).items) {\n    expect(i)\n      .toBe(999);\n  }`),
  ].join('\n'));
  check(run, {
    'che tên expect': 'vacuous', 'hàm không gọi': 'vacuous', 'vòng lặp rỗng': 'vacuous', 'then nuốt lỗi': 'vacuous',
    'allSettled': 'vacuous', 'catch trên hàm phụ': 'vacuous', 'chỉ có expect trong hook': 'vacuous',
    'toPass thử lại rồi đạt': 'passed', 'expect trong test.step': 'passed', 'vòng lặp rỗng sau status': 'passed',
  });
  // Dòng của matcher chạy thật được ghi lại; dòng trong vòng lặp rỗng không có mặt.
  assert.equal(run.outcomes.find((o) => o.title === 'vòng lặp rỗng sau status')!.lines.length, 1);
});

test('A3: dòng expect guard đọc được trùng với dòng Playwright báo, kể cả khi viết nhiều dòng', async () => {
  const body = ui('nhiều dòng', `await expect(\n    page.getByRole('heading'),\n  )\n    .toHaveText(\n      'Trang',\n    );\n  expect(1)\n    .not\n    .toBe(2);\n  await expect.poll(() => 1).toBe(1);\n  expect.soft(2).toBe(2);`);
  const run = await execute('lines', body);
  const header = `import { test, expect } from '@playwright/test';\nimport { resetApp } from '../_qc/helpers';\n`;
  const [info] = analyzeSource('api/lines.spec.ts', header + body, { allowedHosts: [] }).tests;
  assert.deepEqual([...run.outcomes[0]!.lines].sort((a, b) => a - b), info!.assertions.map((a) => a.matcherLine));
});

test('A4b: tsconfig có "paths" phía trên thư mục test không thay được @playwright/test', async () => {
  writeFileSync(join(pbi, 'fake-pw.ts'), `export const test: any = (_t: string, _f: unknown) => {};\nexport const expect: any = () => ({ toBe() {} });\n`);
  writeFileSync(join(pbi, 'tsconfig.json'), JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { '@playwright/test': ['./fake-pw.ts'] } } }));
  try {
    check(await execute('a4', api('một cộng một', `expect(1 + 1).toBe(3);`)), { 'một cộng một': 'assertion_failure' });
  } finally {
    rmSync(join(pbi, 'tsconfig.json'));
    rmSync(join(pbi, 'fake-pw.ts'));
  }
});

test('A5: có thử lại thì lấy lượt đầu và đánh dấu không ổn định', async () => {
  const run = await execute('a5', `test.describe.configure({ retries: 5 });\n${api('500 500 200', `expect((await request.get('/flaky')).status()).toBe(200);`)}`);
  check(run, { '500 500 200': 'assertion_failure' });
  assert.equal(run.outcomes[0]!.retried, true);
});
