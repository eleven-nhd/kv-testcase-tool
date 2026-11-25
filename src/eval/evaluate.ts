import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { tscErrors } from '../run/compile.js';
import { runPlaywright, type TestResult } from '../run/playwright.js';
import { classify, type Outcome } from '../repair/classify.js';
import { loadProfile } from '../ingest/ui-snapshot.js';
import { runMutation, type MutationOutcome } from './mutation-runner.js';
import { clusterFailures } from './dedupe.js';

const root = process.cwd();
const posix = (p: string) => p.replace(/\\/g, '/');

export interface EvalOptions {
  app: string; // benchmarks/<app>/bugs.json
  testDir: string; // directory of generated *.spec.ts
  layer: 'api' | 'ui';
  label: string; // e.g. "det-baseline"
  cleanRepeats?: number;
  /** also run automatic source mutants (sampled, reproducible by seed) */
  mutants?: { max: number; seed: number };
}

interface Bug { id: string; layer: 'api' | 'ui'; description: string; [k: string]: unknown }

/** Compile check with tsc: fraction of spec files without type/syntax errors. */
function compileCheck(testDir: string) {
  const files = readdirSync(testDir).filter((f) => f.endsWith('.spec.ts'));
  const bad = Object.keys(tscErrors(testDir));
  return { files: files.length, compiled: files.length - bad.length, failedFiles: bad };
}

const count = (rs: Outcome[], o: Outcome) => rs.filter((x) => x === o).length;

/** Tests that passed on the clean app but fail (or error) in `run`: they "kill" the variant under test. */
function killers(pool: TestResult[], run: TestResult[]): TestResult[] {
  return pool
    .map((p) => run.find((r) => r.id === p.id))
    .filter((r): r is TestResult => !!r && r.status !== 'passed' && r.status !== 'skipped');
}

export async function evaluate(opts: EvalOptions) {
  const testDir = path.resolve(root, opts.testDir);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = path.join(root, 'reports', `${stamp}_${opts.label}`);
  mkdirSync(outDir, { recursive: true });

  const allBugs: Bug[] = JSON.parse(readFileSync(path.join(root, 'benchmarks', opts.app, 'bugs.json'), 'utf8')).bugs;
  const bugs = allBugs.filter((b) => b.layer === opts.layer);

  // The app under test (its server script) comes from its profile, so several benchmark apps can be evaluated.
  const profile = loadProfile(opts.app);
  const serverScript = profile.start?.script ? posix(profile.start.script) : undefined;

  const compile = compileCheck(testDir);

  // ---- clean runs (also reveals flakiness) ----
  const repeats = opts.cleanRepeats ?? 2;
  const cleanRuns: TestResult[][] = [];
  for (let i = 0; i < repeats; i++) {
    cleanRuns.push(runPlaywright({ testDir, bugs: [], serverScript, profile, reportFile: path.join(outDir, `clean-${i}.json`) }));
  }
  const clean = cleanRuns[0];
  const outcomes = clean.map((r) => classify(r));
  const stable = (id: string) => cleanRuns.every((run) => run.find((r) => r.id === id)?.status === 'passed');
  const flaky = clean.filter((r) => {
    const statuses = new Set(cleanRuns.map((run) => run.find((x) => x.id === r.id)?.status));
    return statuses.size > 1;
  });
  const pool = clean.filter((r) => stable(r.id)); // tests trusted to be correct

  // ---- one run per seeded bug ----
  const perBug = bugs.map((b) => {
    const run = runPlaywright({ testDir, bugs: [b.id], serverScript, profile, reportFile: path.join(outDir, `bug-${b.id}.json`) });
    const detectedBy = killers(pool, run);
    return {
      id: b.id,
      description: b.description,
      detected: detectedBy.length > 0,
      detectedByCount: detectedBy.length,
      examples: detectedBy.slice(0, 3).map((r) => r.title),
      files: [...new Set(detectedBy.map((r) => path.basename(r.file)))],
      // failing tests grouped by signature: 1 would be a perfect root-cause grouping for a single bug
      failureClusters: clusterFailures(detectedBy).length,
    };
  });

  // ---- automatic mutants (optional) ----
  let mutation: MutationOutcome | undefined;
  if (opts.mutants) {
    let n = 0;
    mutation = await runMutation(opts.app, profile, opts.mutants, ({ serverScript: script }) => {
      const run = runPlaywright({ testDir, bugs: [], serverScript: script, profile, reportFile: path.join(outDir, 'mutants', `m${String(++n).padStart(3, '0')}.json`) });
      const k = killers(pool, run);
      return k.length ? k[0].title : null;
    });
  }

  const total = clean.length;
  const summary = {
    label: opts.label,
    app: opts.app,
    layer: opts.layer,
    timestamp: new Date().toISOString(),
    tests: total,
    compile: { rate: compile.files ? compile.compiled / compile.files : 0, ...compile },
    clean: {
      passed: count(outcomes, 'passed'),
      assertionFailures: count(outcomes, 'assertion_failure'),
      scriptErrors: count(outcomes, 'script_error'),
      flaky: flaky.length,
    },
    metrics: {
      executableRate: total ? (count(outcomes, 'passed') + count(outcomes, 'assertion_failure')) / total : 0,
      passRate: total ? count(outcomes, 'passed') / total : 0,
      stablePassRate: total ? pool.length / total : 0,
      bugsDetected: perBug.filter((b) => b.detected).length,
      bugsTotal: bugs.length,
      bugDetectionRate: bugs.length ? perBug.filter((b) => b.detected).length / bugs.length : 0,
      mutationScore: mutation?.score ?? null,
    },
    mutation,
    perBug,
    failingOnClean: clean
      .filter((r) => r.status !== 'passed')
      .map((r) => ({ id: r.id, outcome: classify(r), error: r.error?.split('\n').slice(0, 3).join(' | ') })),
  };

  // Generation manifest (provider, model, tokens, repair history) travels with the results.
  const manifestFile = path.join(testDir, 'manifest.json');
  const generation = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : undefined;
  // Per-scenario view (UI runs): does each scenario's test run, pass on the clean app, and which bugs does it catch?
  const perScenario = (generation?.scenarios as any[] | undefined)?.map((s) => {
    const rs = clean.filter((r) => path.basename(r.file) === s.file);
    const o = rs.map((r) => classify(r));
    return {
      id: s.id,
      title: s.title,
      source: s.source,
      generated: s.generated,
      outcomeOnClean: !s.generated ? 'not_generated' : !rs.length ? 'not_run' : o.every((x) => x === 'passed') ? 'passed' : o.includes('script_error') ? 'script_error' : 'assertion_failure',
      catches: perBug.filter((b) => b.files.includes(s.file)).map((b) => b.id),
    };
  });
  const scenarioSummary = perScenario && {
    total: perScenario.length,
    generated: perScenario.filter((s) => s.generated).length,
    executable: perScenario.filter((s) => s.outcomeOnClean === 'passed' || s.outcomeOnClean === 'assertion_failure').length,
    passedOnClean: perScenario.filter((s) => s.outcomeOnClean === 'passed').length,
  };

  const full = { ...summary, scenarioSummary, perScenario, generation };
  writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(full, null, 2));
  return { summary: full, outDir };
}

export function printSummary(s: Awaited<ReturnType<typeof evaluate>>['summary']): void {
  const pct = (x: number) => (x * 100).toFixed(1) + '%';
  console.log(`\n=== ${s.label} | app=${s.app} layer=${s.layer} ===`);
  console.log(`tests                : ${s.tests}`);
  console.log(`compile rate         : ${pct(s.compile.rate)} (${s.compile.compiled}/${s.compile.files} files)`);
  console.log(`executable rate      : ${pct(s.metrics.executableRate)}   (passed + assertion failures on clean app)`);
  console.log(`pass rate (clean)    : ${pct(s.metrics.passRate)}   stable: ${pct(s.metrics.stablePassRate)}   flaky: ${s.clean.flaky}`);
  console.log(`failing on clean     : ${s.clean.assertionFailures} assertion, ${s.clean.scriptErrors} script error`);
  console.log(`bugs detected        : ${s.metrics.bugsDetected}/${s.metrics.bugsTotal} (${pct(s.metrics.bugDetectionRate)})`);
  if (s.scenarioSummary) {
    const q = s.scenarioSummary;
    console.log(`scenarios            : ${q.total} total, ${q.generated} generated, ${q.executable} executable, ${q.passedOnClean} pass on clean app`);
    for (const x of s.perScenario ?? []) console.log(`  [${x.outcomeOnClean}] ${x.title}${x.catches.length ? `  -> catches ${x.catches.join(',')}` : ''}`);
  }
  for (const b of s.perBug)
    console.log(`  ${b.detected ? '✔' : '✘'} ${b.id} ${b.description}${b.detected ? `  [${b.detectedByCount} test(s) in ${b.failureClusters} failure cluster(s), e.g. "${b.examples[0]}"]` : ''}`);
  if (s.mutation) {
    const m = s.mutation;
    console.log(`mutation score       : ${pct(m.score)} (${m.killed} killed / ${m.valid} valid; ${m.stillborn} stillborn; sample ${m.sampled}, seed ${m.seed}) - lower bound, survivors may be equivalent`);
    for (const x of m.survived.slice(0, 12)) console.log(`  survived ${x.id} [${x.operator}] ${x.change}`);
    if (m.survived.length > 12) console.log(`  ... ${m.survived.length - 12} more in summary.json`);
  }
}
