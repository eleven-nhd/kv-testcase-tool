import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { startPlan, type AppProfile } from '../ingest/ui-snapshot.js';

export interface TestResult {
  id: string; // file::describe > title
  file: string;
  title: string;
  status: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'interrupted';
  error?: string;
  /** Page accessibility snapshot at the moment of failure (UI tests), from Playwright's error-context.md. */
  pageSnapshot?: string;
  durationMs: number;
}

function readPageSnapshot(result: any): string | undefined {
  const att = (result?.attachments ?? []).find((a: any) => a.name === 'error-context' && a.path);
  if (!att) return undefined;
  try {
    const md = readFileSync(att.path, 'utf8');
    const m = md.match(/# Page snapshot\s*```yaml\n([\s\S]*?)```/);
    return m ? m[1].trim().slice(0, 6000) : undefined;
  } catch {
    return undefined;
  }
}

const root = process.cwd();
const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, '');

function walk(suite: any, parents: string[], out: TestResult[]): void {
  const here = suite.title && !suite.file ? [...parents, suite.title] : parents;
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const r = t.results?.[t.results.length - 1];
      out.push({
        id: `${spec.file}::${[...here, spec.title].join(' > ')}`,
        file: spec.file,
        title: [...here, spec.title].join(' > '),
        status: r?.status ?? 'skipped',
        error: r?.error?.message ? stripAnsi(r.error.message) : undefined,
        pageSnapshot: r && r.status !== 'passed' ? readPageSnapshot(r) : undefined,
        durationMs: r?.duration ?? 0,
      });
    }
  }
  for (const s of suite.suites ?? []) walk(s, here, out);
}

/** Runs a directory of Playwright tests against the benchmark app with the given seeded bugs. */
export function runPlaywright(opts: {
  testDir: string;
  bugs: string[];
  reportFile: string;
  /** run against a different server script (a mutant) instead of the app's own */
  serverScript?: string;
  /** app profile: how to start the app (any command, fresh DB per start). Without it, the legacy tsx script path is used. */
  profile?: AppProfile;
}): TestResult[] {
  mkdirSync(path.dirname(opts.reportFile), { recursive: true });
  const cli = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js');
  const server: Record<string, string> = {};
  if (opts.profile) {
    const port = Number(process.env.BENCH_PORT ?? 3100);
    const plan = startPlan(opts.profile, { port, bugs: opts.bugs.join(','), script: opts.serverScript });
    plan.prepare(); // fresh database for this server start
    server.SERVER_CMD = plan.command.map((c) => `"${c}"`).join(' ');
    server.SERVER_CWD = plan.cwd;
    server.SERVER_ENV = JSON.stringify(plan.env);
    server.HEALTH_PATH = plan.health;
    // consumed by the `test` fixture in src/run/helpers.ts (base path + authentication)
    if (opts.profile.apiBase) server.APP_BASE = opts.profile.apiBase;
    if (opts.profile.auth) server.APP_AUTH = JSON.stringify(opts.profile.auth);
  }
  spawnSync(process.execPath, [cli, 'test', '--config', 'playwright.config.ts'], {
    cwd: root,
    env: {
      ...process.env,
      TEST_DIR: opts.testDir,
      REPORT_FILE: opts.reportFile,
      BUGS: opts.bugs.join(','),
      ...(opts.serverScript ? { SERVER_SCRIPT: opts.serverScript } : {}),
      ...server,
    },
    stdio: 'ignore',
    timeout: 10 * 60_000,
  });
  const report = JSON.parse(readFileSync(opts.reportFile, 'utf8'));
  const out: TestResult[] = [];
  for (const s of report.suites ?? []) walk(s, [], out);
  return out;
}
