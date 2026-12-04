// Project có đăng nhập, reset cần token, seed nhiều bước và một biến thể: chạy trọn qua qc.mjs với Playwright thật.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseConfig } from '../src/common.ts';
import { analyzeSource } from '../src/guard.ts';
import { runtime } from '../src/runtime.ts';
import { verdictOf } from '../src/score.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const engine = join(root, 'qc.mjs');
mkdirSync(join(root, '.tmp'), { recursive: true });
const project = mkdtempSync(join(root, '.tmp', 'qc project '));
const pbi = join(project, 'qc', 'pbi', '001');
const testsDir = join(pbi, 'tests');
after(() => rmSync(project, { recursive: true, force: true }));

// BUG=1: tên đọc lại bị sai, trang chủ thiếu nút, /same chỉ đúng ở bản này.
const APP = `
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const bug = process.env.BUG === '1';
const dir = process.env.DATA_DIR;
const dirty = existsSync(dir + '/marker');
writeFileSync(dir + '/marker', '1');
let users = [], things = [], next = 100;
createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => { raw += c; });
  req.on('end', () => {
    const body = raw ? JSON.parse(raw) : {};
    const send = (code, data) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
    const html = (text) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(text); };
    const who = /^Bearer tok-(\\w+)$/.exec(req.headers.authorization ?? '')?.[1] ?? /sid=(\\w+)/.exec(req.headers.cookie ?? '')?.[1];
    const user = users.find((u) => u.username === who);
    if (req.url === '/info') return send(200, { version: bug ? 'v1' : 'v2', dirty, dir });
    if (req.url === '/admin/wipe') {
      if (req.headers.authorization !== process.env.TOKEN) return send(403, {});
      users = []; things = []; return send(200, {});
    }
    if (req.url === '/register') {
      if (users.some((u) => u.username === body.username)) return send(400, { error: 'trùng' });
      users.push(body); return send(200, { id: ++next });
    }
    if (req.url === '/login' && req.method === 'POST') {
      const found = users.find((u) => u.username === body.username && u.password === body.password);
      if (!found) return send(403, {});
      res.setHeader('set-cookie', 'sid=' + found.username + '; Path=/');
      return send(200, { token: 'tok-' + found.username });
    }
    if (req.url === '/login') return html('<label>Tên <input id="u"></label><label>Mật khẩu <input id="p" type="password"></label><button id="b">Vào</button>'
      + '<script>b.onclick = async () => { const r = await fetch("/login", { method: "POST", body: JSON.stringify({ username: u.value, password: p.value }) }); if (r.ok) location = "/"; };</script>');
    if (req.url === '/locale') return html('<h1></h1><script>document.querySelector("h1").textContent = navigator.language + " " + Intl.DateTimeFormat().resolvedOptions().timeZone</script>');
    if (req.url === '/') return html(user ? '<h1>Chào ' + user.username + '</h1>' + (bug ? '' : '<button>Xuất</button>') : '<h1>Khách</h1>');
    if (!user) return send(401, {});
    if (req.url === '/things') {
      const id = ++next;
      things.push({ id, title: body.title, parent: body.parent, owner: user.username });
      return send(201, { id, views: [{ kind: 'grid', id: 1 }, { kind: 'list', id: id + 1000 }] });
    }
    const one = /^\\/things\\/(\\d+)$/.exec(req.url);
    const thing = one && things.find((t) => t.id === Number(one[1]));
    if (thing) return send(200, { ...thing, title: bug ? thing.title + '?' : thing.title });
    if (req.url === '/same') return send(200, { value: bug ? 1 : 2 });
    send(404, {});
  });
}).listen(Number(process.env.PORT), '127.0.0.1');
`;

const TOKEN = 'wipe-token-123456';
const auth = (token: string) => ({ Authorization: `Bearer {{${token}}}` });

const freePort = () => new Promise<number>((done) => {
  const s = createServer().listen(0, () => {
    const { port } = s.address() as { port: number };
    s.close(() => done(port));
  });
});

let port = 0;
const config = () => ({
  allowedHosts: ['127.0.0.1'],
  target: {
    command: ['node', join(project, 'app.mjs')], cwd: '{dataDir}',
    env: { PORT: '{port}', DATA_DIR: '{dataDir}', BUG: '1', TOKEN },
    host: '127.0.0.1', port, health: '/info', healthExpect: { version: 'v1' },
  },
  reset: { method: 'DELETE', path: '/admin/wipe', headers: { Authorization: TOKEN } },
  seed: [
    { method: 'POST', path: '/register', body: { username: 'an', password: 'mat-khau-1' } },
    { method: 'POST', path: '/register', body: { username: 'binh', password: 'mat-khau-2' } },
    { method: 'POST', path: '/login', body: { username: 'an', password: 'mat-khau-1' }, save: { anToken: 'token' } },
    { method: 'POST', path: '/things', headers: auth('anToken'), body: { title: 'Gốc' }, save: { root: 'id', rootList: 'views[kind=list].id' } },
    { method: 'POST', path: '/things', headers: auth('anToken'), body: { title: 'Con', parent: '{{root}}' }, save: { child: 'id' } },
  ],
  auth: {
    users: { an: { username: 'an', password: 'mat-khau-1' }, binh: { username: 'binh', password: 'mat-khau-2' } },
    login: { method: 'POST', path: '/login', body: { username: '{{username}}', password: '{{password}}' }, token: 'token' },
    ui: {
      path: '/login',
      steps: [
        { action: 'fill', by: 'label', name: 'Tên', value: '{{username}}' },
        { action: 'fill', by: 'label', name: 'Mật khẩu', value: '{{password}}' },
        { action: 'click', by: 'role', role: 'button', name: 'Vào' },
      ],
      done: { url: '/' },
    },
  },
  browser: { locale: 'en-US', timezoneId: 'Asia/Tokyo' },
  guard: { adminPaths: ['/internal/'] },
  variants: { moi: { target: { env: { BUG: '0' }, healthExpect: { version: 'v2' } } } },
});
const writeConfig = (value: unknown = config()) => writeFileSync(join(project, 'qc', 'qc.config.json'), JSON.stringify(value));

const file = (body: string[]) => [
  "import { test, expect } from '@playwright/test';",
  "import { seedApp, apiAs, loginUi } from '../_qc/helpers';",
  ...body,
].join('\n');
const api = (id: string, lines: string) => `test('${id} ca', async ({ request }) => {
  const data = await seedApp();
  const an = await apiAs('an');
  ${lines}
});`;
const API = [
  // Dữ liệu seed đúng kiểu (parent là số), người dùng thứ hai đăng nhập được, request thường không kèm đăng nhập.
  api('001-api-01', `const binh = await apiAs('binh');
  // spec: AC1
  expect((await (await an.get('/things/' + data.child)).json()).parent).toBe(data.root);
  // spec: AC1
  expect((await binh.get('/things/' + data.root)).status()).toBe(200);
  // spec: AC1
  expect((await request.get('/things/' + data.root)).status()).toBe(401);
  // spec: AC1
  expect((await (await request.get('/info')).json()).dirty).toBe(false);
  // spec: AC1
  expect(data.rootList).toBe(data.root + 1000);`),
  api('001-api-02', "// spec: AC2\n  expect((await (await an.get('/things/' + data.root)).json()).title).toBe('Gốc');"),
  api('001-api-03', "// spec: AC3\n  expect((await an.get('/things/1')).status()).toBe(200);"),
  api('001-api-05', "// spec: AC5\n  expect((await (await an.get('/same')).json()).value).toBe(1);"),
];
const broken = (call: string) => api('001-api-06', `${call}\n  // spec: AC6\n  expect((await an.get('/same')).status()).toBe(200);`);
const UI = `test('001-ui-04 nút xuất sau khi đăng nhập', async ({ page }) => {
  await seedApp();
  await loginUi(page, 'an');
  // spec: AC4
  await expect(page.getByRole('button', { name: 'Xuất' })).toBeVisible();
});
test('001-ui-07 locale và múi giờ cố định', async ({ page }) => {
  await page.goto('/locale');
  // spec: AC7
  await expect(page.getByRole('heading')).toHaveText('en-US Asia/Tokyo');
});`;

const qc = (...args: string[]) => {
  const r = spawnSync(process.execPath, [engine, ...args, '--project', project], { encoding: 'utf8' });
  assert.ok(r.stdout, r.stderr);
  return { status: r.status, out: JSON.parse(r.stdout) };
};

/** Nội dung mọi file trong thư mục, để chứng minh lệnh chấm không sửa lần chạy gốc. */
const fingerprint = (dir: string): string => readdirSync(dir).sort().map((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? `${name}/{${fingerprint(path)}}` : `${name}:${readFileSync(path, 'base64')}`;
}).join(',');

before(async () => {
  port = await freePort();
  mkdirSync(join(testsDir, 'api'), { recursive: true });
  mkdirSync(join(testsDir, 'ui'), { recursive: true });
  writeFileSync(join(project, 'app.mjs'), APP);
  writeConfig();
});

test('chọn giá trị và chỗ thế của seed giữ đúng kiểu', () => {
  assert.equal(runtime.select({ views: [{ kind: 'list', id: 7 }] }, 'views[kind=list].id'), 7);
  assert.equal(runtime.select([{ id: 3 }], '[0].id'), 3);
  assert.equal(runtime.select({ a: null }, 'a.b'), undefined);
  assert.deepEqual(runtime.fill({ p: '{{id}}', t: 'x-{{id}}' }, { id: 5 }), { p: 5, t: 'x-5' });
  assert.throws(() => runtime.fill('{{khong}}', {}));
});

test('config: seed dùng giá trị chưa lưu, auth hay browser sai đều bị từ chối', () => {
  const bad = (change: (c: any) => void) => {
    const value: any = config();
    change(value);
    assert.throws(() => parseConfig(value));
  };
  assert.ok(parseConfig(config()));
  bad((c) => { c.seed[0].path = '/x/{{root}}'; });
  bad((c) => { c.auth.ui.steps[0].by = 'css'; });
  bad((c) => { c.browser = { viewport: 'x' }; });
  bad((c) => { c.target.host = 'evil.test'; });
  bad((c) => { c.reset.headers = { Authorization: 1 }; });
});

test('guard chặn test gọi thẳng reset, đường dẫn quản trị khai báo thêm và token reset', () => {
  const { guard, allowedHosts } = parseConfig(config());
  const rules = (line: string) => analyzeSource('api/a.spec.ts', file([`test('001-api-09 x', async ({ request }) => {
  const res = await ${line};
  // spec: AC1
  expect(res.status()).toBe(200);
});`]), { pbi: '001', allowedHosts, ...guard }).violations.filter((v) => v.severity === 'error').map((v) => v.rule);
  assert.deepEqual(rules("request.delete('/admin/wipe')"), ['G6']);
  assert.deepEqual(rules("request.put('/internal/users')"), ['G6']);
  assert.deepEqual(rules(`request.get('/x', { headers: { Authorization: '${TOKEN}' } })`), ['G6']);
  assert.deepEqual(rules("request.get('/things')"), []);
});

test('doctor: khởi động, reset, seed, đăng nhập; biến thể chỉ kiểm đến seed; sai bản thì báo', () => {
  const base = qc('doctor');
  assert.equal(base.status, 0, JSON.stringify(base.out));
  assert.deepEqual(base.out.data.checks.map((c: any) => c.name).slice(3),
    ['app', 'reset', 'seed', 'login an', 'login binh', 'reset sau seed']);
  const other = qc('doctor', '--variant', 'moi');
  assert.equal(other.status, 0, JSON.stringify(other.out));
  assert.deepEqual(other.out.data.checks.map((c: any) => c.name).slice(3), ['app', 'reset', 'seed', 'reset sau seed']);
  const wrong: any = config();
  wrong.target.healthExpect = { version: 'v9' };
  writeConfig(wrong);
  const mismatch = qc('doctor');
  assert.equal(mismatch.status, 3);
  assert.match(JSON.stringify(mismatch.out), /không đúng bản mong đợi/);
  writeConfig();
});

test('snapshot đăng nhập giao diện và dùng giá trị seed trong đường dẫn', () => {
  const { status, out } = qc('snapshot', '--pbi', '001', '--as', 'an', '--path', './', '--path', 'things/{{root}}');
  assert.equal(status, 0, JSON.stringify(out));
  const text = readFileSync(join(project, out.data.file), 'utf8');
  assert.match(text, /Chào an/);
  assert.match(text, /Gốc/);
  assert.equal(qc('snapshot', '--pbi', '001', '--as', 'khong-co').status, 2);
});

let runId = '';
test('run: helper seed và đăng nhập chạy được, số liệu tách API và giao diện', () => {
  writeFileSync(join(testsDir, 'api', 'a.spec.ts'), file(API));
  writeFileSync(join(testsDir, 'api', 'b.spec.ts'), file([broken('const x: any = undefined; x.id;')]));
  writeFileSync(join(testsDir, 'ui', 'a.spec.ts'), file([UI]));
  runId = qc('freeze', '--pbi', '001').out.data.runId;
  const { out } = qc('run', '--pbi', '001');
  const full = JSON.parse(readFileSync(join(project, out.data.resultFile), 'utf8'));
  assert.deepEqual(Object.fromEntries(full.tests.map((t: any) => [t.tcId, t.class])), {
    '001-api-01': 'passed', '001-api-02': 'assertion_failure', '001-api-03': 'assertion_failure',
    '001-api-05': 'passed', '001-api-06': 'script_error', '001-ui-04': 'element_mismatch', '001-ui-07': 'passed',
  }, JSON.stringify(full.tests, null, 2));
  assert.equal(full.tests.some((t: any) => t.flaky), false);
  assert.deepEqual(full.layers.api.rates.executable, { count: 4, of: 5, value: 0.8 });
  assert.deepEqual(full.layers.ui.rates.executable, { count: 1, of: 2, value: 0.5 });
  assert.deepEqual(full.rates.executable.count, 5);

  writeFileSync(join(testsDir, 'api', 'b.spec.ts'), file([broken('')]));
  assert.equal(qc('run', '--pbi', '001').out.data.layers.api.rates.executable.count, 5);
  const reported = qc('report', '--pbi', '001');
  assert.equal(reported.status, 0, JSON.stringify(reported.out));
  assert.equal(reported.out.data.layers.api.totals.declared, 5);
  assert.equal(reported.out.data.beforeRepair.layers.api.rates.executable.count, 4);
  assert.equal(reported.out.data.bugsByLayer.api.unanalysedFailures, 2);
  assert.equal(reported.out.data.bugsByLayer.ui.unanalysedFailures, 1);
  assert.match(readFileSync(join(pbi, 'report.md'), 'utf8'), /Giao diện: sau sửa/);
});

test('verdictOf: chỉ fail ổn định rồi pass ổn định mới là ứng viên', () => {
  const side = (...runs: string[]) => ({ class: runs[0] as any, runs: runs as any, flaky: new Set(runs).size > 1 });
  assert.equal(verdictOf(side('element_mismatch', 'element_mismatch'), side('passed', 'passed')), 'candidate');
  assert.equal(verdictOf(side('assertion_failure', 'passed'), side('passed', 'passed')), 'flaky');
  assert.equal(verdictOf(side('assertion_failure', 'assertion_failure'), side('passed', 'assertion_failure')), 'flaky');
  assert.equal(verdictOf(side('assertion_failure', 'assertion_failure'), side('locator_error', 'locator_error')), 'notRunnable');
  assert.equal(verdictOf(side('assertion_failure', 'assertion_failure'), side('element_mismatch', 'element_mismatch')), 'failBoth');
  assert.equal(verdictOf(side('passed', 'passed'), side('assertion_failure', 'assertion_failure')), 'passBaseFailVariant');
  assert.equal(verdictOf(side('assertion_failure'), side('passed', 'passed')), 'notRunnable');
});

test('score: phân loại trên biến thể, không đụng lần chạy gốc, biến thể khai báo ở file ngoài', () => {
  const runDir = join(pbi, 'runs', runId);
  const before = fingerprint(runDir);
  assert.equal(qc('score', '--pbi', '001', '--variant', 'moi', '--repeat', '1').status, 2);
  assert.equal(qc('score', '--pbi', '001', '--variant', 'khong-co').status, 2);

  const { status, out } = qc('score', '--pbi', '001', '--variant', 'moi');
  assert.equal(status, 1, JSON.stringify(out));
  const full = JSON.parse(readFileSync(join(project, out.data.reportFile.replace('.md', '.json')), 'utf8'));
  const verdicts = (suite: string) => Object.fromEntries(full.suites[suite].tests.map((t: any) => [t.tcId, t.verdict]));
  const expected = {
    '001-api-01': 'passBoth', '001-api-02': 'candidate', '001-api-03': 'failBoth', '001-api-05': 'passBaseFailVariant',
    '001-api-06': 'notRunnable', '001-ui-04': 'candidate', '001-ui-07': 'passBoth',
  };
  assert.deepEqual(verdicts('original'), expected, JSON.stringify(full.suites.original.tests, null, 2));
  assert.deepEqual(verdicts('final'), { ...expected, '001-api-06': 'passBoth' });
  assert.deepEqual(out.data.suites.original.counts.candidate, { count: 2, assertion_failure: 1, element_mismatch: 1 });
  assert.equal(out.data.suites.original.layers.api.candidate.count, 1);
  assert.equal(out.data.suites.original.layers.ui.candidate.element_mismatch, 1);
  assert.equal(out.data.suites.final.counts.passBoth, 3);
  assert.equal(fingerprint(runDir), before, 'lệnh chấm không được sửa lần chạy gốc');

  // Biến thể nằm ngoài config của project (như workspace đo), và lần chấm sau được cảnh báo.
  const outside = join(project, 'outside.json');
  writeFileSync(outside, JSON.stringify({ variants: config().variants }));
  const { variants, ...plain } = config();
  writeConfig(plain);
  const again = qc('score', '--pbi', '001', '--variant', 'moi', '--variant-config', outside);
  assert.equal(again.status, 1, JSON.stringify(again.out));
  assert.match(again.out.warnings.join(' '), /1 lần trước đó/);

  const changed: any = config();
  changed.seed.pop();
  writeConfig(changed);
  assert.equal(qc('score', '--pbi', '001', '--variant', 'moi').status, 4, 'đổi seed thì không chấm');

  const dead: any = config();
  dead.variants.moi.target.healthExpect = { version: 'v9' };
  writeConfig(dead);
  assert.equal(qc('score', '--pbi', '001', '--variant', 'moi').status, 3);
  writeConfig();
});

test('score từ chối khi dữ liệu thô của lần chạy gốc bị sửa', () => {
  const report = join(pbi, 'runs', runId, 'iter-0');
  const name = readdirSync(report).find((n) => n.startsWith('report-'))!;
  const kept = join(project, name);
  cpSync(join(report, name), kept);
  writeFileSync(join(report, name), readFileSync(kept, 'utf8').replace('"failed"', '"passed"'));
  assert.equal(qc('score', '--pbi', '001', '--variant', 'moi').status, 4);
  cpSync(kept, join(report, name));
  assert.ok(existsSync(kept));
});
