import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadProfile, withApp, type AppProfile } from '../ingest/ui-snapshot.js';
import { runMutation, type MutationOutcome } from './mutation-runner.js';

/**
 * Evaluates an EXTERNAL test tool (currently Schemathesis) with the same ground truth as our own tests:
 * seeded bugs and automatic mutants. The tool runs against the app variant and we compare its failure
 * signatures with those it produced on the clean app:
 *
 *   detected(variant) = the tool reports a failure signature (operation + check) that never appeared
 *                       in any clean run.
 *
 * The clean app is run with several seeds, so random noise of the tool is not mistaken for a bug.
 * Limit: a bug that only changes a check which already fails on the clean app is invisible to this rule.
 */

const root = process.cwd();
const posix = (p: string) => p.replace(/\\/g, '/');
const unxml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

export interface ExternalOptions {
  app: string;
  tool: 'schemathesis';
  label: string;
  maxExamples: number;
  /** Schemathesis --checks value, e.g. 'all' (default: the tool's own default set) */
  checks?: string;
  mutants?: { max: number; seed: number };
  cleanSeeds?: number[];
  /** seed of the tool for seeded-bug and mutant runs (default 1); clean noise runs use [seed, seed+1] unless cleanSeeds is given */
  variantSeed?: number;
}

/** Failure signatures ("GET /books | ST105") and the number of generated test cases from a JUnit report. */
export function parseJunit(xml: string): { signatures: Set<string>; cases: number } {
  const signatures = new Set<string>();
  let cases = 0;
  const re = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    cases++;
    const name = unxml(m[1].match(/name="([^"]*)"/)?.[1] ?? '?');
    for (const f of (m[2] ?? '').matchAll(/<(?:failure|error)\b[^>]*?message="([^"]*)"/g)) signatures.add(`${name} | ${unxml(f[1])}`);
  }
  return { signatures, cases };
}

function schemathesis(spec: string, baseUrl: string, seed: number, maxExamples: number, junit: string, checks?: string, header?: string) {
  const exe = path.join(root, 'tools', 'venv-schemathesis', 'Scripts', 'st.exe');
  if (!existsSync(exe)) throw new Error('Schemathesis is not installed (expected tools/venv-schemathesis)');
  mkdirSync(path.dirname(junit), { recursive: true });
  spawnSync(exe, ['run', spec, '--url', baseUrl, '--seed', String(seed), '--max-examples', String(maxExamples), '--no-color', ...(checks ? ['--checks', checks] : []), ...(header ? ['-H', header] : []), '--report', 'junit', '--report-junit-path', junit], {
    cwd: root,
    env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
    stdio: 'ignore',
    timeout: 5 * 60_000,
  });
  return existsSync(junit) ? parseJunit(readFileSync(junit, 'utf8')) : { signatures: new Set<string>(['<no report>']), cases: 0 };
}

/** Registers the harness user on the freshly started app and returns the auth header ("" if the app needs none, null on failure). */
async function authHeader(profile: AppProfile, origin: string): Promise<string | null> {
  const a = profile.auth;
  if (!a) return '';
  try {
    const r = await fetch(origin + (profile.apiBase ?? '') + a.register.path, {
      method: a.register.method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(a.register.body),
    });
    if (!r.ok) return null;
    let v: any = await r.json();
    for (const k of a.tokenPath.split('.')) v = v?.[k];
    return typeof v === 'string' ? `${a.header}: ${a.prefix}${v}` : null;
  } catch {
    return null;
  }
}

export async function evaluateExternal(opts: ExternalOptions) {
  const profile = loadProfile(opts.app);
  const spec = path.join('benchmarks', opts.app, 'openapi.yaml');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = path.join(root, 'reports', `${stamp}_${opts.label}`);
  mkdirSync(outDir, { recursive: true });
  const bugs = (JSON.parse(readFileSync(path.join(root, 'benchmarks', opts.app, 'bugs.json'), 'utf8')).bugs as any[]).filter((b) => b.layer === 'api');

  const run = (script: string | undefined, bugIds: string, seed: number, name: string) =>
    withApp(
      profile,
      async (origin) => {
        const header = await authHeader(profile, origin);
        if (header === null) return { signatures: new Set(['harness | registration failed']), cases: 0 };
        return schemathesis(spec, origin + (profile.apiBase ?? ''), seed, opts.maxExamples, path.join(outDir, `${name}.xml`), opts.checks, header);
      },
      script,
      bugIds,
    );

  // ---- clean runs: the noise floor ----
  const variantSeed = opts.variantSeed ?? 1;
  const seeds = opts.cleanSeeds ?? [variantSeed, variantSeed + 1];
  const noise = new Set<string>();
  let cases = 0;
  for (const s of seeds) {
    const r = await run(profile.start?.script, '', s, `clean-seed${s}`);
    r.signatures.forEach((x) => noise.add(x));
    cases = Math.max(cases, r.cases);
  }
  const fresh = (sigs: Set<string>) => [...sigs].filter((x) => !noise.has(x));

  // ---- seeded bugs ----
  const perBug = [];
  for (const b of bugs) {
    const r = await run(profile.start?.script, b.id, variantSeed, `bug-${b.id}`);
    const f = fresh(r.signatures);
    perBug.push({ id: b.id, description: b.description, detected: f.length > 0, detectedByCount: f.length, examples: f.slice(0, 3), files: [], failureClusters: f.length });
  }

  // ---- mutants ----
  let mutation: MutationOutcome | undefined;
  if (opts.mutants) {
    let n = 0;
    mutation = await runMutation(opts.app, profile, opts.mutants, async ({ serverScript: script }) => {
      const r = await run(script, '', variantSeed, `mutant-${String(++n).padStart(3, '0')}`);
      const f = fresh(r.signatures);
      return f.length ? f[0] : null;
    });
  }

  const detected = perBug.filter((b) => b.detected).length;
  const summary = {
    label: opts.label,
    app: opts.app,
    layer: 'api' as const,
    timestamp: new Date().toISOString(),
    tests: cases, // test cases generated by the tool (not comparable 1:1 with hand-sized suites)
    compile: { rate: null as number | null },
    clean: { passed: 0, assertionFailures: 0, scriptErrors: 0, flaky: 0, noiseSignatures: [...noise] },
    metrics: {
      executableRate: null as number | null,
      passRate: null as number | null,
      stablePassRate: null as number | null,
      bugsDetected: detected,
      bugsTotal: bugs.length,
      bugDetectionRate: bugs.length ? detected / bugs.length : 0,
      mutationScore: mutation?.score ?? null,
    },
    mutation,
    perBug,
    generation: { tool: opts.tool, maxExamples: opts.maxExamples, checks: opts.checks ?? 'default', cleanSeeds: seeds, variantSeed, note: 'external tool; detection = failure signature absent from all clean runs' },
  };
  writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  return { summary, outDir };
}

/**
 * Reliability probe for the detection rule: run the tool on the CLEAN app with extra seeds and count
 * signatures that are not in the noise floor (seeds 1,2). Every such signature would be a false "kill".
 */
export async function probeFalsePositives(app: string, maxExamples: number, checks: string | undefined, baseSeeds: number[], probeSeeds: number[]) {
  const profile = loadProfile(app);
  const spec = path.join('benchmarks', app, 'openapi.yaml');
  const dir = path.join(root, 'reports', '_probe', app);
  const once = (seed: number) =>
    withApp(profile, async (url) => schemathesis(spec, url, seed, maxExamples, path.join(dir, `clean-seed${seed}.xml`), checks));
  const noise = new Set<string>();
  for (const s of baseSeeds) (await once(s)).signatures.forEach((x) => noise.add(x));
  const out: { seed: number; newSignatures: string[] }[] = [];
  for (const s of probeSeeds) out.push({ seed: s, newSignatures: [...(await once(s)).signatures].filter((x) => !noise.has(x)) });
  return { noise: [...noise], probes: out };
}
