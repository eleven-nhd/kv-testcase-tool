// Kiểm report trên dữ liệu thô dựng sẵn (cùng định dạng reporter của engine ghi).
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { reportName, sealIteration } from '../src/evaluate.ts';
import { COMMENT_MARK, report } from '../src/report.ts';
import { freeze } from '../src/run.ts';

let project = '';
let dir = '';
let runDir = '';
let runId = '';

const json = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value));
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
// Mỗi test chiếm 4 dòng sau dòng import, nên expect của test n ở dòng 4n.
const spec = (n: number, path = '/x') => `test('001-api-0${n} ca', async ({ request }) => {
  // spec: AC${n}
  expect((await request.get('${path}')).status()).toBe(200);
});`;
const source = (specs: string[]) => ["import { test, expect } from '@playwright/test';", ...specs].join('\n');
const original = () => source([spec(1), spec(2), spec(3), spec(4)]);
const specPath = () => join(dir, 'tests', 'a.spec.ts');

type Kind = 'pass' | 'fail' | 'script' | 'element' | 'env';
const MESSAGES: Record<Exclude<Kind, 'pass'>, string> = {
  fail: 'Error: expect(received).toBe(expected) // Object.is equality\n\nExpected: 200\nReceived: 500',
  script: 'TypeError: x is not a function | a',
  element: "Error: expect(locator).toBeVisible() failed\n\nLocator: getByRole('alert')\nError: element(s) not found",
  env: 'Error: apiRequestContext.get: connect ECONNREFUSED 127.0.0.1:1',
};
const BASE: Kind[] = ['pass', 'fail', 'element', 'script'];

/** Dựng một lần chạy: kinds[i] là kết quả của test i+1, cho mọi lượt. */
function iteration(kinds: Kind[], options: { rounds?: Kind[][]; seal?: boolean } = {}) {
  const history = (() => { try { return read(join(runDir, 'run.json')).iterations; } catch { return []; } })();
  const n = readdirSync(runDir).filter((name) => name.startsWith('iter-')).length;
  const iter = join(runDir, `iter-${n}`);
  mkdirSync(join(iter, 'tests'), { recursive: true });
  cpSync(specPath(), join(iter, 'tests', 'a.spec.ts'));
  const rounds = options.rounds ?? [kinds, kinds];
  rounds.forEach((round, a) => json(join(iter, reportName(a + 1, 0)), {
    schema: 'qc.raw/1', errors: [],
    tests: round.map((kind, i) => ({
      title: `001-api-0${i + 1} ca`,
      results: [{
        status: kind === 'pass' ? 'passed' : 'failed', errors: kind === 'pass' ? [] : [MESSAGES[kind]],
        expects: 1, swallowed: kind === 'pass' ? 0 : 1, hookFailed: false, lines: [4 * (i + 1)],
      }],
    })),
  }));
  json(join(iter, 'meta.json'), { schema: 'qc.iter/1', repeat: rounds.length, attempts: rounds.length, environmentErrors: [] });
  history.push({ iteration: n, seal: sealIteration(iter) });
  json(join(runDir, 'run.json'), { iterations: history });
  return iter;
}

function newFreeze(now?: Date) {
  runId = freeze(project, '001', now).data.runId;
  runDir = join(dir, 'runs', runId);
}

const defects = (list: unknown[]) => json(join(runDir, 'defects.json'), { defects: list });
const markdown = () => readFileSync(join(dir, 'report.md'), 'utf8');

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), 'qc report '));
  dir = join(project, 'qc', 'pbi', '001');
  mkdirSync(join(dir, 'tests'), { recursive: true });
  json(join(project, 'qc', 'qc.config.json'),
    { allowedHosts: ['localhost'], target: { command: ['node', 'a.js'], port: 3999, health: '/health' } });
  writeFileSync(specPath(), original());
  writeFileSync(join(dir, 'pbi.md'), '- AC1 a\n- AC2 b\n- AC3 c\n- AC4 d\n- AC5 e\n');
  writeFileSync(join(dir, 'plan.md'), 'status: approved\n\n| 001-api-02 | api | AC2 |\n');
  json(join(dir, 'plan.json'), { cases: [
    { tcId: '001-api-01', ac: ['AC1'] },
    { tcId: '001-api-02', source: 'bookshelf.feature' },
    { tcId: '001-api-03', source: 'AC3; openapi', assumption: true },
    { tcId: '001-api-04', ac: ['AC4'] },
    { tcId: '001-api-09', ac: ['AC4'] },
  ] });
  newFreeze();
});
afterEach(() => rmSync(project, { recursive: true, force: true }));

const standard = () => {
  iteration(BASE);
  defects([
    { id: 'D1', tcIds: ['001-api-02'], ac: 'AC2', expected: '200', actual: '500', status: 'confirmed' },
    { id: 'D2', tcIds: ['001-api-03', '001-api-01'], ac: 'AC3' },
  ]);
};

test('số liệu và trạng thái theo AC; status do Claude ghi bị bỏ qua', () => {
  standard();
  const r = report(project, '001');
  assert.deepEqual(r.rates.executable, { count: 2, of: 4, value: 0.5 });
  assert.deepEqual(r.rates.executableWithElementMismatch, { count: 3, of: 4, value: 0.75 });
  assert.deepEqual(r.bugsFound, { confirmed: 0, candidate: 2, rejected: 0, unanalysedFailures: 0 });
  assert.deepEqual(r.acceptance.map((a) => [a.ac, a.state]),
    [['AC1', 'xanh'], ['AC2', 'nghi lỗi'], ['AC3', 'nghi lỗi'], ['AC4', 'chưa kiểm đủ'], ['AC5', 'chưa có test']]);
  assert.deepEqual(r.casesNotGenerated, ['001-api-09']);
  assert.ok(r.warnings.some((w) => w.includes('D2')), 'test pass không được nằm trong nghi lỗi');
  assert.ok(markdown().includes(COMMENT_MARK));
  assert.ok(markdown().includes('2/4 (50.0%)'));
  assert.ok(markdown().includes('3/4 (75.0%)'));
  assert.ok(markdown().includes('function \\| a'));
  assert.match(markdown(), /Số lần chạy lệnh run \| 1 \(1 hoàn tất\)/);
  assert.doesNotMatch(markdown(), /CẢNH BÁO QUAN TRỌNG/);
});

test('xác nhận và bác của người dùng được lưu qua các lần lập báo cáo; element_mismatch xác nhận được', () => {
  standard();
  report(project, '001', { confirm: ['001-api-02', '001-api-03'] });
  assert.equal(report(project, '001').bugsFound.confirmed, 2);
  report(project, '001', { reject: ['001-api-03:test hiểu sai đặc tả'] });
  const again = report(project, '001');
  assert.deepEqual(again.bugsFound, { confirmed: 1, candidate: 0, rejected: 1, unanalysedFailures: 0 });
  assert.equal(again.acceptance[1]!.state, 'lỗi đã xác nhận');
  assert.equal(again.acceptance[2]!.state, 'chưa kiểm đủ');
});

test('không xác nhận được test không fail; bác phải có lý do', () => {
  standard();
  assert.throws(() => report(project, '001', { confirm: ['001-api-01'] }), /không phải test assertion fail/);
  assert.throws(() => report(project, '001', { confirm: ['001-api-04'] }), /không phải test assertion fail/);
  assert.throws(() => report(project, '001', { reject: ['001-api-02'] }), /lý do/);
});

test('test fail chưa phân tích được nêu ra', () => {
  iteration(BASE);
  assert.equal(report(project, '001').bugsFound.unanalysedFailures, 2);
});

test('D1: xác nhận TC chưa có trong defects.json vẫn là một lỗi riêng', () => {
  iteration(BASE);
  const r = report(project, '001', { confirm: ['001-api-02'] });
  assert.deepEqual(r.bugsFound, { confirmed: 1, candidate: 0, rejected: 0, unanalysedFailures: 1 });
  assert.equal(report(project, '001').bugsFound.confirmed, 1);
});

test('D2: thân test hoặc thông báo lỗi đổi thì quyết định cũ về lại candidate', () => {
  standard();
  report(project, '001', { confirm: ['001-api-03'] });
  // Test element_mismatch được sửa thành assertion khác hẳn rồi vẫn fail.
  writeFileSync(specPath(), original().replace(spec(3), spec(3, '/khac')));
  iteration(['pass', 'fail', 'fail', 'script']);
  const r = report(project, '001');
  assert.equal(r.bugsFound.confirmed, 0);
  assert.ok(r.warnings.some((w) => w.includes('Quyết định cũ về 001-api-03')));
});

test('D2: quyết định ghi tay với hash khác không có hiệu lực', () => {
  standard();
  json(join(runDir, 'decisions.json'), { '001-api-02': { status: 'confirmed', reason: '', at: 'x' } });
  assert.equal(report(project, '001').bugsFound.confirmed, 0);
});

test('A2: test đã fail ở lần đầu mà đổi thân thì thành rejected, không thành pass', () => {
  standard();
  writeFileSync(specPath(), original().replace(spec(2), spec(2, '/khac')).replace(spec(4), spec(4, '/sua')));
  iteration(['pass', 'pass', 'element', 'pass']);
  const r = report(project, '001');
  assert.equal(r.totals.rejected, 1);
  assert.equal(r.totals.passed, 2);
  assert.deepEqual(r.rates.retention, { count: 3, of: 4, value: 0.75 });
  assert.equal(r.changedBodies, 2);
  assert.deepEqual(r.transitions.map((t) => [t.test, t.from, t.bodyChanged]), [['001-api-04', 'script_error', true]]);
  assert.ok(r.transitions[0]!.changes.some((c) => c.includes('/sua')));
  assert.match(markdown(), /Test chuyển từ không pass sang pass[\s\S]*001-api-04 \| script_error \| có/);
});

test('A2: test flaky ở lần đầu thì được sửa', () => {
  iteration(BASE, { rounds: [['pass', 'fail', 'element', 'script'], ['pass', 'pass', 'element', 'script']] });
  writeFileSync(specPath(), original().replace(spec(2), spec(2, '/cho')));
  iteration(['pass', 'pass', 'element', 'script']);
  assert.equal(report(project, '001').totals.rejected, undefined);
});

test('B1: đóng băng lại không xóa được lịch sử: mọi lần đều được nêu ở đầu báo cáo', () => {
  standard();
  const first = runId;
  writeFileSync(specPath(), source([spec(1)]));
  newFreeze(new Date(Date.now() + 5000));
  iteration(['pass']);
  const r = report(project, '001');
  assert.deepEqual(r.freezes.map((f) => [f.runId, f.declaredTests]), [[first, 4], [runId, 1]]);
  assert.ok(markdown().indexOf('đã đóng băng 2 lần') < markdown().indexOf('## 1.'));
});

test('B2: "trước sửa" là lần chạy đầy đủ đầu tiên trên đúng bản đóng băng; không có thì từ chối', () => {
  writeFileSync(specPath(), original().replace(spec(4), spec(4, '/sua')));
  iteration(['pass', 'fail', 'element', 'pass']);
  assert.throws(() => report(project, '001'), /Trước sửa/);
  writeFileSync(specPath(), original());
  iteration(['pass', 'fail', 'element', 'env']); // chạy dở, không được làm "trước sửa"
  assert.throws(() => report(project, '001'), /chưa hoàn tất/);
  iteration(BASE);
  const r = report(project, '001');
  assert.equal(r.beforeRepair.totals.script_error, 1);
  assert.equal(r.beforeRepair.totals.env_error, undefined);
});

test('B3, D4: chạy lại không sửa cho tới khi xanh chỉ làm test thành flaky; nghi lỗi flaky tách riêng', () => {
  standard();
  iteration(['pass', 'pass', 'element', 'script']);
  const r = report(project, '001', { confirm: ['001-api-02'] });
  assert.equal(r.totals.assertion_failure, 1, 'loại kết quả vẫn là của lượt đầu');
  assert.deepEqual(r.rates.flaky, { count: 1, of: 4, value: 0.25 });
  assert.equal(r.rates.stablePass.count, 1);
  assert.equal(r.beforeRepair.rates.flaky.count, 1);
  assert.equal(r.bugsFound.confirmed, 0);
  assert.deepEqual(r.flakySuspects, { confirmed: 1, candidate: 0, rejected: 0 });
  assert.equal(r.acceptance[1]!.state, 'nghi lỗi (flaky)');
  assert.equal(r.iterations, 2);
});

test('B3: sửa chú thích không xóa được lịch sử chạy của test', () => {
  standard();
  writeFileSync(specPath(), `${original()}\n// thêm một dòng`);
  iteration(['pass', 'pass', 'element', 'script']);
  const r = report(project, '001');
  assert.equal(r.totals.passed, 1);
  assert.equal(r.rates.flaky.count, 1);
});

test('D4: pass ở lượt đầu rồi fail cũng là nghi lỗi flaky', () => {
  iteration(BASE, { rounds: [BASE, ['fail', 'fail', 'element', 'script']] });
  const r = report(project, '001');
  assert.equal(r.flakySuspects.candidate, 1);
  assert.equal(r.rates.stablePass.count, 0);
});

test('D3: số trong run.json và result.json không được tin; dữ liệu thô bị sửa thì từ chối', () => {
  standard();
  const iter = join(runDir, 'iter-0');
  const history = read(join(runDir, 'run.json'));
  json(join(runDir, 'run.json'), { ...history, beforeRepair: { totals: { declared: 99, passed: 99 } }, latest: { status: 'complete', tests: [] } });
  json(join(iter, 'result.json'), { totals: { passed: 99 } });
  const r = report(project, '001');
  assert.deepEqual([r.totals.declared, r.totals.passed, r.beforeRepair.totals.passed], [4, 1, 1]);
  const raw = join(iter, reportName(1, 0));
  const text = readFileSync(raw, 'utf8');
  writeFileSync(raw, text.replaceAll('"failed"', '"passed"'));
  assert.throws(() => report(project, '001'), /đã bị sửa hoặc xóa/);
  writeFileSync(raw, text);
  const sealed = read(join(runDir, 'run.json'));
  json(join(runDir, 'run.json'), { iterations: [] });
  assert.throws(() => report(project, '001'), /run\.json đã bị sửa/);
  json(join(runDir, 'run.json'), sealed);
  rmSync(iter, { recursive: true, force: true });
  assert.throws(() => report(project, '001'), /đã bị sửa hoặc xóa/);
});

test('D5: plan.json, pbi.md hay config đổi sau khi đóng băng được cảnh báo ở đầu báo cáo', () => {
  standard();
  json(join(dir, 'plan.json'), { cases: [{ tcId: '001-api-01', ac: ['AC2'] }] });
  writeFileSync(join(dir, 'pbi.md'), '- AC1 a\n');
  json(join(project, 'qc', 'qc.config.json'),
    { allowedHosts: ['localhost'], maxRepair: 0, target: { command: ['node', 'a.js'], port: 3999, health: '/health' } });
  report(project, '001');
  const head = markdown().slice(0, markdown().indexOf('## 1.'));
  for (const name of ['plan.json đã đổi', 'pbi.md đã đổi', 'qc.config.json đã đổi']) assert.ok(head.includes(name), name);
});

test('D5: maxRepair quá trần 2 bị từ chối', () => {
  json(join(project, 'qc', 'qc.config.json'),
    { allowedHosts: ['localhost'], maxRepair: 50, target: { command: ['node', 'a.js'], port: 3999, health: '/health' } });
  assert.throws(() => newFreeze(), /maxRepair/);
});

test('B4: khai báo không đếm được làm freeze ghi countReliable=false và báo cáo nêu', () => {
  writeFileSync(specPath(), `${original()}\nconst t = test; t('001-api-05 x', async () => {});`);
  newFreeze(new Date(Date.now() + 5000));
  assert.equal(read(join(runDir, 'freeze.json')).countReliable, false);
  // File bị guard loại nên không có lượt chạy nào.
  iteration([], { rounds: [[], []] });
  const r = report(project, '001');
  assert.equal(r.countReliable, false);
  assert.match(markdown(), /không đếm tĩnh được/);
  assert.equal(r.rates.retention.count, 0, 'test bị loại không được tính là giữ lại');
});

test('A3: test pass nhưng có dòng expect không chạy được liệt kê', () => {
  const iter = iteration(BASE);
  const raw = join(iter, reportName(1, 0));
  const report1 = read(raw);
  report1.tests[0].results[0].lines = [];
  json(raw, report1);
  const second = read(join(iter, reportName(2, 0)));
  second.tests[0].results[0].lines = [];
  json(join(iter, reportName(2, 0)), second);
  json(join(runDir, 'run.json'), { iterations: [{ iteration: 0, seal: sealIteration(iter) }] });
  assert.deepEqual(report(project, '001').unexecutedAssertions, [{ test: '001-api-01', file: 'a.spec.ts', lines: [4] }]);
});

test('E1: checkout lại bằng CRLF vẫn lập được cùng số liệu', () => {
  standard();
  const expected = report(project, '001').rates;
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) walk(path);
      else writeFileSync(path, readFileSync(path, 'utf8').replaceAll('\r\n', '\n').replaceAll('\n', '\r\n'));
    }
  };
  writeFileSync(join(runDir, 'defects.json'), JSON.stringify(read(join(runDir, 'defects.json')), null, 1));
  walk(dir);
  walk(join(project, 'qc'));
  const again = report(project, '001');
  assert.deepEqual(again.rates, expected);
  assert.ok(!again.warnings.some((w) => w.includes('đã đổi')), again.warnings.join('\n'));
});

test('từ chối khi test đổi sau lần chạy hoặc lần chạy dở dang', () => {
  standard();
  const text = readFileSync(specPath(), 'utf8');
  writeFileSync(specPath(), `${text}\n`);
  assert.throws(() => report(project, '001'), /khác bản đã chạy/);
  writeFileSync(specPath(), text);
  iteration(['pass', 'fail', 'element', 'env']);
  assert.throws(() => report(project, '001'), /chưa hoàn tất/);
});

test('lần đóng băng của engine cũ bị từ chối rõ ràng', () => {
  standard();
  const freezePath = join(runDir, 'freeze.json');
  const { configHash, ...old } = read(freezePath);
  json(freezePath, old);
  json(join(runDir, 'run.json'), { iterations: [{ iteration: 0 }] });
  assert.throws(() => report(project, '001'), /engine cũ/);
});
