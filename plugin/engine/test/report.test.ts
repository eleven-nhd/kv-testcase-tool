import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { COMMENT_MARK, report } from '../src/report.ts';
import { freeze, summarize, type TestResult } from '../src/run.ts';

let project = '';
let dir = '';
let runDir = '';
let runId = '';

const json = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value));
const result = (n: number, cls: TestResult['class']): TestResult => ({
  tcId: `001-api-0${n}`, title: `001-api-0${n} ca`, file: 'a.spec.ts', class: cls, flaky: false, runs: [cls, cls], message: 'a | b',
});
const spec = (n: number) => `test('001-api-0${n} ca', async ({ request }) => {
  // spec: AC${n}
  expect((await request.get('/x')).status()).toBe(200);
});`;

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), 'qc report '));
  dir = join(project, 'qc', 'pbi', '001');
  mkdirSync(join(dir, 'tests'), { recursive: true });
  json(join(project, 'qc', 'qc.config.json'),
    { allowedHosts: ['localhost'], target: { command: ['node', 'a.js'], port: 3999, health: '/health' } });
  writeFileSync(join(dir, 'tests', 'a.spec.ts'),
    ["import { test, expect } from '@playwright/test';", spec(1), spec(2), spec(3), spec(4)].join('\n'));
  writeFileSync(join(dir, 'pbi.md'), '- AC1 a\n- AC2 b\n- AC3 c\n- AC4 d\n- AC5 e\n');
  writeFileSync(join(dir, 'plan.md'), 'status: approved\n\n| 001-api-02 | api | AC2 |\n');
  json(join(dir, 'plan.json'), { cases: [
    { tcId: '001-api-01', ac: ['AC1'] },
    { tcId: '001-api-02', source: 'bookshelf.feature' },
    { tcId: '001-api-03', source: 'AC3; openapi', assumption: true },
    { tcId: '001-api-04', ac: ['AC4'] },
    { tcId: '001-api-09', ac: ['AC4'] },
  ] });
  runId = freeze(project, '001').data.runId;
  runDir = join(dir, 'runs', runId);
  const hash = JSON.parse(readFileSync(join(runDir, 'freeze.json'), 'utf8')).hash;
  const tests = [result(1, 'passed'), result(2, 'assertion_failure'), result(3, 'assertion_failure'), result(4, 'script_error')];
  const summary = summarize(tests, 4);
  const latest = { status: 'complete', testsHash: hash, repeat: 2, repairsUsed: 0, cleanStateGuaranteed: true, tests, environmentErrors: [], ...summary };
  json(join(runDir, 'run.json'), { beforeRepair: summary, iterations: [summary], latest });
  json(join(runDir, 'defects.json'), { defects: [
    { id: 'D1', tcIds: ['001-api-02'], ac: 'AC2', expected: '200', actual: '500', status: 'confirmed' },
    { id: 'D2', tcIds: ['001-api-03', '001-api-01'], ac: 'AC3' },
  ] });
});
afterEach(() => rmSync(project, { recursive: true, force: true }));

test('số liệu và trạng thái theo AC; status do Claude ghi bị bỏ qua', () => {
  const r = report(project, '001');
  assert.deepEqual(r.rates.executable, { count: 3, of: 4, value: 0.75 });
  assert.deepEqual(r.bugsFound, { confirmed: 0, candidate: 2, rejected: 0, unanalysedFailures: 0 });
  assert.deepEqual(r.acceptance.map((a) => [a.ac, a.state]),
    [['AC1', 'xanh'], ['AC2', 'nghi lỗi'], ['AC3', 'nghi lỗi'], ['AC4', 'chưa kiểm đủ'], ['AC5', 'chưa có test']]);
  assert.deepEqual(r.casesNotGenerated, ['001-api-09']);
  assert.ok(r.warnings.some((w) => w.includes('D2')), 'test pass không được nằm trong nghi lỗi');
  const markdown = readFileSync(join(dir, 'report.md'), 'utf8');
  assert.ok(markdown.includes(COMMENT_MARK));
  assert.ok(markdown.includes('3/4 (75.0%)'));
  assert.ok(markdown.includes('a \\| b'));
});

test('xác nhận và bác của người dùng được lưu qua các lần lập báo cáo', () => {
  report(project, '001', { confirm: ['001-api-02'], reject: ['001-api-03:test hiểu sai đặc tả'] });
  const again = report(project, '001');
  assert.deepEqual(again.bugsFound, { confirmed: 1, candidate: 0, rejected: 1, unanalysedFailures: 0 });
  assert.equal(again.acceptance[1]!.state, 'lỗi đã xác nhận');
  assert.equal(again.acceptance[2]!.state, 'chưa kiểm đủ');
});

test('không xác nhận được test không fail; bác phải có lý do', () => {
  assert.throws(() => report(project, '001', { confirm: ['001-api-01'] }), /không phải test assertion fail/);
  assert.throws(() => report(project, '001', { reject: ['001-api-02'] }), /lý do/);
});

test('assertion fail chưa phân tích được nêu ra', () => {
  rmSync(join(runDir, 'defects.json'));
  assert.equal(report(project, '001').bugsFound.unanalysedFailures, 2);
});

test('từ chối khi test đổi sau lần chạy hoặc lần chạy dở dang', () => {
  const path = join(dir, 'tests', 'a.spec.ts');
  const text = readFileSync(path, 'utf8');
  writeFileSync(path, `${text}\n`);
  assert.throws(() => report(project, '001'), /khác bản đã chạy/);
  writeFileSync(path, text);
  const run = JSON.parse(readFileSync(join(runDir, 'run.json'), 'utf8'));
  run.latest.status = 'incomplete';
  run.latest.environmentErrors = ['app chết'];
  json(join(runDir, 'run.json'), run);
  assert.throws(() => report(project, '001'), /chưa hoàn tất/);
});
