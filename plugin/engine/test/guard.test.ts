import assert from 'node:assert/strict';
import { test } from 'node:test';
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

test('G1: import ngoài danh sách bị chặn, helper của engine được phép', () => {
  assert.ok(rules(`import fs from 'node:fs';\n${wrap('')}`).includes('G1'));
  assert.deepEqual(rules(`import { resetApp } from '../_qc/helpers';\n${wrap('')}`), []);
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
