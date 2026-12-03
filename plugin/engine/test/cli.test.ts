// Chạy chính file qc.mjs đã đóng gói, trên đường dẫn có khoảng trắng.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const engine = fileURLToPath(new URL('../qc.mjs', import.meta.url));
const project = mkdtempSync(join(tmpdir(), 'qc engine '));
const tests = join(project, 'qc', 'pbi', '001', 'tests', 'api');
mkdirSync(tests, { recursive: true });
writeFileSync(join(project, 'qc', 'qc.config.json'), JSON.stringify({ allowedHosts: ['localhost'], target: { command: ['node', 'app.js'], port: 3999, health: '/health' } }));
after(() => rmSync(project, { recursive: true, force: true }));

const run = (...args: string[]) => {
  const r = spawnSync(process.execPath, [engine, ...args, '--project', project], { encoding: 'utf8' });
  assert.ok(r.stdout, r.stderr);
  return { status: r.status, out: JSON.parse(r.stdout) };
};

const good = [
  "import { test, expect } from '@playwright/test';",
  "test('001-api-01 them sach', async ({ request }) => {",
  "  const res = await request.post('/books');",
  '  // spec: AC1',
  '  expect(res.status()).toBe(201);',
  '});',
].join('\r\n');

test('guard: bộ sạch thoát 0', () => {
  writeFileSync(join(tests, 'books.spec.ts'), good);
  const { status, out } = run('guard', '--pbi', '001');
  assert.equal(status, 0, JSON.stringify(out));
  assert.equal(out.data.declaredTests, 1);
});

test('guard: file bị loại thoát 1 và vẫn nằm trong mẫu số', () => {
  writeFileSync(join(tests, 'bad.spec.ts'),
    good.replace("test('001-api-01", "test.skip('001-api-02"));
  const { status, out } = run('guard', '--pbi', '001');
  assert.equal(status, 1);
  assert.equal(out.data.declaredTests, 2);
  assert.deepEqual(out.data.rejectedFiles, ['api/bad.spec.ts']);
  assert.equal(out.data.testsInRejectedFiles, 1);
});

test('sai đầu vào thoát 2', () => {
  assert.equal(run('guard', '--pbi', '../x').status, 2);
  assert.equal(run('guard', '--pbi', '999').status, 2);
  assert.equal(run('guard', '--pbi', '001', '--nope').status, 2);
  assert.equal(run('unknown').status, 2);
});
