import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXECUTABLE, type TestClass } from './classify.ts';
import {
  checkSuite, EnvError, InputError, LimitError, loadConfig, pbiDir, readSuite, suiteHash, type Suite,
} from './common.ts';
import { analyzeSuite } from './guard.ts';
import { findPlaywright, runFile, writeHarness } from './playwright.ts';
import { resetApp, startApp } from './server.ts';

interface Declared { key: string; file: string; title: string; tcId: string | null }

const writeJson = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

function copySuite(from: string, to: string, suite: Suite): void {
  mkdirSync(to, { recursive: true });
  for (const file of [...suite.files.map((f) => f.file), ...suite.stray]) cpSync(join(from, file), join(to, file));
}

function planStatus(dir: string): string {
  const path = join(dir, 'plan.md');
  if (!existsSync(path)) return 'không có plan.md';
  return /^status:\s*(\S+)/m.exec(readFileSync(path, 'utf8'))?.[1] ?? 'không rõ';
}

/** Đóng băng bộ test gốc: bản này là mẫu số của mọi tỉ lệ. */
export function freeze(project: string, pbi: string, now = new Date()) {
  const config = loadConfig(project);
  const dir = pbiDir(project, pbi);
  const testsDir = join(dir, 'tests');
  if (!existsSync(testsDir)) throw new InputError(`Không có thư mục test: ${testsDir}`);
  const suite = readSuite(testsDir);
  const checked = checkSuite(suite, { pbi, allowedHosts: config.allowedHosts });
  const tests: Declared[] = checked.results.flatMap((r) =>
    r.tests.map((t) => ({ key: t.tcId ?? t.title, file: t.file, title: t.title, tcId: t.tcId })));
  if (tests.length === 0) throw new InputError('Không có test nào để đóng băng');

  const stamp = now.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  let runId = stamp;
  for (let i = 2; existsSync(join(dir, 'runs', runId)); i++) runId = `${stamp}-${i}`;
  const runDir = join(dir, 'runs', runId);
  copySuite(testsDir, join(runDir, 'original'), suite);
  const status = planStatus(dir);
  const data = {
    runId, pbi, createdAt: now.toISOString(), planStatus: status, hash: suiteHash(suite),
    declaredTests: tests.length, tests, rejectedFiles: checked.rejected,
  };
  writeJson(join(runDir, 'freeze.json'), data);
  const warnings = status === 'approved' ? [] : [`Plan chưa được duyệt (${status})`];
  return { data, warnings };
}

export function latestRun(dir: string): string {
  const runs = join(dir, 'runs');
  const found = existsSync(runs)
    ? readdirSync(runs).filter((n) => existsSync(join(runs, n, 'freeze.json'))) : [];
  if (!found.length) throw new InputError('Chưa có lần đóng băng nào. Chạy freeze trước.');
  return found.map((n) => ({ n, at: readJson(join(runs, n, 'freeze.json')).createdAt as string }))
    .sort((a, b) => a.at.localeCompare(b.at)).at(-1)!.n;
}

interface Attempt { class: TestClass; message: string }

export interface TestResult {
  tcId: string | null;
  title: string;
  file: string;
  class: TestClass;
  flaky: boolean;
  runs: TestClass[];
  message: string;
}

export function summarize(tests: TestResult[], retained: number) {
  const n = tests.length;
  const totals: Record<string, number> = { declared: n };
  for (const t of tests) totals[t.class] = (totals[t.class] ?? 0) + 1;
  const rate = (count: number) => ({ count, of: n, value: n ? count / n : 0 });
  return {
    totals: totals as Record<string, number> & { declared: number },
    rates: {
      executable: rate(tests.filter((t) => EXECUTABLE.has(t.class)).length), // lần chạy sạch đầu
      pass: rate(tests.filter((t) => t.class === 'passed').length),
      stablePass: rate(tests.filter((t) => t.runs.length > 0 && t.runs.every((c) => c === 'passed')).length),
      flaky: rate(tests.filter((t) => t.flaky).length),
      retention: rate(retained),
    },
  };
}

export async function run(project: string, pbi: string, runId: string | undefined, repeat: number) {
  const config = loadConfig(project);
  const dir = pbiDir(project, pbi);
  const id = runId ?? latestRun(dir);
  if (!/^[\w-]+$/.test(id)) throw new InputError(`runId không hợp lệ: ${id}`);
  const runDir = join(dir, 'runs', id);
  if (!existsSync(join(runDir, 'freeze.json'))) throw new InputError(`Không có lần đóng băng ${id}`);
  const frozen = readJson(join(runDir, 'freeze.json'));
  const original = readSuite(join(runDir, 'original'));
  if (suiteHash(original) !== frozen.hash) throw new LimitError('Bản đóng băng đã bị sửa. Số liệu không còn dùng được.');

  const testsDir = join(dir, 'tests');
  const suite = readSuite(testsDir);
  const hash = suiteHash(suite);
  const history: any[] = existsSync(join(runDir, 'run.json')) ? readJson(join(runDir, 'run.json')).iterations : [];
  const versions = new Set([frozen.hash, ...history.map((h) => h.testsHash), hash]);
  const repairsUsed = versions.size - 1;
  if (repairsUsed > config.maxRepair) {
    throw new LimitError(`Đã quá số vòng sửa cho phép (${config.maxRepair}). Không chạy tiếp lần đóng băng này.`);
  }

  const opts = { pbi, allowedHosts: config.allowedHosts };
  const checked = checkSuite(suite, opts, original);
  // Mẫu số lấy từ bản gốc, phân tích lại để không tin vào danh sách đã ghi.
  const declared: Declared[] = analyzeSuite(original.files, opts).flatMap((r) =>
    r.tests.map((t) => ({ key: t.tcId ?? t.title, file: t.file, title: t.title, tcId: t.tcId })));
  const current = checked.results.flatMap((r) => r.tests);
  const byKey = new Map(current.map((t) => [t.tcId ?? t.title, t]));
  // File lạ có thể đổi cách nạp mọi file khác, nên không chạy gì khi còn file lạ.
  const files = suite.stray.length ? [] : suite.files.map((f) => f.file).filter((f) => !checked.rejected.includes(f));

  const iteration = history.length;
  const iterDir = join(runDir, `iter-${iteration}`);
  mkdirSync(iterDir, { recursive: true });
  copySuite(testsDir, join(iterDir, 'tests'), suite);

  const attempts: Map<string, Attempt>[] = [];
  const loadErrors: { file: string; message: string }[] = [];
  const environment: string[] = [];
  if (files.length) {
    const cli = findPlaywright(project);
    const configPath = writeHarness(testsDir, config);
    for (let n = 1; n <= repeat && !environment.length; n++) {
      const seen = new Map<string, Attempt>();
      attempts.push(seen);
      const app = await startApp(config, project, join(iterDir, `app-${n}.log`));
      try {
        await resetApp(config);
        for (const [index, file] of files.entries()) {
          const result = await runFile({
            cli, configPath, project,
            filePath: join(testsDir, file),
            reportPath: join(iterDir, `report-${n}-${index}.json`),
            outputDir: join(iterDir, 'output', `${n}-${index}`),
          });
          if (result.loadError && n === 1) loadErrors.push({ file, message: result.loadError });
          for (const o of result.outcomes) seen.set(`${file}\n${o.title}`, o);
          if (!app.alive()) {
            environment.push(`App đã thoát khi đang chạy ${file}`);
            break;
          }
        }
      } finally {
        await app.stop();
      }
      if ([...seen.values()].some((a) => a.class === 'env_error')) environment.push(`Lỗi môi trường ở lần chạy ${n}`);
    }
  }

  const tests: TestResult[] = declared.map((d) => {
    const now = byKey.get(d.key);
    const base = { tcId: d.tcId, title: d.title, file: now?.file ?? d.file, flaky: false, runs: [] as TestClass[] };
    if (!now) return { ...base, class: 'missing' as const, message: 'Test có trong bản gốc nhưng không còn' };
    if (!files.includes(now.file)) {
      const why = checked.violations.filter((v) => v.severity === 'error' && v.file === now.file)
        .map((v) => `${v.rule} dòng ${v.line}: ${v.message}`).join('\n');
      return { ...base, class: 'rejected' as const, message: why || 'Bị chặn vì bộ test có file lạ' };
    }
    const loadError = loadErrors.find((e) => e.file === now.file);
    const results = attempts.map((a) => a.get(`${now.file}\n${now.title}`)
      ?? { class: (loadError ? 'load_error' : 'skipped') as TestClass, message: loadError?.message ?? '' });
    const runs = results.map((r) => r.class);
    return {
      ...base, runs, class: runs[0]!, flaky: new Set(runs).size > 1,
      message: results.find((r) => r.message)?.message ?? '',
    };
  });

  const declaredKeys = new Set(declared.map((d) => d.key));
  const added = current.filter((t) => !declaredKeys.has(t.tcId ?? t.title)).map((t) => t.title);
  const { totals, rates } = summarize(tests, declared.filter((d) => byKey.has(d.key)).length);
  const status = environment.length ? 'incomplete' : 'complete';
  const result = {
    runId: id, pbi, status, iteration, repairsUsed, maxRepair: config.maxRepair, repeat: attempts.length,
    testsHash: hash, cleanStateGuaranteed: config.target.mode === 'managed',
    totals, rates, tests, loadErrors, violations: checked.violations,
    addedTestsNotCounted: added, environmentErrors: environment,
  };
  writeJson(join(iterDir, 'result.json'), result);
  history.push({ iteration, testsHash: hash, status, totals, rates });
  writeJson(join(runDir, 'run.json'), {
    runId: id, pbi, frozenHash: frozen.hash, beforeRepair: history[0], iterations: history, latest: result,
  });
  if (environment.length) throw Object.assign(new EnvError(environment.join('; ')), { data: result });
  return result;
}
