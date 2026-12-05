import { existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  assertNoForeignModules, checkPbi, checkSuite, EnvError, guardOptions, InputError, LimitError, loadConfig, pbiDir, readSuite,
} from './common.ts';
import { doctor } from './doctor.ts';
import { evaluate } from './evaluate.ts';
import { report } from './report.ts';
import { freeze, run } from './run.ts';
import { score } from './score.ts';
import { snapshot } from './snapshot.ts';
import { trace } from './trace.ts';
import { checkWiki, readWiki, wikiDirOf } from './wiki.ts';

// Mã thoát: 0 không có phát hiện, 1 có phát hiện, 2 sai đầu vào, 3 lỗi môi trường, 4 vượt giới hạn quy trình.
function emit(command: string, exitCode: number, data: unknown, errors: string[] = [], warnings: string[] = []): void {
  process.stdout.write(JSON.stringify(
    { schema: `qc.${command}/1`, ok: exitCode === 0, exitCode, data, errors, warnings }, null, 2) + '\n');
  process.exitCode = exitCode;
}

function guard(project: string, pbi: string, against: string | undefined): void {
  const dir = join(pbiDir(project, pbi), 'tests');
  if (!existsSync(dir)) throw new InputError(`Không có thư mục test: ${dir}`);
  const config = loadConfig(project);
  assertNoForeignModules(project, pbi);
  const suite = readSuite(dir);
  if (suite.files.length === 0 && !against) throw new InputError(`Không có file *.spec.ts trong ${dir}`);
  let baseline;
  let frozen: Set<string> | undefined;
  if (against) {
    const base = resolve(project, against);
    if (!existsSync(base)) throw new InputError(`Không có bản để so: ${base}`);
    baseline = readSuite(base);
    // So với bản đóng băng đã chạy thì biết luôn test nào không còn được đổi thân.
    if (existsSync(join(dirname(base), 'freeze.json'))) frozen = evaluate(dirname(base)).frozenKeys;
  }
  const { results, violations, rejected } = checkSuite(suite, guardOptions(config, pbi), baseline, frozen);
  const rejectedTests = violations.filter((v) => v.scope === 'test').map((v) => v.test);
  emit('guard', rejected.length || rejectedTests.length ? 1 : 0, {
    files: suite.files.length,
    declaredTests: results.reduce((n, r) => n + r.tests.length, 0), // gồm cả test trong file bị loại
    rejectedFiles: rejected,
    rejectedTests,
    testsInRejectedFiles: results.filter((r) => rejected.includes(r.file)).reduce((n, r) => n + r.tests.length, 0),
    tests: results.flatMap((r) => r.tests.map((t) => ({
      file: t.file, line: t.line, tcId: t.tcId, title: t.title, assertions: t.assertions.length,
    }))),
    violations,
  });
}

const NO_WIKI = 'Config không có inputs.wiki: không có gì để kiểm';

function wikiCheck(project: string): void {
  const dir = wikiDirOf(project);
  if (!dir) return emit('wiki', 0, { applicable: false }, [], [NO_WIKI]);
  const result = checkWiki(readWiki(dir));
  const warnings = result.documentedRules ? [] : ['Không đọc được mục nào dạng "- **XXX-Rnn** [Tài liệu]"'];
  emit('wiki', result.findings.length ? 1 : 0, { applicable: true, wiki: dir, ...result }, [], warnings);
}

/** Chỉ báo cáo: mã thoát 1 khi có dòng không truy được nguồn, không đụng gì tới test hay số đo. */
function traceSources(project: string, pbi: string, runId: string | undefined): void {
  const result = trace(project, pbi, runId);
  if (!result) return emit('trace', 0, { applicable: false }, [], [NO_WIKI]);
  const { problems, ...data } = result.data;
  emit('trace', problems.length ? 1 : 0, {
    applicable: true, ...data, problemCount: problems.length, problems: problems.slice(0, 60),
  }, [], result.warnings);
}

/** Đầu ra màn hình phải đủ ngắn để Claude đọc được: test xanh ổn định chỉ đếm, bản đầy đủ nằm trong file. */
function brief(project: string, result: Awaited<ReturnType<typeof run>>) {
  const { tests, violations, loadErrors, ...rest } = result;
  return {
    ...rest,
    resultFile: relative(project, join(pbiDir(project, result.pbi), 'runs', result.runId, `iter-${result.iteration}`, 'result.json'))
      .replaceAll('\\', '/'),
    notStablePass: tests.filter((t) => t.class !== 'passed' || t.flaky || t.unexecuted.length)
      .map(({ bodyHash, ...t }) => ({ ...t, message: t.message.slice(0, 400) })),
    violations: violations.filter((v) => v.severity === 'error' || v.rule === 'G8'),
    loadErrors: loadErrors.map((e) => ({ ...e, message: e.message.slice(0, 400) })),
  };
}

async function main(): Promise<void> {
  const command = process.argv[2] ?? '';
  let projectArg: string | undefined;
  try {
    const { values } = parseArgs({
      args: process.argv.slice(3),
      options: {
        pbi: { type: 'string' }, project: { type: 'string' }, against: { type: 'string' },
        run: { type: 'string' }, repeat: { type: 'string' },
        path: { type: 'string', multiple: true }, as: { type: 'string' },
        variant: { type: 'string' }, 'variant-config': { type: 'string' },
        confirm: { type: 'string', multiple: true }, reject: { type: 'string', multiple: true },
      },
    });
    projectArg = values.project;
    const project = resolve(values.project ?? process.cwd());
    if (command === 'doctor') {
      const result = await doctor(project,
        values.variant ? { name: values.variant, file: values['variant-config'] } : undefined);
      emit('doctor', result.ok ? 0 : 3, result);
    } else if (command === 'guard') {
      guard(project, checkPbi(values.pbi), values.against);
    } else if (command === 'wiki') {
      wikiCheck(project);
    } else if (command === 'trace') {
      traceSources(project, checkPbi(values.pbi), values.run);
    } else if (command === 'freeze') {
      const { data, warnings } = freeze(project, checkPbi(values.pbi));
      emit('freeze', data.rejectedFiles.length ? 1 : 0, data, [], warnings);
    } else if (command === 'run') {
      const repeat = Number(values.repeat ?? 2);
      const result = await run(project, checkPbi(values.pbi), values.run, repeat);
      emit('run', result.rates.stablePass.count === result.totals.declared ? 0 : 1, brief(project, result));
    } else if (command === 'snapshot') {
      emit('snapshot', 0, await snapshot(project, checkPbi(values.pbi), values.path ?? [], values.as));
    } else if (command === 'score') {
      if (!values.variant) throw new InputError('Cần --variant <tên biến thể>');
      const result = await score(project, checkPbi(values.pbi), {
        variant: values.variant, variantConfig: values['variant-config'], runId: values.run, repeat: Number(values.repeat ?? 2),
      });
      const { suites, warnings, seals, ...data } = result;
      const found = suites.original.counts.candidate.count + suites.final.counts.candidate.count;
      emit('score', found ? 1 : 0, {
        ...data,
        suites: Object.fromEntries(Object.entries(suites).map(([key, s]) => [key, {
          counts: s.counts, layers: s.layers,
          candidates: s.tests.filter((t) => t.verdict === 'candidate')
            .map((t) => ({ tcId: t.tcId, kind: t.base.class, bodyChanged: t.changed })),
        }])),
      }, [], warnings);
    } else if (command === 'report') {
      const { warnings, defects, changedExpectations, iterationLog, ...data } = report(project, checkPbi(values.pbi),
        { runId: values.run, confirm: values.confirm, reject: values.reject });
      emit('report', 0, {
        ...data, reportFile: `qc/pbi/${data.pbi}/report.md`,
        defects: defects.map((d) => ({ id: d.id, status: d.status, tcIds: d.tcIds, ac: d.ac })),
        changedExpectations: changedExpectations.length,
      }, [], warnings);
    } else {
      throw new InputError(`Lệnh chưa có: "${command}". Hiện có: doctor, snapshot, guard, freeze, run, report, score, trace, wiki`);
    }
  } catch (error) {
    const code = error instanceof LimitError ? 4
      : error instanceof InputError || (error as { code?: string }).code?.startsWith('ERR_PARSE_ARGS') ? 2 : 3;
    const partial = error instanceof EnvError ? (error as { data?: Awaited<ReturnType<typeof run>> }).data : undefined;
    const data = partial ? brief(resolve(projectArg ?? process.cwd()), partial) : null;
    emit(command || 'cli', code, data, [(error as Error).message]);
  }
}

await main();
