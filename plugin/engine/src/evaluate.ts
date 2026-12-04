// Một nguồn số liệu duy nhất: tính lại mọi kết quả từ bản đóng băng và dữ liệu thô trong iter-*.
// result.json và phần số trong run.json chỉ để đọc, engine không dựa vào chúng.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXECUTABLE, SUSPECT, type TestClass } from './classify.ts';
import { checkSuite, InputError, LimitError, readSuite, sha256, suiteHash, textHash, type Config, type Suite } from './common.ts';
import { analyzeSuite, type GuardOptions, type TestInfo, type Uncountable, type Violation } from './guard.ts';
import { readReport, type FileRun, type Outcome } from './playwright.ts';

export interface Frozen {
  runId: string;
  pbi: string;
  createdAt: string;
  planStatus: string;
  hash: string;
  declaredTests: number;
  rejectedFiles: string[];
  configHash: string;
  coreConfigHash?: string;
  guard?: Config['guard'];
  planHash: string | null;
  pbiHash: string | null;
  allowedHosts: string[];
  maxRepair: number;
  cleanStateGuaranteed: boolean;
  countReliable: boolean;
}

export const frozenOptions = (f: Frozen): GuardOptions => ({ pbi: f.pbi, allowedHosts: f.allowedHosts, ...f.guard });

export interface Context {
  runDir: string;
  frozen: Frozen;
  original: Suite;
  declared: TestInfo[];
  uncountable: Uncountable[];
}

export interface Meta {
  schema: 'qc.iter/1';
  repeat: number;
  attempts: number; // số lượt đã khởi động được app
  environmentErrors: string[];
}

type Attempt = Pick<Outcome, 'class' | 'message' | 'retried' | 'lines'>;

interface Entry {
  file: string;
  fingerprint: string | null;
  excluded: { class: TestClass; message: string } | null; // test không được tính lượt chạy nào
  attempts: Attempt[];
}

export interface Iteration {
  n: number;
  testsHash: string;
  status: 'complete' | 'incomplete';
  repeat: number;
  attempts: number;
  environmentErrors: string[];
  loadErrors: { file: string; message: string }[];
  violations: Violation[];
  added: string[];
  current: Map<string, TestInfo>;
  entries: Map<string, Entry>;
}

export interface Evaluation {
  ctx: Context;
  iterations: Iteration[];
  baseline: Iteration | null; // lần chạy đầy đủ đầu tiên trên đúng bản đóng băng
  frozenKeys: Set<string>; // test không còn được đổi thân
}

export interface TestResult {
  tcId: string | null;
  title: string;
  file: string;
  class: TestClass;
  flaky: boolean;
  runs: TestClass[];
  message: string;
  changed: boolean; // thân (gồm hook, hàm dùng chung) khác bản gốc
  bodyHash: string;
  unexecuted: number[]; // dòng expect không chạy dù test pass
}

export const keyOf = (t: { tcId: string | null; title: string }) => t.tcId ?? t.title;
export const reportName = (attempt: number, fileIndex: number) => `report-${attempt}-${fileIndex}.json`;
export const iterationDir = (runDir: string, n: number) => join(runDir, `iter-${n}`);
// File lạ có thể đổi cách nạp mọi file khác, nên không chạy gì khi còn file lạ.
export const runnableFiles = (suite: Suite, rejected: string[]) =>
  suite.stray.length ? [] : suite.files.map((f) => f.file).filter((f) => !rejected.includes(f));

export const readJson = (path: string) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new InputError(`Không đọc được ${path}: ${(error as Error).message}`);
  }
};

export function loadFrozen(runDir: string): Context {
  const path = join(runDir, 'freeze.json');
  if (!existsSync(path)) throw new InputError(`Không có lần đóng băng tại ${runDir}`);
  const frozen: Frozen = readJson(path);
  if (!frozen.configHash || !Array.isArray(frozen.allowedHosts)) {
    throw new LimitError(`Lần đóng băng ${frozen.runId} do engine cũ tạo, không đủ dữ liệu để tính lại. Hãy freeze lại.`);
  }
  const original = readSuite(join(runDir, 'original'));
  if (suiteHash(original) !== frozen.hash) throw new LimitError('Bản đóng băng đã bị sửa. Số liệu không còn dùng được.');
  const results = analyzeSuite(original.files, frozenOptions(frozen));
  return {
    runDir, frozen, original,
    declared: results.flatMap((r) => r.tests),
    uncountable: results.flatMap((r) => r.uncountable),
  };
}

export function iterationNumbers(runDir: string): number[] {
  return readdirSync(runDir).flatMap((name) => /^iter-(\d+)$/.exec(name)?.[1] ?? []).map(Number).sort((a, b) => a - b);
}

/** Băm dữ liệu thô của một lần chạy, để phát hiện sửa tay. Không chống được người cố tình băm lại. */
export function sealIteration(dir: string): string {
  const raw = readdirSync(dir).filter((n) => n === 'meta.json' || /^report-\d+-\d+\.json$/.test(n)).sort();
  return sha256(JSON.stringify([
    suiteHash(readSuite(join(dir, 'tests'))),
    raw.map((n) => [n, textHash(readFileSync(join(dir, n), 'utf8'))]),
  ]));
}

export function readHistory(runDir: string): any[] {
  const path = join(runDir, 'run.json');
  return existsSync(path) ? readJson(path).iterations ?? [] : [];
}

export function verifySeals(runDir: string): string[] {
  loadFrozen(runDir); // lần đóng băng cũ hay đã bị sửa phải được báo đúng lý do trước
  const history = readHistory(runDir);
  for (const h of history) {
    const dir = iterationDir(runDir, h.iteration);
    if (!existsSync(join(dir, 'tests')) || sealIteration(dir) !== h.seal) {
      throw new LimitError(`Dữ liệu thô của iter-${h.iteration} đã bị sửa hoặc xóa. Số liệu không còn dùng được.`);
    }
  }
  const warnings: string[] = [];
  const numbers = iterationNumbers(runDir);
  for (const n of numbers) {
    if (history.some((h) => h.iteration === n)) continue;
    // meta.json ghi ngay trước run.json: có nó mà thiếu mục trong run.json nghĩa là run.json đã bị sửa.
    if (existsSync(join(iterationDir(runDir, n), 'meta.json'))) {
      throw new LimitError(`iter-${n} không có trong run.json: run.json đã bị sửa. Số liệu không còn dùng được.`);
    }
    warnings.push(`iter-${n} là lần chạy bị ngắt giữa chừng`);
  }
  if (numbers.some((n, i) => n !== i)) warnings.push('Số thứ tự iter-* không liên tục: có lần chạy đã bị xóa');
  return warnings;
}

/** Đọc một lần chạy từ thư mục chứa tests/, meta.json và báo cáo thô. */
export function readIteration(ctx: Context, dir: string, n: number): Iteration {
  const suite = readSuite(join(dir, 'tests'));
  const meta: Meta | null = existsSync(join(dir, 'meta.json')) ? readJson(join(dir, 'meta.json')) : null;
  const checked = checkSuite(suite, frozenOptions(ctx.frozen), ctx.original);
  const files = runnableFiles(suite, checked.rejected);
  const environment = [...(meta ? meta.environmentErrors : ['Lần chạy bị ngắt giữa chừng'])];
  const attempts = meta?.attempts ?? 0;
  const loadErrors: { file: string; message: string }[] = [];

  const rounds: Map<string, Outcome | { loadError: string }>[] = [];
  for (let a = 1; a <= attempts; a++) {
    const seen = new Map<string, Outcome | { loadError: string }>();
    rounds.push(seen);
    for (const file of files) {
      const path = join(dir, reportName(a, suite.files.findIndex((f) => f.file === file)));
      if (!existsSync(path)) {
        if (!environment.length) environment.push(`Thiếu báo cáo thô của ${file} ở lượt ${a}`);
        continue;
      }
      let result: FileRun;
      try {
        result = readReport(path);
      } catch (error) {
        throw new InputError(`Không đọc được ${path}: ${(error as Error).message}`);
      }
      if (result.loadError) {
        seen.set(file, { loadError: result.loadError });
        if (!loadErrors.some((e) => e.file === file)) loadErrors.push({ file, message: result.loadError });
      }
      for (const o of result.outcomes) seen.set(`${file}\n${o.title}`, o);
    }
    if ([...seen.values()].some((o) => 'class' in o && o.class === 'env_error')) environment.push(`Lỗi môi trường ở lượt ${a}`);
  }
  if (meta && files.length && !environment.length && (meta.repeat < 2 || attempts < meta.repeat)) {
    environment.push(`Chỉ chạy được ${attempts}/${meta.repeat} lượt (cần ít nhất 2)`);
  }

  const current = new Map(checked.results.flatMap((r) => r.tests).map((t) => [keyOf(t), t]));
  const entries = new Map<string, Entry>(ctx.declared.map((d) => {
    const now = current.get(keyOf(d));
    const entry: Entry = { file: now?.file ?? d.file, fingerprint: now?.fingerprint ?? null, excluded: null, attempts: [] };
    if (!now) entry.excluded = { class: 'missing', message: 'Test có trong bản gốc nhưng không còn' };
    else if (!files.includes(now.file)) {
      const why = checked.violations.filter((v) => v.severity === 'error' && v.scope !== 'test' && v.file === now.file)
        .map((v) => `${v.rule} dòng ${v.line}: ${v.message}`).join('\n');
      entry.excluded = { class: 'rejected', message: why || 'Bị chặn vì bộ test có file lạ' };
    } else {
      entry.attempts = rounds.map((seen) => {
        const found = seen.get(`${now.file}\n${now.title}`);
        if (found && 'class' in found) return found;
        const broken = seen.get(now.file);
        const message = broken && 'loadError' in broken ? broken.loadError : '';
        return { class: message ? 'load_error' : 'skipped', message, retried: false, lines: [] };
      });
      if (!entry.attempts.length) entry.excluded = { class: 'skipped', message: 'Chưa chạy' };
      else if (entry.attempts.every((a) => a.class === 'load_error')) {
        entry.excluded = { class: 'load_error', message: entry.attempts[0]!.message };
      }
    }
    return [keyOf(d), entry];
  }));

  const declared = new Set(ctx.declared.map(keyOf));
  return {
    n, testsHash: suiteHash(suite), status: environment.length ? 'incomplete' : 'complete',
    repeat: meta?.repeat ?? 0, attempts, environmentErrors: environment, loadErrors,
    violations: checked.violations,
    added: [...current.values()].filter((t) => !declared.has(keyOf(t))).map((t) => t.title),
    current, entries,
  };
}

/** Các lượt chạy của một test trong mọi lần chạy đầy đủ mà thân test không đổi. */
function peers(iterations: Iteration[], key: string, fingerprint: string | null): Attempt[] {
  return iterations.flatMap((it) => {
    const e = it.entries.get(key)!;
    return it.status === 'complete' && !e.excluded && e.fingerprint === fingerprint ? e.attempts : [];
  });
}

export const isFlaky = (attempts: Attempt[]) => new Set(attempts.map((a) => a.class)).size > 1 || attempts.some((a) => a.retried);

export function evaluate(runDir: string): Evaluation {
  const ctx = loadFrozen(runDir);
  const iterations = iterationNumbers(runDir).map((n) => readIteration(ctx, iterationDir(runDir, n), n));
  const baseline = iterations.find((i) => i.status === 'complete' && i.testsHash === ctx.frozen.hash) ?? null;

  const frozenKeys = new Set<string>();
  if (baseline) {
    for (const d of ctx.declared) {
      const first = baseline.entries.get(keyOf(d))!;
      if (first.excluded || !EXECUTABLE.has(first.attempts[0]!.class)) continue;
      if (!isFlaky(peers(iterations, keyOf(d), d.fingerprint))) frozenKeys.add(keyOf(d));
    }
  }
  for (const it of iterations) {
    for (const d of ctx.declared) {
      const e = it.entries.get(keyOf(d))!;
      if (!frozenKeys.has(keyOf(d)) || e.fingerprint === null || e.fingerprint === d.fingerprint) continue;
      if (e.excluded?.class === 'rejected') continue;
      const message = 'G8: test đã pass hoặc assertion fail ở lần chạy đầy đủ đầu tiên, nhưng thân, hook hoặc hàm dùng chung đã đổi';
      e.excluded = { class: 'rejected', message };
      const now = it.current.get(keyOf(d))!;
      it.violations.push({ rule: 'G8', severity: 'error', scope: 'test', file: now.file, line: now.line, test: now.title, message });
    }
  }
  return { ctx, iterations, baseline, frozenKeys };
}

/**
 * Kết quả từng test tại một lần chạy. Loại kết quả lấy từ lượt đầu tiên; flaky và pass ổn định tính trên
 * mọi lượt của các lần chạy đầy đủ có cùng bộ test ("suite") hoặc cùng thân test ("body").
 */
export function results(ev: Evaluation, target: Iteration, group: 'suite' | 'body'): TestResult[] {
  return ev.ctx.declared.map((d) => {
    const key = keyOf(d);
    const e = target.entries.get(key)!;
    const base = {
      tcId: d.tcId, title: d.title, file: e.file,
      changed: e.fingerprint !== null && e.fingerprint !== d.fingerprint,
      bodyHash: sha256(e.fingerprint ?? ''), unexecuted: [] as number[],
    };
    if (e.excluded) return { ...base, class: e.excluded.class, flaky: false, runs: [], message: e.excluded.message };
    const pool = target.status !== 'complete' ? e.attempts : peers(
      ev.iterations.filter((it) => group === 'body' || it.testsHash === target.testsHash), key, e.fingerprint);
    const runs = pool.map((a) => a.class);
    if (runs.every((c) => c === 'passed')) {
      const executed = new Set(e.attempts.flatMap((a) => a.lines));
      base.unexecuted = (target.current.get(key)?.assertions ?? [])
        .filter((a) => !executed.has(a.matcherLine)).map((a) => a.matcherLine);
    }
    return { ...base, runs, class: runs[0]!, flaky: isFlaky(pool), message: pool.find((a) => a.message)?.message ?? '' };
  });
}

/** Lớp của test lấy từ mã ca <pbi>-(api|ui)-N. */
export const layerOf = (t: { tcId: string | null }) => /-(api|ui)-\d+$/.exec(t.tcId ?? '')?.[1] ?? 'other';

function measure(tests: TestResult[]) {
  const n = tests.length;
  const totals: Record<string, number> = { declared: n };
  for (const t of tests) totals[t.class] = (totals[t.class] ?? 0) + 1;
  const rate = (keep: (t: TestResult) => boolean) => {
    const count = tests.filter(keep).length;
    return { count, of: n, value: n ? count / n : 0 };
  };
  return {
    totals: totals as Record<string, number> & { declared: number },
    rates: {
      executable: rate((t) => EXECUTABLE.has(t.class)), // lượt chạy sạch đầu
      executableWithElementMismatch: rate((t) => EXECUTABLE.has(t.class) || t.class === 'element_mismatch'),
      pass: rate((t) => t.class === 'passed'),
      stablePass: rate((t) => !t.flaky && t.runs.length > 0 && t.runs.every((c) => c === 'passed')),
      flaky: rate((t) => t.flaky),
      retention: rate((t) => t.class !== 'rejected' && t.class !== 'missing'),
    },
    changedBodies: tests.filter((t) => t.changed).length,
  };
}

/** Số gộp, kèm cùng các số đó tách theo lớp. */
export function summarize(tests: TestResult[]) {
  const layers = ['api', 'ui', ...(tests.some((t) => layerOf(t) === 'other') ? ['other'] : [])];
  return {
    ...measure(tests),
    layers: Object.fromEntries(layers.map((l) => [l, measure(tests.filter((t) => layerOf(t) === l))])),
  };
}

/** Test có thể là nghi lỗi: fail vì kỳ vọng hoặc phần tử, kể cả khi chỉ fail ở một số lượt. */
export const isSuspect = (t: TestResult) => SUSPECT.has(t.class) || (t.flaky && t.runs.some((c) => SUSPECT.has(c)));
