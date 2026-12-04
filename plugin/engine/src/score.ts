// Chạy bộ đã đóng băng (bản gốc và bản cuối sau sửa) trên một biến thể của app, rồi phân loại từng test.
// Chỉ đọc lần chạy gốc; mọi thứ của lần chấm ghi vào qc/pbi/<mã>/scores/.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXECUTABLE, SUSPECT, type TestClass } from './classify.ts';
import {
  assertNoForeignModules, checkSuite, configPathOf, coreConfigHash, EnvError, fileHash, InputError, LimitError,
  loadConfig, pbiDir, readSuite, suiteHash, type Suite,
} from './common.ts';
import {
  evaluate, frozenOptions, iterationDir, layerOf, readIteration, results, runnableFiles, sealIteration, verifySeals,
  type Iteration, type TestResult,
} from './evaluate.ts';
import { findPlaywright, writeHarness } from './playwright.ts';
import { copySuite, latestRun, runSuite } from './run.ts';
import { checkVariantName, loadVariant, programHash } from './variant.ts';

export type Verdict = 'candidate' | 'failBoth' | 'passBoth' | 'passBaseFailVariant' | 'flaky' | 'notRunnable';

type Side = Pick<TestResult, 'class' | 'flaky' | 'runs'>;

/** Fail là assertion_failure hoặc element_mismatch. "Ổn định" nghĩa là mọi lượt cùng một loại, không thử lại. */
export function verdictOf(base: Side, variant: Side): Verdict {
  if (base.flaky || variant.flaky) return 'flaky';
  const usable = (s: Side) => s.class === 'passed' || SUSPECT.has(s.class);
  if (!usable(base) || !usable(variant) || base.runs.length < 2 || variant.runs.length < 2) return 'notRunnable';
  if (base.class === 'passed') return variant.class === 'passed' ? 'passBoth' : 'passBaseFailVariant';
  return variant.class === 'passed' ? 'candidate' : 'failBoth';
}

interface Row {
  tcId: string | null;
  title: string;
  file: string;
  layer: string;
  verdict: Verdict;
  changed: boolean;
  base: Side;
  variant: Side;
  message: string; // dòng đầu của lỗi trên bản gốc
}

function tally(rows: Row[]) {
  const count = (v: Verdict) => rows.filter((r) => r.verdict === v).length;
  const failing = (v: Verdict) => {
    const kind = (k: TestClass) => rows.filter((r) => r.verdict === v && r.base.class === k).length;
    return { count: count(v), assertion_failure: kind('assertion_failure'), element_mismatch: kind('element_mismatch') };
  };
  return {
    declared: rows.length,
    candidate: failing('candidate'),
    failBoth: failing('failBoth'),
    passBoth: count('passBoth'),
    passBaseFailVariant: count('passBaseFailVariant'),
    flaky: count('flaky'),
    notRunnable: count('notRunnable'),
    // Chạy được trên biến thể, để thấy khi biến thể làm test hỏng hàng loạt.
    variantExecutable: rows.filter((r) => EXECUTABLE.has(r.variant.class)).length,
  };
}

const byLayer = (rows: Row[]) => Object.fromEntries(
  ['api', 'ui', ...(rows.some((r) => r.layer === 'other') ? ['other'] : [])]
    .map((layer) => [layer, tally(rows.filter((r) => r.layer === layer))]));

const cell = (value: unknown) => String(value ?? '').replace(/\r?\n/g, ' ').replaceAll('|', '\\|').trim();
const table = (head: string[], rows: unknown[][]) => rows.length
  ? [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n')
  : '_Không có._';

export interface ScoreOptions {
  variant: string;
  variantConfig?: string;
  runId?: string;
  repeat?: number;
  now?: Date;
}

export async function score(project: string, pbi: string, options: ScoreOptions) {
  const repeat = options.repeat ?? 2;
  if (!Number.isInteger(repeat) || repeat < 2 || repeat > 10) throw new InputError('--repeat phải từ 2 đến 10');
  const name = checkVariantName(options.variant);
  const config = loadConfig(project);
  const dir = pbiDir(project, pbi);
  const runId = options.runId ?? latestRun(dir);
  if (!/^[\w-]+$/.test(runId)) throw new InputError(`runId không hợp lệ: ${runId}`);
  const runDir = join(dir, 'runs', runId);
  if (!existsSync(join(runDir, 'run.json'))) throw new InputError(`Lần ${runId} chưa chạy. Dùng lệnh run trước.`);
  assertNoForeignModules(project, pbi);
  const warnings = verifySeals(runDir);
  const ev = evaluate(runDir);
  const { frozen, original } = ev.ctx;
  const latest = ev.iterations.at(-1);
  if (!ev.baseline || !latest) throw new LimitError('Không có lần chạy đầy đủ nào trên đúng bản đóng băng: chưa chấm được.');
  if (latest.status !== 'complete') {
    throw new LimitError(`Lần chạy cuối của ${runId} chưa hoàn tất: ${latest.environmentErrors.join('; ')}`);
  }
  const unchanged = frozen.coreConfigHash
    ? coreConfigHash(project) === frozen.coreConfigHash : fileHash(configPathOf(project)) === frozen.configHash;
  if (!unchanged) {
    throw new LimitError('qc.config.json đã đổi (ngoài "variants") sau khi đóng băng: reset, seed hay đăng nhập có thể khác bản đã đo.');
  }
  const variant = loadVariant(project, config, name, options.variantConfig);

  const finalSuite = readSuite(join(iterationDir(runDir, latest.n), 'tests'));
  const testsDir = join(dir, 'tests');
  if (!existsSync(testsDir) || suiteHash(readSuite(testsDir)) !== latest.testsHash) {
    warnings.push('Thư mục tests/ hiện tại khác bản chạy cuối; "bản cuối" lấy từ dữ liệu đã niêm của lần chạy cuối.');
  }
  if (!frozen.countReliable) warnings.push('Mẫu số của lần đóng băng không đáng tin (có khai báo test không đếm tĩnh được).');
  const programs = { base: programHash(config, project), variant: programHash(variant.config, project) };
  if (programs.base && programs.base === programs.variant) {
    warnings.push('Bản gốc và biến thể chạy cùng một file chương trình: hai bên chỉ khác ở tham số, nếu có.');
  }

  const scores = join(dir, 'scores');
  const prefix = `${runId}-${name}-`;
  const earlier = existsSync(scores) ? readdirSync(scores).filter((n) => n.startsWith(prefix)).sort() : [];
  if (earlier.length) {
    warnings.push(`Lần chạy ${runId} đã được chấm trên "${name}" ${earlier.length} lần trước đó (${earlier.join(', ')}). Phải đọc cùng nhau, không chọn lần đẹp nhất.`);
  }
  let sequence = earlier.length + 1;
  while (existsSync(join(scores, prefix + sequence))) sequence++;
  const scoreId = prefix + sequence;
  const outDir = join(scores, scoreId);
  mkdirSync(outDir, { recursive: true });

  const header = {
    pbi, runId, scoreId, variant: name, createdAt: (options.now ?? new Date()).toISOString(), repeat,
    frozenHash: frozen.hash, finalHash: latest.testsHash, baseRepeat: ev.baseline.attempts,
    variantSource: variant.source, variantDefinitionHash: variant.definitionHash, programHashes: programs,
  };
  const write = (data: unknown) => writeFileSync(join(outDir, 'score.json'), JSON.stringify(data, null, 2) + '\n');
  const seals: Record<string, string> = {};

  const onVariant = async (label: string, suite: Suite): Promise<Iteration> => {
    const suiteDir = join(outDir, label);
    const copy = join(suiteDir, 'tests');
    copySuite(label === 'original' ? join(runDir, 'original') : join(iterationDir(runDir, latest.n), 'tests'), copy, suite);
    const { rejected } = checkSuite(suite, frozenOptions(frozen), original);
    const files = runnableFiles(suite, rejected);
    const harness = files.length ? { cli: findPlaywright(project), configPath: writeHarness(copy, variant.config) } : null;
    const failure = await runSuite({ config: variant.config, project, testsDir: copy, suite, files, harness, iterDir: suiteDir, repeat });
    if (failure && !(failure instanceof EnvError)) throw failure;
    const iteration = readIteration(ev.ctx, suiteDir, 0);
    if (iteration.status !== 'complete') {
      write({ ...header, status: 'incomplete', environmentErrors: iteration.environmentErrors, warnings });
      throw new EnvError(`Chạy trên biến thể "${name}" chưa hoàn tất (${label}): ${iteration.environmentErrors.join('; ')}`);
    }
    seals[label] = sealIteration(suiteDir);
    return iteration;
  };

  const originalOnVariant = await onVariant('original', original);
  const finalOnVariant = latest.testsHash === frozen.hash ? originalOnVariant : await onVariant('final', finalSuite);

  const compare = (base: TestResult[], iteration: Iteration) => {
    const other = results({ ...ev, iterations: [iteration] }, iteration, 'suite');
    const rows: Row[] = base.map((b, i) => {
      const v = other[i]!;
      const side = (t: TestResult): Side => ({ class: t.class, flaky: t.flaky, runs: t.runs });
      return {
        tcId: b.tcId, title: b.title, file: b.file, layer: layerOf(b), verdict: verdictOf(b, v), changed: b.changed,
        base: side(b), variant: side(v), message: b.class === 'passed' ? '' : b.message.split('\n', 1)[0]!.slice(0, 300),
      };
    });
    return { counts: tally(rows), layers: byLayer(rows), tests: rows };
  };

  const suites = {
    original: { hash: frozen.hash, ...compare(results(ev, ev.baseline, 'suite'), originalOnVariant) },
    final: { hash: latest.testsHash, ...compare(results(ev, latest, 'body'), finalOnVariant) },
  };
  const output = { ...header, status: 'complete', sameSuite: latest.testsHash === frozen.hash, seals, suites, warnings };
  write(output);

  const labels = [['original', 'Bản gốc'], ['final', 'Bản cuối sau sửa']] as const;
  const columns = labels.flatMap(([key, label]) => [
    [`${label}: gộp`, suites[key].counts] as const,
    ...Object.entries(suites[key].layers).map(([layer, c]) => [`${label}: ${layer}`, c] as const),
  ]);
  const kinds = (c: ReturnType<typeof tally>['candidate']) =>
    `${c.count} (assertion ${c.assertion_failure}, element_mismatch ${c.element_mismatch})`;
  const countRows = [
    ['Test khai báo', ...columns.map(([, c]) => c.declared)],
    ['(a) Ứng viên lỗi: fail ổn định ở bản gốc, pass ổn định ở biến thể', ...columns.map(([, c]) => kinds(c.candidate))],
    ['(c) Fail ổn định ở cả hai', ...columns.map(([, c]) => kinds(c.failBoth))],
    ['Pass ổn định ở cả hai', ...columns.map(([, c]) => c.passBoth)],
    ['Pass ở bản gốc, fail ở biến thể', ...columns.map(([, c]) => c.passBaseFailVariant)],
    ['Flaky ở ít nhất một bên', ...columns.map(([, c]) => c.flaky)],
    ['Không chạy được ở ít nhất một bên', ...columns.map(([, c]) => c.notRunnable)],
    ['Chạy được trên biến thể', ...columns.map(([, c]) => c.variantExecutable)],
  ];
  const list = (keep: (r: Row) => boolean) => table(
    ['Bộ', 'TC-ID', 'Lớp', 'Kết luận', 'Bản gốc', 'Biến thể', 'Thân đổi', 'Lỗi trên bản gốc'],
    labels.flatMap(([key, label]) => suites[key].tests.filter(keep).map((r) => [
      label, r.tcId ?? r.title, r.layer, r.verdict, r.base.runs.join(', ') || r.base.class,
      r.variant.runs.join(', ') || r.variant.class, r.changed ? 'có' : '', r.message.slice(0, 160),
    ])));
  writeFileSync(join(outDir, 'score.md'), `# Chấm PBI ${pbi} trên biến thể ${name}
${warnings.length ? `\n**Cảnh báo, đọc trước khi dùng số liệu:**\n${warnings.map((w) => `- ${cell(w)}`).join('\n')}\n` : ''}
Lần chạy gốc ${runId}; lần chấm ${scoreId}; mỗi bộ chạy ${repeat} lượt trên biến thể, mỗi lượt app khởi động mới.
${output.sameSuite ? 'Bộ test không đổi sau đóng băng: hai cột "gốc" và "cuối" dùng chung một lần chạy trên biến thể.' : ''}

## Số liệu
Không cộng hai bộ với nhau. "Ứng viên lỗi" chưa phải lỗi: người dùng phải đối chiếu từng ca.

${table(['Nhóm', ...columns.map(([label]) => label)], countRows)}

## (a) Ứng viên lỗi
${list((r) => r.verdict === 'candidate')}

## (c) Fail ở cả hai
${list((r) => r.verdict === 'failBoth')}

## Trường hợp khác, flaky, không chạy được
${list((r) => !['candidate', 'failBoth', 'passBoth'].includes(r.verdict))}
`);
  return { ...output, reportFile: `qc/pbi/${pbi}/scores/${scoreId}/score.md` };
}
