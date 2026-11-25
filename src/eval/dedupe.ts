import path from 'node:path';
import type { TestResult } from '../run/playwright.js';

/**
 * Failure signature = where it failed + a normalised first lines of the error, with numbers, quoted values and
 * file locations removed. Failing tests with the same signature are treated as one root cause candidate.
 * It is deliberately conservative: failures in different spec files (different endpoints/scenarios) never merge.
 */
export function failureSignature(r: Pick<TestResult, 'file' | 'error' | 'status'>): string {
  const msg = (r.error ?? r.status)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(' ')
    .replace(/\b[\w./\\-]+\.(ts|js):\d+(:\d+)?/g, '')
    .replace(/"[^"]*"|'[^']*'|`[^`]*`/g, '"…"')
    .replace(/\d+/g, '#')
    .replace(/\s+/g, ' ')
    .slice(0, 160);
  return `${path.basename(r.file)} | ${msg}`;
}

export function clusterFailures(rs: TestResult[]): { signature: string; tests: string[] }[] {
  const map = new Map<string, string[]>();
  for (const r of rs) {
    const s = failureSignature(r);
    map.set(s, [...(map.get(s) ?? []), r.title]);
  }
  return [...map].map(([signature, tests]) => ({ signature, tests }));
}
