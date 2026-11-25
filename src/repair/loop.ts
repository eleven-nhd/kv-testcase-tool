import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { LlmProvider } from '../llm/index.js';
import { guard, parseFiles } from '../generate/api-llm.js';
import { tscErrors } from '../run/compile.js';
import { runPlaywright, type TestResult } from '../run/playwright.js';
import type { AppProfile } from '../ingest/ui-snapshot.js';
import { classify } from './classify.js';

export interface IterationStat {
  iteration: number;
  llmTests: number;
  passed: number;
  assertionFailures: number;
  scriptErrors: number;
  filesWithCompileErrors: number;
  filesRepaired: string[];
  repairRejected: { file: string; reason: string }[];
  /** set when the loop had to stop early (e.g. LLM quota): the suite is NOT in its final repaired state */
  error?: string;
}

/**
 * Compile + run the LLM-generated files on the CLEAN app, feed compile errors, failing tests (and, for
 * UI tests, the page snapshot at failure) back to the model, and repeat.
 * The clean app is defined as correct for the experiment, so a failure on it counts against the test.
 * On a real system with real bugs this loop could "repair away" a true finding.
 */
export async function repairLoop(o: {
  outDir: string;
  files: string[]; // basenames of generated files the loop may rewrite
  provider: LlmProvider;
  system: string;
  /** Build the repair prompt for one file. */
  promptFor: (file: string, code: string, problems: string) => string;
  /** The only non-Playwright import the guard allows ('' if none). */
  allowedImport: string;
  /** Post-process the model's file before it is written (e.g. re-attach the harness). */
  finalize?: (file: string, code: string) => string;
  maxIterations: number;
  logDir: string;
  /** server script of the app under test (from its profile) */
  serverScript?: string;
  /** app profile (how to start the app); needed for non-script apps */
  profile?: AppProfile;
}): Promise<IterationStat[]> {
  const stats: IterationStat[] = [];

  for (let it = 0; it <= o.maxIterations; it++) {
    const compile = tscErrors(o.outDir);
    const results = runPlaywright({ testDir: o.outDir, bugs: [], serverScript: o.serverScript, profile: o.profile, reportFile: path.join(o.logDir, `repair-${it}.json`) });
    const mine = (r: TestResult) => o.files.includes(path.basename(r.file));
    const own = results.filter(mine);
    const outcomes = own.map(classify);

    const problems: Record<string, string[]> = {};
    for (const f of o.files) for (const e of compile[f] ?? []) (problems[f] ??= []).push(`compile error, ${e}`);
    for (const r of own) {
      if (r.status === 'passed') continue;
      const msg = (r.error ?? r.status).split('\n').slice(0, 14).join('\n');
      const snap = r.pageSnapshot ? `\nPage snapshot at failure:\n${r.pageSnapshot}` : '';
      (problems[path.basename(r.file)] ??= []).push(`test "${r.title}" failed (${classify(r)}):\n${msg}${snap}`);
    }

    const stat: IterationStat = {
      iteration: it,
      llmTests: own.length,
      passed: outcomes.filter((x) => x === 'passed').length,
      assertionFailures: outcomes.filter((x) => x === 'assertion_failure').length,
      scriptErrors: outcomes.filter((x) => x === 'script_error').length,
      filesWithCompileErrors: o.files.filter((f) => compile[f]?.length).length,
      filesRepaired: [],
      repairRejected: [],
    };
    stats.push(stat);
    if (it === o.maxIterations || !Object.keys(problems).length) break;

    for (const [file, list] of Object.entries(problems)) {
      const full = path.join(o.outDir, file);
      let res;
      try {
        res = await o.provider.generate({
          system: o.system,
          prompt: o.promptFor(file, readFileSync(full, 'utf8'), list.join('\n\n')),
          temperature: 0,
          tag: `repair${it + 1}:${file}`,
        });
      } catch (e) {
        stat.error = (e as Error).message.slice(0, 300);
        return stats;
      }
      const fixed = parseFiles(res.text, 'x').files[0];
      const code = fixed ? (o.finalize ? o.finalize(file, fixed.content) : fixed.content) : '';
      const why = !fixed ? 'no code block in response' : guard(code, o.allowedImport);
      if (why) {
        stat.repairRejected.push({ file, reason: why });
        continue;
      }
      writeFileSync(full, code);
      stat.filesRepaired.push(file);
    }
  }
  return stats;
}
