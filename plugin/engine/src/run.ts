import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assertNoForeignModules, checkSuite, configPathOf, coreConfigHash, EnvError, fileHash, guardOptions, InputError,
  LimitError, loadConfig, pbiDir, readSuite, suiteHash, type Config, type Suite,
} from './common.ts';
import {
  evaluate, frozenOptions, iterationDir, iterationNumbers, readHistory, readJson, reportName, results, runnableFiles,
  sealIteration, summarize, verifySeals, type Frozen, type Meta,
} from './evaluate.ts';
import { findPlaywright, readReport, runFile, writeHarness } from './playwright.ts';
import { resetApp, startApp } from './server.ts';

const writeJson = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');

export function copySuite(from: string, to: string, suite: Suite): void {
  mkdirSync(to, { recursive: true });
  for (const file of [...suite.files.map((f) => f.file), ...suite.stray]) cpSync(join(from, file), join(to, file));
}

function planStatus(dir: string): string {
  const path = join(dir, 'plan.md');
  if (!existsSync(path)) return 'không có plan.md';
  return /^status:\s*(\S+)/m.exec(readFileSync(path, 'utf8'))?.[1] ?? 'không rõ';
}

/**
 * Chạy các file test "repeat" lượt, mỗi lượt trên một app khởi động mới, ghi dữ liệu thô vào iterDir.
 * Lỗi môi trường được ghi vào meta.json; trả về lỗi khác (nếu có) để người gọi ném lại sau khi đã ghi.
 */
export async function runSuite(args: {
  config: Config; project: string; testsDir: string; suite: Suite; files: string[];
  harness: { cli: string; configPath: string } | null; iterDir: string; repeat: number;
}): Promise<Error | null> {
  const { config, project, testsDir, suite, files, harness, iterDir, repeat } = args;
  const meta: Meta = { schema: 'qc.iter/1', repeat, attempts: 0, environmentErrors: [] };
  let failure: Error | null = null;
  try {
    for (let n = 1; harness && n <= repeat && !meta.environmentErrors.length; n++) {
      const app = await startApp(config, project, join(iterDir, `app-${n}.log`));
      let environment = false;
      try {
        await resetApp(config);
        meta.attempts = n;
        for (const file of files) {
          const reportPath = join(iterDir, reportName(n, suite.files.findIndex((f) => f.file === file)));
          await runFile({
            ...harness, project, reportPath,
            filePath: join(testsDir, file), outputDir: join(iterDir, 'output', `${n}-${files.indexOf(file)}`),
          });
          environment ||= readReport(reportPath).outcomes.some((o) => o.class === 'env_error');
          if (!app.alive()) {
            meta.environmentErrors.push(`App đã thoát khi đang chạy ${file}`);
            break;
          }
        }
      } finally {
        await app.stop();
      }
      if (environment) break; // không chạy thêm khi môi trường hỏng
    }
  } catch (error) {
    failure = error as Error;
    meta.environmentErrors.push(failure.message);
  }
  writeJson(join(iterDir, 'meta.json'), meta);
  return failure;
}

/** Đóng băng bộ test gốc: bản này là mẫu số của mọi tỉ lệ. */
export function freeze(project: string, pbi: string, now = new Date()) {
  const config = loadConfig(project);
  const dir = pbiDir(project, pbi);
  const testsDir = join(dir, 'tests');
  if (!existsSync(testsDir)) throw new InputError(`Không có thư mục test: ${testsDir}`);
  assertNoForeignModules(project, pbi);
  const suite = readSuite(testsDir);
  const checked = checkSuite(suite, guardOptions(config, pbi));
  const tests = checked.results.flatMap((r) =>
    r.tests.map((t) => ({ key: t.tcId ?? t.title, file: t.file, title: t.title, tcId: t.tcId })));
  if (tests.length === 0) throw new InputError('Không có test nào để đóng băng');
  const uncountable = checked.results.flatMap((r) => r.uncountable);

  const stamp = now.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  let runId = stamp;
  for (let i = 2; existsSync(join(dir, 'runs', runId)); i++) runId = `${stamp}-${i}`;
  const runDir = join(dir, 'runs', runId);
  copySuite(testsDir, join(runDir, 'original'), suite);
  const status = planStatus(dir);
  const data: Frozen & { tests: typeof tests; uncountable: typeof uncountable } = {
    runId, pbi, createdAt: now.toISOString(), planStatus: status, hash: suiteHash(suite),
    declaredTests: tests.length, tests, rejectedFiles: checked.rejected,
    configHash: fileHash(configPathOf(project))!, coreConfigHash: coreConfigHash(project), guard: config.guard,
    planHash: fileHash(join(dir, 'plan.json')), pbiHash: fileHash(join(dir, 'pbi.md')),
    allowedHosts: config.allowedHosts, maxRepair: config.maxRepair,
    cleanStateGuaranteed: config.target.mode === 'managed',
    countReliable: uncountable.length === 0, uncountable,
  };
  writeJson(join(runDir, 'freeze.json'), data);
  const warnings = status === 'approved' ? [] : [`Plan chưa được duyệt (${status})`];
  if (uncountable.length) warnings.push('Có khai báo test không đếm tĩnh được: mẫu số không đáng tin (xem data.uncountable)');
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

export async function run(project: string, pbi: string, runId: string | undefined, repeat: number) {
  if (!Number.isInteger(repeat) || repeat < 2 || repeat > 10) throw new InputError('--repeat phải từ 2 đến 10');
  const config = loadConfig(project);
  const dir = pbiDir(project, pbi);
  const id = runId ?? latestRun(dir);
  if (!/^[\w-]+$/.test(id)) throw new InputError(`runId không hợp lệ: ${id}`);
  const runDir = join(dir, 'runs', id);
  if (!existsSync(join(runDir, 'freeze.json'))) throw new InputError(`Không có lần đóng băng ${id}`);
  assertNoForeignModules(project, pbi);
  verifySeals(runDir);
  const before = evaluate(runDir);
  const { frozen, original } = before.ctx;
  if (fileHash(configPathOf(project)) !== frozen.configHash) {
    throw new LimitError('qc.config.json đã đổi sau khi đóng băng. Khôi phục config, hoặc freeze lại.');
  }

  const testsDir = join(dir, 'tests');
  const suite = readSuite(testsDir);
  const hash = suiteHash(suite);
  if (!before.baseline && hash !== frozen.hash) {
    throw new LimitError('Chưa có lần chạy đầy đủ nào trên đúng bản đóng băng. Khôi phục test từ original/ rồi chạy, hoặc freeze lại.');
  }
  const versions = new Set([frozen.hash, ...before.iterations.map((i) => i.testsHash), hash]);
  const repairsUsed = versions.size - 1;
  if (repairsUsed > frozen.maxRepair) {
    throw new LimitError(`Đã quá số vòng sửa cho phép (${frozen.maxRepair}). Không chạy tiếp lần đóng băng này.`);
  }

  const { rejected } = checkSuite(suite, frozenOptions(frozen), original);
  const files = runnableFiles(suite, rejected);
  const harness = files.length ? { cli: findPlaywright(project), configPath: writeHarness(testsDir, config) } : null;

  const history = readHistory(runDir);
  const iteration = (iterationNumbers(runDir).at(-1) ?? -1) + 1;
  const iterDir = iterationDir(runDir, iteration);
  mkdirSync(iterDir, { recursive: true });
  copySuite(testsDir, join(iterDir, 'tests'), suite);

  const failure = await runSuite({ config, project, testsDir, suite, files, harness, iterDir, repeat });

  const ev = evaluate(runDir);
  const it = ev.iterations.find((i) => i.n === iteration)!;
  const tests = results(ev, it, 'body');
  const summary = summarize(tests);
  const result = {
    runId: id, pbi, status: it.status, iteration, repairsUsed, maxRepair: frozen.maxRepair, repeat: it.attempts,
    testsHash: hash, cleanStateGuaranteed: frozen.cleanStateGuaranteed, countReliable: frozen.countReliable,
    ...summary, tests, loadErrors: it.loadErrors, violations: it.violations,
    addedTestsNotCounted: it.added, environmentErrors: it.environmentErrors,
  };
  writeJson(join(iterDir, 'result.json'), result);
  history.push({
    iteration, testsHash: hash, status: it.status, seal: sealIteration(iterDir),
    totals: summary.totals, rates: summary.rates, layers: summary.layers,
  });
  writeJson(join(runDir, 'run.json'), {
    runId: id, pbi, frozenHash: frozen.hash,
    beforeRepair: ev.baseline ? summarize(results(ev, ev.baseline, 'suite')) : null,
    iterations: history, latest: result,
  });
  if (failure && !(failure instanceof EnvError)) throw failure;
  if (it.status !== 'complete') throw Object.assign(new EnvError(it.environmentErrors.join('; ')), { data: result });
  return result;
}
