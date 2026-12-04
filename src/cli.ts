import { parseArgs } from 'node:util';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadOpenApi } from './ingest/openapi.js';
import { generateApiTests, helperImportPath, testTitles } from './generate/api-deterministic.js';
import { generateApiTestsLlm, groupOperations } from './generate/api-llm.js';
import { evaluate, printSummary } from './eval/evaluate.js';
import { createProvider } from './llm/index.js';
import { listGeminiModels } from './llm/gemini.js';
import { repairLoop } from './repair/loop.js';
import { SYSTEM, repairPrompt } from './generate/prompts/api-llm.js';
import { UI_SYSTEM, uiRepairPrompt } from './generate/prompts/ui-llm.js';
import { loadScenarios, type Scenario } from './ingest/scenario.js';
import { captureSnapshots, loadProfile, withApp, type Snapshot } from './ingest/ui-snapshot.js';
import { ensureHarness, generateUiTests, uiFileName } from './generate/ui-llm.js';
import { readdirSync, statSync } from 'node:fs';

// Secrets live in .env (git-ignored). Variables already set in the shell take precedence.
if (existsSync('.env')) process.loadEnvFile('.env');

const [cmd, ...rest] = process.argv.slice(2);
const { values: v } = parseArgs({
  args: rest,
  options: {
    spec: { type: 'string' },
    out: { type: 'string' },
    app: { type: 'string' },
    tests: { type: 'string' },
    layer: { type: 'string', default: 'api' },
    label: { type: 'string' },
    repeats: { type: 'string', default: '2' },
    mode: { type: 'string', default: 'det' }, // det | llm | hybrid
    provider: { type: 'string', default: 'gemini' }, // gemini | mock
    repair: { type: 'string', default: '0' },
    temperature: { type: 'string', default: '0.2' },
    salt: { type: 'string' },
    'no-cache': { type: 'boolean', default: false },
    scenarios: { type: 'string' },
    mutants: { type: 'string' },
    tool: { type: 'string', default: 'schemathesis' },
    'max-examples': { type: 'string', default: '100' },
    checks: { type: 'string' },
    'st-seed': { type: 'string', default: '1' },
    prompt: { type: 'string', default: 'structured' }, // structured | naive (ablation baseline)
    seed: { type: 'string', default: '1' },
    'no-snapshot': { type: 'boolean', default: false },
  },
});

async function genApi() {
  if (!v.spec || !v.out) throw new Error('gen-api needs --spec <openapi file> --out <dir>');
  const mode = v.mode as 'det' | 'llm' | 'hybrid';
  if (!['det', 'llm', 'hybrid'].includes(mode)) throw new Error('--mode must be det | llm | hybrid');

  const outDir = path.resolve(v.out);
  const model = await loadOpenApi(v.spec);
  const helperImport = helperImportPath(outDir);

  const det = mode === 'llm' ? {} : generateApiTests(model, outDir);
  const files: Record<string, string> = { ...det };
  const manifest: Record<string, unknown> = {
    mode,
    app: v.app ?? 'bookshelf',
    spec: v.spec,
    createdAt: new Date().toISOString(),
    deterministicFiles: Object.keys(det),
  };

  if (mode !== 'det') {
    const provider = createProvider(v.provider!, { cache: !v['no-cache'] });
    const temperature = Number(v.temperature);
    const titlesByOp = Object.fromEntries(Object.entries(det).map(([f, c]) => [f.replace(/\.spec\.ts$/, ''), testTitles(c)]));
    const gen = await generateApiTestsLlm(model, {
      provider,
      helperImport,
      temperature,
      salt: v.salt,
      promptStyle: v.prompt === 'naive' ? 'naive' : 'structured',
      baselineTitles: (ops) => ops.flatMap((o) => titlesByOp[o.operationId] ?? []),
    });
    for (const f of gen.files) files[f.name] = f.content;

    rmSync(outDir, { recursive: true, force: true });
    mkdirSync(outDir, { recursive: true });
    for (const [name, content] of Object.entries(files)) writeFileSync(path.join(outDir, name), content);

    const llmFiles = gen.files.map((f) => f.name);
    const groups = groupOperations(model);
    let repairStats;
    const maxIter = Number(v.repair);
    if (maxIter > 0 && llmFiles.length) {
      const logDir = path.join(process.cwd(), 'reports', '_repair', path.basename(outDir));
      repairStats = await repairLoop({
        outDir,
        files: llmFiles,
        provider,
        system: SYSTEM,
        promptFor: (file, code, problems) =>
          repairPrompt({
            fileName: file,
            code,
            problems,
            operations: groups.get(gen.groupOf[file]) ?? model.operations,
            helperImport,
            harness: model.needsHarness ? { basePath: model.basePath, auth: model.operations.some((x) => x.secured) } : undefined,
          }),
        allowedImport: helperImport,
        maxIterations: maxIter,
        logDir,
        serverScript: loadProfile(v.app ?? 'bookshelf').start?.script,
        profile: loadProfile(v.app ?? 'bookshelf'),
      });
    }
    Object.assign(manifest, {
      llm: { ...provider.summary(), temperature, salt: v.salt ?? null, cache: !v['no-cache'], promptStyle: v.prompt === 'naive' ? 'naive' : 'structured' },
      llmFiles,
      rejected: gen.rejected,
      repair: repairStats ?? null,
    });
    const stop = repairStats?.find((x) => x.error)?.error;
    if (stop) manifest.incomplete = stop;
    if (v.provider === 'mock') manifest.WARNING = 'mock provider: plumbing test only, NOT an LLM result';
  } else {
    rmSync(outDir, { recursive: true, force: true });
    mkdirSync(outDir, { recursive: true });
    for (const [name, content] of Object.entries(files)) writeFileSync(path.join(outDir, name), content);
  }

  writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
  const nTests = Object.keys(files).length
    ? Object.keys(files).reduce((n, f) => {
        const c = readTests(path.join(outDir, f));
        return n + c;
      }, 0)
    : 0;
  console.log(`mode=${mode}: ${nTests} tests in ${Object.keys(files).length} files -> ${v.out}`);
  const m = manifest as any;
  if (m.rejected?.length) console.log(`rejected by guard: ${m.rejected.map((r: any) => `${r.name} (${r.reason})`).join('; ')}`);
  if (m.repair) for (const s of m.repair) console.log(`repair iter ${s.iteration}: llm tests ${s.passed}/${s.llmTests} pass, ${s.assertionFailures} assertion fail, ${s.scriptErrors} script error, ${s.filesWithCompileErrors} file(s) with compile errors`);
  if (m.llm) console.log(`llm: ${m.llm.provider}/${m.llm.model} calls=${m.llm.calls} cacheHits=${m.llm.cacheHits} tokens in/out=${m.llm.promptTokens}/${m.llm.outputTokens}`);
}

function readTests(file: string): number {
  return readFileSync(file, 'utf8').match(/^\s*test\(/gm)?.length ?? 0;
}

async function evalCmd() {
  if (!v.app || !v.tests) throw new Error('eval needs --app <name> --tests <dir>');
  const { summary, outDir } = await evaluate({
    mutants: v.mutants ? { max: Number(v.mutants), seed: Number(v.seed) } : undefined,
    app: v.app,
    testDir: v.tests,
    layer: v.layer as 'api' | 'ui',
    label: v.label ?? path.basename(v.tests),
    cleanRepeats: Number(v.repeats),
  });
  printSummary(summary);
  console.log(`\nreport: ${path.relative(process.cwd(), outDir)}`);
}

async function genUi() {
  if (!v.app || !v.scenarios || !v.out) throw new Error('gen-ui needs --app <name> --scenarios <file|dir> --out <dir>');
  const provider = createProvider(v.provider!, { cache: !v['no-cache'] });
  const profile = loadProfile(v.app);
  const outDir = path.resolve(v.out);

  // 1. scenarios (Gherkin parsed locally; free text normalized by the LLM)
  const inputs = statSync(v.scenarios).isDirectory()
    ? readdirSync(v.scenarios).filter((f) => /\.(feature|txt|md)$/.test(f)).map((f) => path.join(v.scenarios!, f))
    : [v.scenarios];
  const scenarios: Scenario[] = [];
  for (const f of inputs) scenarios.push(...(await loadScenarios(f, provider)));
  const seen = new Map<string, number>();
  for (const s of scenarios) {
    const n = (seen.get(s.id) ?? 0) + 1;
    seen.set(s.id, n);
    if (n > 1) s.id = `${s.id}-f${n}`;
  }

  // 2. grounding: accessibility snapshots of the real UI (ablation: --no-snapshot)
  const snapshots: Snapshot[] = v['no-snapshot']
    ? []
    : await withApp(profile, (baseUrl) => captureSnapshots(profile, baseUrl));

  // 3. generation
  const temperature = Number(v.temperature);
  const gen = await generateUiTests(scenarios, { provider, profile, snapshots, temperature, salt: v.salt });
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const f of gen.files) writeFileSync(path.join(outDir, f.name), f.content);

  // 4. repair
  const byFile = new Map(gen.files.map((f) => [f.name, f.scenario]));
  let repairStats;
  const maxIter = Number(v.repair);
  if (maxIter > 0 && gen.files.length) {
    repairStats = await repairLoop({
      outDir,
      files: gen.files.map((f) => f.name),
      provider,
      system: UI_SYSTEM,
      promptFor: (file, code, problems) => uiRepairPrompt({ scenario: byFile.get(file)!, fileName: file, code, problems }),
      allowedImport: '',
      finalize: (_file, code) => ensureHarness(profile, code),
      serverScript: profile.start?.script,
      profile,
      maxIterations: maxIter,
      logDir: path.join(process.cwd(), 'reports', '_repair', path.basename(outDir)),
    });
  }

  const manifest: Record<string, unknown> = {
    mode: 'ui',
    app: v.app,
    createdAt: new Date().toISOString(),
    scenarioSources: inputs,
    scenarios: scenarios.map((s) => ({ id: s.id, title: s.title, source: s.source, steps: s.steps.length, file: uiFileName(s), generated: byFile.has(uiFileName(s)) })),
    groundedOnSnapshots: !v['no-snapshot'],
    snapshotLabels: snapshots.map((s) => s.label),
    llm: { ...provider.summary(), temperature, salt: v.salt ?? null, cache: !v['no-cache'] },
    rejected: gen.rejected,
    repair: repairStats ?? null,
  };
  const stop = repairStats?.find((x) => x.error)?.error;
  if (stop) manifest.incomplete = stop;
  if (v.provider === 'mock') manifest.WARNING = 'mock provider: plumbing test only, NOT an LLM result';
  writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  console.log(`ui: ${scenarios.length} scenarios -> ${gen.files.length} tests in ${v.out}${v['no-snapshot'] ? ' (no snapshot grounding)' : ''}`);
  if (gen.rejected.length) console.log(`rejected: ${gen.rejected.map((r) => `${r.name} (${r.reason})`).join('; ')}`);
  for (const s of (repairStats ?? [])) console.log(`repair iter ${s.iteration}: ${s.passed}/${s.llmTests} pass, ${s.assertionFailures} assertion fail, ${s.scriptErrors} script error, ${s.filesWithCompileErrors} compile-error file(s)`);
  const m = manifest.llm as any;
  console.log(`llm: ${m.provider}/${m.model} calls=${m.calls} cacheHits=${m.cacheHits} tokens in/out=${m.promptTokens}/${m.outputTokens}`);
}

async function evalExternalCmd() {
  if (!v.app) throw new Error('eval-external needs --app <name> [--tool schemathesis] [--mutants N --seed S] [--max-examples 100]');
  const { evaluateExternal } = await import('./eval/external.js');
  const { summary, outDir } = await evaluateExternal({
    app: v.app,
    tool: 'schemathesis',
    label: v.label ?? `${v.tool}`,
    maxExamples: Number(v['max-examples']),
    checks: v.checks,
    variantSeed: Number(v['st-seed']),
    mutants: v.mutants ? { max: Number(v.mutants), seed: Number(v.seed) } : undefined,
  });
  const pct = (x: number) => (x * 100).toFixed(1) + '%';
  console.log(`
=== ${summary.label} | app=${summary.app} | ${v.tool} max-examples=${v['max-examples']} ===`);
  console.log(`noise floor (failures on clean app): ${summary.clean.noiseSignatures.length}`);
  console.log(`bugs detected        : ${summary.metrics.bugsDetected}/${summary.metrics.bugsTotal} (${pct(summary.metrics.bugDetectionRate)})`);
  for (const b of summary.perBug) console.log(`  ${b.detected ? '✔' : '✘'} ${b.id} ${b.description}${b.detected ? `  e.g. ${b.examples[0]}` : ''}`);
  if (summary.mutation) console.log(`mutation score       : ${pct(summary.mutation.score)} (${summary.mutation.killed} killed / ${summary.mutation.valid} valid)`);
  console.log(`
report: ${path.relative(process.cwd(), outDir)}`);
}

async function models() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  console.log((await listGeminiModels(key)).join('\n'));
}

switch (cmd) {
  case 'gen-api':
    await genApi();
    break;
  case 'gen-ui':
    await genUi();
    break;
  case 'eval':
    await evalCmd();
    break;
  case 'probe-external': {
    const { probeFalsePositives } = await import('./eval/external.js');
    console.log(JSON.stringify(await probeFalsePositives(v.app!, Number(v['max-examples']), v.checks, [1, 2], [3, 4, 5, 6]), null, 1));
    break;
  }
  case 'eval-external':
    await evalExternalCmd();
    break;
  case 'report':
    await (await import('./eval/report.js')).writeReport();
    break;
  case 'models':
    await models();
    break;
  default:
    console.log(
      'usage:\n' +
        '  gen-api --spec <openapi> --out <dir> [--mode det|llm|hybrid] [--provider gemini|mock] [--repair N] [--temperature 0.2] [--salt s] [--no-cache]\n' +
        '  gen-ui --app <name> --scenarios <file|dir> --out <dir> [--provider gemini|mock] [--repair N] [--no-snapshot] [--salt s] [--no-cache]\n' +
        '  eval --app <name> --tests <dir> [--layer api|ui] [--label x] [--repeats 2] [--mutants N --seed S]\n' +
        '  report                      aggregate reports/*/summary.json into reports/comparison.md\n' +
        '  models                    list Gemini model ids usable with your key',
    );
    process.exit(cmd ? 1 : 0);
}
