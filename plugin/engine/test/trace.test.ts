// Lệnh wiki và trace trên project nằm ngoài repo, chạy qua chính qc.mjs đã đóng gói.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { reportName, sealIteration } from '../src/evaluate.ts';
import { freeze } from '../src/run.ts';
import { readSpec } from '../src/trace.ts';

const engine = fileURLToPath(new URL('../qc.mjs', import.meta.url));
const made: string[] = [];
after(() => made.forEach((p) => rmSync(p, { recursive: true, force: true })));

const RULES = [
  '# Quy tắc', '',
  '- **BK-R01** [Tài liệu] Tên sách dài tối đa 10 ký tự.',
  '  [raw](raw/help.html) · https://docs.test/help · «Names are  limited to <b>10</b> characters.»',
  '- **BK-R02** [Tài liệu] Xóa sách trả 204.',
  '  [raw](raw/help.html) · https://docs.test/help · «Deleting returns 204.»',
  '- **BK-O01** [Quan sát: app] Nút màu đỏ.',
  '- **Q-01** Chưa rõ giới hạn tác giả.',
].join('\r\n');
const README = ['# Wiki', '[quy tắc](rules.md) [web](https://docs.test) [mục](#a)', '```',
  '- **BK-R01** [Tài liệu] <khuôn mẫu>', '  [raw](raw/<file>) · «câu trích»', '```'].join('\n');
const SPEC_JSON = {
  openapi: '3.1.0', servers: [{ url: '/api' }],
  paths: { '/books/{id}': { delete: { operationId: 'books-delete', summary: 'Delete a book' } } },
  components: { schemas: { Book: { description: 'A book' } } },
};

function makeProject(wiki = true): { project: string; dir: string } {
  const project = mkdtempSync(join(tmpdir(), 'qc trace '));
  made.push(project);
  const dir = join(project, 'qc', 'pbi', '001');
  mkdirSync(join(dir, 'tests'), { recursive: true });
  mkdirSync(join(project, 'wiki', 'raw'), { recursive: true });
  writeFileSync(join(project, 'wiki', 'raw', 'help.html'), 'x\nNames are limited\nto <b>10</b> characters. Deleting returns 204.\n');
  writeFileSync(join(project, 'wiki', 'rules.md'), RULES);
  writeFileSync(join(project, 'wiki', 'README.md'), README);
  writeFileSync(join(project, 'wiki', 'scen.md'), '- **KB-01** [api] Xóa. Then 204 [BK-R02].\n');
  writeFileSync(join(project, 'openapi.json'), JSON.stringify(SPEC_JSON));
  writeFileSync(join(project, 'qc', 'qc.config.json'), JSON.stringify({
    allowedHosts: ['localhost'], target: { command: ['node', 'a.js'], port: 3999, health: '/health' },
    inputs: { openapi: 'openapi.json', scenarios: ['wiki/scen.md'], ...(wiki ? { wiki: 'wiki/' } : {}) },
  }));
  writeFileSync(join(dir, 'pbi.md'), '# PBI\n\n- **AC1** Tên sách. [BK-R01]\n- **AC2** Xóa. [BK-R02]\n- **AC3** Khác.\n');
  return { project, dir };
}

const qc = (project: string, ...args: string[]) => {
  const r = spawnSync(process.execPath, [engine, ...args, '--project', project], { encoding: 'utf8' });
  assert.ok(r.stdout, r.stderr);
  return { status: r.status, out: JSON.parse(r.stdout) };
};

test('wiki sạch: khuôn mẫu trong khối ``` được bỏ qua, câu trích khớp sau khi gộp khoảng trắng', () => {
  const { project } = makeProject();
  mkdirSync(join(project, 'wiki', 'graphify-out'));
  writeFileSync(join(project, 'wiki', 'graphify-out', 'REPORT.md'), '[hỏng](khong-co.md)');
  const { status, out } = qc(project, 'wiki');
  assert.equal(status, 0, JSON.stringify(out));
  assert.deepEqual([out.data.documentedRules, out.data.quotes, out.data.quotesVerified], [2, 2, 2]);
});

test('wiki lỗi: trích sai, thiếu file nguồn, thiếu trích, mã trùng, link gãy', () => {
  const { project } = makeProject();
  writeFileSync(join(project, 'wiki', 'bad.md'), [
    '- **BK-R01** [Tài liệu] Trùng mã.', '  [raw](raw/help.html) · «Names are limited to 99 characters.»',
    '- **BK-R05** [Tài liệu] Thiếu file.', '  [raw](raw/none.html) · «x»',
    '- **BK-R06** [Tài liệu] Thiếu trích.', '  [raw](raw/help.html)',
    '- **BK-R07** [Tài liệu] Thiếu nguồn.', '', '[hỏng](khong-co.md)',
  ].join('\n'));
  const { status, out } = qc(project, 'wiki');
  assert.equal(status, 1);
  assert.deepEqual(out.data.counts, {
    duplicate_code: 1, quote_not_found: 1, missing_source: 1, no_quote: 2, no_source: 1, broken_link: 2,
  });
});

const PLAN = { cases: [{ tcId: '001-api-01', then: [
  { expect: 'a', source: 'BK-R01; AC1; books-delete' },
  { expect: 'b', source: 'BK-R99; AC1' },
  { expect: 'c', source: 'BK-O01; Q-01' },
  { expect: 'd', source: 'KB-01' },
  { expect: 'e', source: 'theo tài liệu' },
  { expect: 'f', source: '' },
  { expect: 'g', source: 'DELETE /api/books/{id} 204; schema Book' },
  { expect: 'h', source: 'books-delet 204' },
  { expect: 'i', source: 'AC9' },
  { expect: 'j', source: 'DELETE /authors/1' },
  { expect: 'k', source: 'BK-R02; BK-O01; UTF-8' },
] }] };

const SUITE = `import { test, expect } from '@playwright/test';
test('001-api-01 xoa', async ({ request }) => {
  // spec: BK-R02; AC2; books-delete
  expect((await request.delete('/api/books/1')).status()).toBe(204);
  expect(1 + (await request.delete('/api/books/2')).status()).toBe(205);
  const r = await request.delete('/api/books/3');
  await Promise.all([
    // spec: BK-O01
    expect(r).toBeOK(),
  ]);
  expect(r.status()).not.toBe(500); // spec: BK-R77
});
test('001-api-02 ten', async ({ request }) => {
  // spec: BK-R01
  expect((await request.delete('/api/books/4')).status()).toBe(204);
});
`;

test('trace: phân loại kỳ vọng của plan và từng assertion, xuất trace.md, chỉ báo cáo', () => {
  const { project, dir } = makeProject();
  writeFileSync(join(dir, 'plan.json'), JSON.stringify(PLAN));
  writeFileSync(join(dir, 'tests', 'a.spec.ts'), SUITE);
  const { status, out } = qc(project, 'trace', '--pbi', '001');
  assert.equal(status, 1, JSON.stringify(out));
  assert.deepEqual(out.data.plan.counts,
    { valid: 3, missing: 1, unknown_code: 4, not_allowed: 1, scenario_only: 1, no_code: 1 });
  assert.equal(out.data.plan.validWithDisallowedExtra, 1);
  assert.deepEqual(out.data.tests.counts,
    { valid: 2, missing: 1, unknown_code: 1, not_allowed: 1, scenario_only: 0, no_code: 0 });
  assert.deepEqual(out.data.coverage.notCitedByAssertions, { acs: ['AC3'], rules: [] });
  assert.equal(out.data.coverage.notCitedByExecutableTests, null);
  const md = readFileSync(join(dir, 'trace.md'), 'utf8');
  assert.match(md, /TRUY ĐƯỢC/);
  assert.match(md, /Tên sách dài tối đa 10 ký tự\. «Names are  ?limited to &lt;b&gt;10&lt;\/b&gt; characters\.»/);
  assert.match(md, / a\.spec\.ts:5 .*thiếu chú thích nguồn/);
});

test('trace: có lần chạy thì tách phần test chạy được dẫn tới', () => {
  const { project, dir } = makeProject();
  const spec = join(dir, 'tests', 'a.spec.ts');
  writeFileSync(spec, SUITE.replace(/  expect\(1 \+[\s\S]*BK-R77\n/, ''));
  const { runId } = freeze(project, '001').data;
  const runDir = join(dir, 'runs', runId);
  const iter = join(runDir, 'iter-0');
  mkdirSync(join(iter, 'tests'), { recursive: true });
  cpSync(spec, join(iter, 'tests', 'a.spec.ts'));
  for (const attempt of [1, 2]) {
    writeFileSync(join(iter, reportName(attempt, 0)), JSON.stringify({ schema: 'qc.raw/1', errors: [], tests: [
      ['001-api-01 xoa', 'passed', [], 4], ['001-api-02 ten', 'failed', ['TypeError: x is not a function'], 15],
    ].map(([title, state, errors, line]) => ({ title, results: [{
      status: state, errors, expects: 1, swallowed: state === 'passed' ? 0 : 1, hookFailed: false, lines: [line],
    }] })) }));
  }
  writeFileSync(join(iter, 'meta.json'), JSON.stringify({ schema: 'qc.iter/1', repeat: 2, attempts: 2, environmentErrors: [] }));
  writeFileSync(join(runDir, 'run.json'), JSON.stringify({ iterations: [{ iteration: 0, seal: sealIteration(iter) }] }));
  for (const extra of [[], ['--run', runId]]) {
    const { out } = qc(project, 'trace', '--pbi', '001', ...extra);
    assert.deepEqual(out.data.coverage.notCitedByAssertions, { acs: ['AC3'], rules: [] }, JSON.stringify(out));
    assert.deepEqual(out.data.coverage.notCitedByExecutableTests,
      { runId, executableTests: 1, acs: ['AC1', 'AC3'], rules: ['BK-R01'] });
  }
  assert.equal(qc(project, 'trace', '--pbi', '001', '--run', 'khong-co').status, 2);
});

test('không có inputs.wiki: không áp dụng, không ghi file; thiếu dữ liệu thoát 2', () => {
  const plain = makeProject(false);
  for (const args of [['wiki'], ['trace', '--pbi', '001']]) {
    const { status, out } = qc(plain.project, ...args);
    assert.equal(status, 0);
    assert.equal(out.data.applicable, false);
  }
  assert.throws(() => readFileSync(join(plain.dir, 'trace.md')));
  assert.equal(qc(makeProject().project, 'trace', '--pbi', '001').status, 2);
});

test('đọc đặc tả YAML: operationId, đường dẫn, schema, tiền tố', () => {
  const { project } = makeProject();
  writeFileSync(join(project, 'openapi.yaml'), [
    'openapi: 3.0.0', 'servers:', '  - url: http://localhost/v1', 'paths:', '  /books:', '    post:',
    '      operationId: createBook', '      summary: "Add a book"', '      responses:', "        '201':",
    '          description: ok', 'components:', '  schemas:', '    Book:', '      type: object',
  ].join('\r\n'));
  writeFileSync(join(project, 'qc', 'qc.config.json'), JSON.stringify({ inputs: { openapi: 'openapi.yaml' } }));
  const spec = readSpec(project);
  assert.deepEqual(spec.operations, [{ id: 'createBook', method: 'POST', path: '/books', text: 'Add a book' }]);
  assert.deepEqual([...spec.schemas.keys()], ['Book']);
  assert.deepEqual(spec.prefixes, ['/v1']);
});
