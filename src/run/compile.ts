import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = process.cwd();
const posix = (p: string) => p.replace(/\\/g, '/');

/** Type/syntax errors per spec file (basename) for files inside testDir, via `tsc --noEmit`. */
export function tscErrors(testDir: string): Record<string, string[]> {
  const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  const r = spawnSync(process.execPath, [tsc, '--noEmit', '-p', 'tsconfig.json'], { cwd: root, encoding: 'utf8' });
  const rel = posix(path.relative(root, testDir));
  const out: Record<string, string[]> = {};
  for (const line of (r.stdout ?? '').split('\n')) {
    const m = line.match(/^(.+?\.ts)\((\d+),(\d+)\): error (.*)$/);
    if (!m || !posix(m[1]).startsWith(rel + '/')) continue;
    (out[path.basename(m[1])] ??= []).push(`line ${m[2]}: ${m[4].trim()}`);
  }
  return out;
}
