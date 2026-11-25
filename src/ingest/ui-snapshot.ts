import { spawn, type ChildProcess } from 'node:child_process';
import { copyFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

export interface AppProfile {
  name: string;
  startUrl: string;
  reset?: { method: string; path: string };
  /** requests that put the app into a "has sample data" state for the second snapshot */
  seed?: { method: string; path: string; body?: unknown }[];
  /** path prefix of the API under the server origin, e.g. "/api" (the OpenAPI `servers` entry of the real service) */
  apiBase?: string;
  /** how to obtain a token for authenticated endpoints: register a user once per started app */
  auth?: { register: { method: string; path: string; body: unknown }; tokenPath: string; header: string; prefix: string };
  start?: StartSpec;
  /**
   * Source mutation for apps whose code is not a single instrumented script (third-party apps):
   * files are mutated in place (and restored) instead of copied.
   */
  mutate?: { dir: string; paths: string[]; restore: string[] };
}

/**
 * How to start the app. Either a tsx `script` (our benchmark apps), or an arbitrary `command` (third-party apps).
 * In `command`, `env` and `cwd`, "{port}" and "{root}" (repository root, forward slashes) are substituted.
 */
export interface StartSpec {
  port: number;
  script?: string;
  command?: string[];
  cwd?: string;
  env?: Record<string, string>;
  /** path that answers 200 when the app is ready (default /healthz) */
  health?: string;
  /** copy a template database to a fresh file before every start, so each start begins from the same state */
  freshDb?: { from: string; to: string };
}

export interface StartPlan {
  command: string[];
  cwd: string;
  env: Record<string, string>;
  health: string;
  /** run once before each start (fresh database) */
  prepare: () => void;
}

/** Resolve a profile's start spec into a concrete process to launch. `script` overrides the app's own script (mutants). */
export function startPlan(profile: AppProfile, o: { port?: number; bugs?: string; script?: string } = {}): StartPlan {
  const s = profile.start;
  if (!s) throw new Error(`profile "${profile.name}" has no start spec`);
  const port = o.port ?? s.port;
  const sub = (x: string) => x.replace(/\{port\}/g, String(port)).replace(/\{root\}/g, root.replace(/\\/g, '/'));
  const prepare = () => {
    if (!s.freshDb) return;
    // the previous server may still hold the file for a moment (Windows): retry briefly
    for (let i = 0; ; i++) {
      try {
        copyFileSync(path.join(root, s.freshDb.from), path.join(root, s.freshDb.to));
        return;
      } catch (e) {
        if (i >= 20) throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
      }
    }
  };
  const script = o.script ?? s.script;
  if (script) {
    return {
      command: [process.execPath, path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'), script],
      cwd: root,
      env: { PORT: String(port), BUGS: o.bugs ?? '' },
      health: s.health ?? '/healthz',
      prepare,
    };
  }
  if (!s.command) throw new Error(`profile "${profile.name}" needs start.script or start.command`);
  return {
    command: s.command.map((c, i) => (i === 0 && c === 'node' ? process.execPath : sub(c))),
    cwd: path.resolve(root, s.cwd ?? '.'),
    env: { PORT: String(port), ...Object.fromEntries(Object.entries(s.env ?? {}).map(([k, v]) => [k, sub(v)])) },
    health: s.health ?? '/healthz',
    prepare,
  };
}

export interface Snapshot {
  label: string;
  yaml: string;
}

const root = process.cwd();

export function loadProfile(app: string): AppProfile {
  return JSON.parse(readFileSync(path.join(root, 'benchmarks', app, 'app.json'), 'utf8'));
}

async function waitFor(url: string, ms = 20_000, exited: () => boolean = () => false): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (exited()) throw new Error('app process exited before it became ready');
    try {
      if ((await fetch(url)).ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`app did not become ready at ${url}`);
}

/** Starts the benchmark app (clean, no seeded bugs) for exploration, runs fn, and stops it again. */
export async function withApp<T>(
  profile: AppProfile,
  fn: (baseUrl: string) => Promise<T>,
  script?: string,
  bugs = '',
): Promise<T> {
  if (!profile.start) throw new Error(`profile "${profile.name}" has no start spec`);
  const port = profile.start.port;
  const plan = startPlan(profile, { bugs, script });
  plan.prepare();
  const child: ChildProcess = spawn(plan.command[0], plan.command.slice(1), {
    cwd: plan.cwd,
    env: { ...process.env, ...plan.env },
    stdio: 'ignore',
  });
  let exited = false;
  child.on('exit', () => (exited = true));
  try {
    await waitFor(`http://localhost:${port}${plan.health}`, 40_000, () => exited);
    return await fn(`http://localhost:${port}`);
  } finally {
    child.kill();
  }
}

/** Does this server script (e.g. a mutant) start and answer /healthz? Mutants that do not are "stillborn". */
export async function startable(profile: AppProfile, script?: string): Promise<boolean> {
  try {
    await withApp(profile, async () => true, script);
    return true;
  } catch {
    return false;
  }
}

/** Accessibility snapshots (role / accessible name tree) of the real UI: empty state and, if seeds exist, a populated state. */
export async function captureSnapshots(profile: AppProfile, baseUrl: string): Promise<Snapshot[]> {
  const call = (r: { method: string; path: string; body?: unknown }) =>
    fetch(baseUrl + r.path, {
      method: r.method,
      headers: { 'content-type': 'application/json' },
      body: r.body === undefined ? undefined : JSON.stringify(r.body),
    });

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const out: Snapshot[] = [];
    if (profile.reset) await call(profile.reset);
    await page.goto(baseUrl + profile.startUrl);
    out.push({ label: 'empty (right after reset)', yaml: await page.locator('body').ariaSnapshot() });

    if (profile.seed?.length) {
      for (const s of profile.seed) await call(s);
      await page.reload();
      out.push({ label: 'with sample data', yaml: await page.locator('body').ariaSnapshot() });
      if (profile.reset) await call(profile.reset);
    }
    return out;
  } finally {
    await browser.close();
  }
}
