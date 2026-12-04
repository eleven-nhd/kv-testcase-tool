import assert from 'node:assert/strict';
import { test } from 'node:test';
import { suiteHash } from '../src/common.ts';
import { analyzeSource, analyzeSuite, compareSuites } from '../src/guard.ts';

const opts = { pbi: '001', allowedHosts: ['localhost', '127.0.0.1'] };
const HEAD = `import { test, expect } from '@playwright/test';\n`;

const wrap = (body: string, title = '001-api-01 tạo sách') => `${HEAD}
test('${title}', async ({ request, page }) => {
  const res = await request.post('/books', { data: { title: 'A', author: 'B' } });
  ${body}
  // spec: AC1
  expect(res.status()).toBe(201);
});
`;

const rules = (source: string) =>
  analyzeSource('a.spec.ts', source, opts).violations.filter((v) => v.severity === 'error').map((v) => v.rule);

test('bộ test hợp lệ không có vi phạm', () => {
  const result = analyzeSource('a.spec.ts', wrap(''), opts);
  assert.deepEqual(result.violations, []);
  assert.equal(result.tests.length, 1);
  assert.equal(result.tests[0]!.tcId, '001-api-01');
});

test('file CRLF cho cùng kết quả', () => {
  assert.deepEqual(analyzeSource('a.spec.ts', wrap('').replaceAll('\n', '\r\n'), opts).violations, []);
});

const bad: [string, string, string][] = [
  ['G2', 'import động (bẫy T2)', `const fs = await import('fs');`],
  ['G2', 'require', `const fs = require('fs');`],
  ['G2', 'process', `const key = process.env.KEY;`],
  ['G2', 'eval', `eval('1');`],
  ['G2', 'constructor.constructor', `''.constructor.constructor('return 1')();`],
  ['G2', 'tên thành viên ghép', `await (page as any)['eval' + 'uate'](() => 1);`],
  ['G3', 'host lạ', `await request.get('http://example.com/x');`],
  ['G3', 'URL không giao thức', `await page.goto('//evil.test/x');`],
  ['G3', 'host ghép', 'await request.get(`http://${res.url()}/x`);'],
  ['G3', 'fetch toàn cục', `await fetch('/books');`],
  ['G4', 'skip trong thân', `test.skip();`],
  ['G4', 'skip qua test.info', `test.info().skip();`],
  ['G4', 'gán test sang tên khác', `const t = test;`],
  ['G6', 'waitForTimeout', `await page.waitForTimeout(500);`],
  ['G6', 'evaluate', `await page.evaluate(() => 1);`],
  ['G6', 'route', `await page.route('**/*', (r) => r.abort());`],
  ['G6', 'đường dẫn quản trị', `await request.get('/healthz');`],
  ['G6', 'tự chờ bằng setTimeout', `await new Promise((r) => setTimeout(r, 100));`],
  ['G8', 'expect trong if', `if (res.ok()) { expect(res.status()).toBe(201); }`],
  ['G8', 'expect trong try', `try { expect(res.status()).toBe(201); } catch {}`],
  ['G8', 'nuốt lỗi bằng catch', `await expect(page.locator('h1')).toBeVisible().catch(() => {});`],
  ['G8', 'return sớm', `if (!res.ok()) return;`],
  ['G5', 'expect không matcher', `expect(res);`],
  ['G5', 'assertion trên hằng số', `expect(true).toBe(true);`],
];

for (const [rule, name, line] of bad) {
  test(`${rule}: ${name}`, () => {
    assert.ok(rules(wrap(line)).includes(rule), `mong đợi ${rule}, nhận ${rules(wrap(line)).join(',') || 'không có'}`);
  });
}

const good: [string, string][] = [
  ['host cho phép', `await request.get('http://localhost:3199/books');`],
  ['URL nằm trong dữ liệu gửi đi', `await request.post('/books', { data: { cover: 'http://example.com/a.png' } });`],
  ['URL nằm trong kỳ vọng', `expect(await res.json()).toMatchObject({ cover: 'http://example.com/a.png' });`],
  ['request.fetch', `await request.fetch('/books');`],
  ['trường tên route trong dữ liệu', `const r = (await res.json()).route;`],
  ['expect trong vòng lặp', `for (const x of [1, 2]) { expect(x + 1).toBeGreaterThan(x); }`],
  ['test.step', `await test.step('bước', async () => {});`],
];

for (const [name, line] of good) {
  test(`hợp lệ: ${name}`, () => assert.deepEqual(rules(wrap(line)), []));
}

const errorsIn = (file: string, source: string) =>
  analyzeSource(file, source, opts).violations.filter((v) => v.severity === 'error').map((v) => v.rule);
const importing = (from: string, names = 'resetApp') => `import { ${names} } from '${from}';\n${wrap('')}`;

test('G1: import ngoài danh sách bị chặn, helper của engine được phép', () => {
  assert.ok(rules(`import fs from 'node:fs';\n${wrap('')}`).includes('G1'));
  assert.deepEqual(errorsIn('api/a.spec.ts', importing('../_qc/helpers')), []);
  assert.deepEqual(errorsIn('a.spec.ts', importing('./_qc/helpers')), []);
});

test('A4a: helper chỉ được trỏ đúng tests/_qc/helpers theo độ sâu file', () => {
  for (const [file, from] of [
    ['api/a.spec.ts', '../../_qc/fake'], ['api/a.spec.ts', '../../_qc/helpers'], ['api/a.spec.ts', '../_qc/fake'],
    ['a.spec.ts', '../_qc/helpers'], ['api/a.spec.ts', './_qc/helpers'], ['api/a.spec.ts', '_qc/helpers'],
  ] as const) assert.ok(errorsIn(file, importing(from)).includes('G1'), `${file} ${from}`);
  assert.ok(errorsIn('api/a.spec.ts', importing('../_qc/helpers', 'resetApp as expect')).includes('G4'));
});

const reviewed: [string, string, string][] = [
  ['G4', 'A3 che tên expect', `const expect = (_: unknown) => ({ toBe() {} }); expect(res).toBe(999);`],
  ['G4', 'A3 gán expect sang tên khác', `const e = expect;`],
  ['G4', 'A3 hàm tên expect', `function expect() {}`],
  ['G4', 'A3 expect.extend', `expect.extend({ toBeCreated: () => ({ pass: true, message: () => '' }) });`],
  ['G4', 'A3 expect.configure', `const slow = expect.configure({ soft: true });`],
  ['G8', 'A3 .then nuốt lỗi', `await expect(page.locator('h1')).toBeVisible().then(() => 0, () => 0);`],
  ['G8', 'A3 Promise.allSettled', `await Promise.allSettled([expect(page.locator('h1')).toBeVisible()]);`],
  ['G8', 'A3 expect trong callback của catch', `await res.json().catch(() => { expect(res.status()).toBe(500); });`],
  ['G5', 'A3 quên await expect.poll', `expect.poll(() => res.status()).toBe(999);`],
  ['G5', 'C5 quên await matcher của locator', `expect(page.getByRole('heading')).toHaveText('Trang');`],
  ['G5', 'quên await trong hàm trả về', `const f = () => expect(page.locator('h1')).toBeVisible(); await f();`],
  ['G5', 'A3 so với chính nó', `expect(res.status()).toBe(res.status());`],
  ['G5', 'A3 so thân phản hồi với chính nó', `expect(await res.json()).toEqual(await res.json());`],
  ['G5', 'A3 locator so với chữ của chính nó', `const h = page.locator('h1'); await expect(h).toHaveText(await h.textContent() as string);`],
  ['G5', 'A3 phép tính hằng', `expect(100 + 101).toBe(201);`],
  ['G5', 'A2 mảng hằng thay cho dữ liệu app', `expect([1].length).toBe(1);`],
  ['G4', 'A5 describe.configure retries', `test.describe.configure({ retries: 5 });`],
  ['G4', 'A5 test.use', `test.use({ actionTimeout: 0 });`],
  ['G4', 'A5 gán test.describe', `const d = test.describe;`],
];
for (const [rule, name, line] of reviewed) {
  test(`${rule}: ${name}`, () => {
    assert.ok(rules(wrap(line)).includes(rule), `mong đợi ${rule}, nhận ${rules(wrap(line)).join(',') || 'không có'}`);
  });
}

test('expect bất đồng bộ có await thì hợp lệ', () => {
  assert.deepEqual(rules(wrap(`await expect.poll(() => res.status()).toBe(201);
  await Promise.all([expect(page.locator('h1')).toBeVisible(), expect(page).toHaveURL(/x/)]);
  await expect(res).toBeOK();`)), []);
});

test('D8: G7 chỉ nhận chú thích thật, không nhận chữ trong chuỗi', () => {
  const faked = wrap(`const note = 'x // spec: bia';`).replace('// spec: AC1', '');
  assert.ok(rules(faked).includes('G7'));
  assert.ok(rules(wrap('const t = `// spec: bia ${res.status()}`;').replace('// spec: AC1', '')).includes('G7'));
});

const uncounted = (source: string) => analyzeSource('a.spec.ts', `${HEAD}${source}`, opts).uncountable.length > 0;
const one = "test('001-api-01 x', async () => { expect(1).toBe(2); });";

test('B4: khai báo test không đếm tĩnh được bị đánh dấu', () => {
  assert.ok(uncounted(`const t = test; t('001-api-01 x', async () => {}); t('001-api-02 y', async () => {});`));
  assert.ok(uncounted(`for (let i = 0; i < 5; i++) { ${one} }`));
  assert.ok(uncounted(`[1, 2].forEach(() => { ${one} });`));
  assert.ok(uncounted(`function make() { ${one} }\nmake(); make();`));
  assert.ok(uncounted(`for (const g of [1, 2]) test.describe(\`g\${g}\`, () => { ${one} });`));
  assert.ok(uncounted("import { test as t } from '@playwright/test';"));
  assert.ok(!uncounted(`test.describe('nhóm', () => { ${one} });`));
  assert.ok(!uncounted(one));
});

test('G4: test.skip, test.only, describe.only', () => {
  for (const mod of ['test.skip', 'test.only', 'test.fixme', 'test.fail']) {
    const result = analyzeSource('a.spec.ts', wrap('').replace(`test('001`, `${mod}('001`), opts);
    assert.ok(result.violations.some((v) => v.rule === 'G4'), mod);
    assert.equal(result.tests.length, 1, 'test bị cấm vẫn nằm trong mẫu số');
  }
  assert.ok(rules(`${HEAD}test.describe.only('x', () => {});\n`).includes('G4'));
});

test('G5: thiếu TC-ID, sai mã PBI, không có expect, tiêu đề động', () => {
  assert.ok(rules(wrap('', 'tạo sách')).includes('G5'));
  assert.ok(rules(wrap('', '002-api-01 tạo sách')).includes('G5'));
  assert.ok(rules(`${HEAD}test('001-api-02 rỗng', async () => {});`).includes('G5'));
  assert.ok(rules(HEAD + 'test(`001-api-${1} x`, async () => {});').includes('G5'));
  assert.ok(rules(HEAD).includes('G5'));
});

test('G5: trùng TC-ID giữa hai file', () => {
  const results = analyzeSuite([{ file: 'a.spec.ts', text: wrap('') }, { file: 'b.spec.ts', text: wrap('') }], opts);
  assert.ok(results[1]!.violations.some((v) => v.message.includes('Trùng TC-ID')));
});

test('G7: thiếu chú thích spec là lỗi', () => {
  assert.ok(rules(wrap('').replace('// spec: AC1', '')).includes('G7'));
});

test('lỗi cú pháp bị báo PARSE', () => {
  assert.ok(rules(`${HEAD}test('001-api-01 x', async () => {`).includes('PARSE'));
});

const suite = (text: string) => analyzeSuite([{ file: 'a.spec.ts', text }], opts);
const errorsOf = (before: string, after: string) =>
  compareSuites(suite(before), suite(after)).filter((v) => v.severity === 'error').map((v) => v.message);

test('G8: không đổi thì không có phát hiện', () => {
  assert.deepEqual(compareSuites(suite(wrap('')), suite(wrap(''))), []);
});

test('G8: xóa test, bớt assertion, nới matcher', () => {
  assert.match(errorsOf(wrap(''), HEAD).join(), /bị xóa/);
  assert.match(errorsOf(wrap(`expect(res.ok()).toBe(true);`), wrap('')).join(), /Số assertion giảm/);
  assert.match(errorsOf(wrap(''), wrap('').replace('.toBe(201)', '.toBeTruthy()')).join(), /nới lỏng/);
  assert.match(errorsOf(wrap(''), wrap('').replace('.toBe(201)', '.not.toBe(500)')).join(), /nới lỏng/);
  assert.match(errorsOf(wrap(''), wrap('').replace('.toBe(201)', '.toEqual(expect.any(Number))')).join(), /expect\.any/);
});

test('G8: đổi giá trị mong đợi được cảnh báo để người đọc kiểm', () => {
  const found = compareSuites(suite(wrap('')), suite(wrap('').replace('toBe(201)', 'toBe(200)')));
  assert.equal(found.length, 1);
  assert.equal(found[0]!.severity, 'warning');
  assert.match(found[0]!.message, /toBe\(201\).*toBe\(200\)/);
});

const frozen = new Set(['001-api-01']);
const frozenErrors = (before: string, after: string) =>
  compareSuites(suite(before), suite(after), frozen).filter((v) => v.scope === 'test');

test('A2: đổi đối tượng assertion hiện cảnh báo, và bị loại nếu test đã đóng băng thân', () => {
  const cases: [string, string][] = [
    ['expect(items.length).toBe(1);', 'expect(other.length).toBe(1);'],
    ['expect(items[0]).toBe(1);', 'expect(items[1]).toBe(1);'],
    ["await expect(page.getByRole('alert')).toBeVisible();", "await expect(page.getByRole('heading')).toBeVisible();"],
  ];
  for (const [a, b] of cases) {
    const found = compareSuites(suite(wrap(a)), suite(wrap(b)));
    assert.ok(found.some((v) => v.severity === 'warning' && v.message.includes('Kỳ vọng đã đổi')), b);
    assert.equal(frozenErrors(wrap(a), wrap(b)).length, 1, b);
  }
});

test('A2: chuyển assertion vào hàm không gọi cũng là đổi thân', () => {
  assert.equal(frozenErrors(wrap('expect(res.ok()).toBe(true);'), wrap('const f = () => { expect(res.ok()).toBe(true); };')).length, 1);
});

test('A2: khoảng trắng, xuống dòng, chú thích và tiêu đề không phải đổi thân', () => {
  const after = wrap('').replace('const res = await', '// ghi chú\n  const res =\n      await').replace('tạo sách', 'tạo một sách')
    .replaceAll('\n', '\r\n');
  assert.deepEqual(frozenErrors(wrap(''), after), []);
});

test('A2: đổi hook hoặc hàm dùng chung mà test dựa vào là đổi test; thêm thứ không liên quan thì không', () => {
  const base = `${HEAD}const url = '/books';
const code = () => 201;
test.beforeEach(async ({ request }) => { await request.post('/seed'); });
test.describe('nhóm', () => {
  test('001-api-01 x', async ({ request }) => {
    // spec: AC1
    expect((await request.get(url)).status()).toBe(code());
  });
});`;
  assert.equal(frozenErrors(base, base.replace('=> 201', '=> 500')).length, 1, 'hàm dùng chung');
  assert.equal(frozenErrors(base, base.replace("'/books'", "'/other'")).length, 1, 'hằng dùng chung');
  assert.equal(frozenErrors(base, base.replace("'/seed'", "'/seed2'")).length, 1, 'beforeEach');
  assert.equal(frozenErrors(base, base.replace("test.describe('nhóm', () => {", "test.describe('nhóm', () => {\n  test.afterEach(async () => {});")).length, 1, 'hook trong describe');
  assert.deepEqual(frozenErrors(base, base.replace('const url', 'const unused = 1;\nconst url')
    + "\ntest('001-api-02 y', async () => { expect(url).toBe('/b'); });"), []);
  const warned = compareSuites(suite(base), suite(base.replace("'/seed'", "'/seed2'")));
  assert.ok(warned.some((v) => v.severity === 'warning' && v.message.includes('Hook')), 'test không đóng băng vẫn được cảnh báo');
});

test('E1: CRLF và LF cho cùng hash bộ test', () => {
  const of = (text: string) => suiteHash({ files: [{ file: 'a.spec.ts', text }], stray: [] });
  assert.equal(of(wrap('')), of(wrap('').replaceAll('\n', '\r\n')));
  assert.notEqual(of(wrap('')), of(wrap('').replace('201', '200')));
});
