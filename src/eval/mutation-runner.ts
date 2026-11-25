import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { startable, type AppProfile } from '../ingest/ui-snapshot.js';
import { generateInPlaceMutants, generateMutants } from './mutate.js';

const root = process.cwd();
const posix = (p: string) => p.replace(/\\/g, '/');

export interface MutationOutcome {
  sampled: number;
  stillborn: number;
  valid: number;
  killed: number;
  score: number;
  seed: number;
  survived: { id: string; operator: string; line: number; change: string }[];
  killedBy: Record<string, string>;
}

/** What a mutant run reports: the title/signature of something that detected it, or null if it survived. */
export type KillCheck = (variant: { serverScript?: string }) => Promise<string | null> | string | null;

/**
 * Runs `check` against every sampled mutant of the app and aggregates the mutation score.
 * - script apps (Bookshelf, Shop): each mutant is a full copy of the server script.
 * - apps with `mutate` in their profile (third-party, e.g. RealWorld): the source file is rewritten IN PLACE
 *   for the duration of one run and restored afterwards; the clone is also reset from git before and after,
 *   so an interrupted run cannot leave a mutated source behind.
 */
export async function runMutation(app: string, profile: AppProfile, o: { max: number; seed: number }, check: KillCheck): Promise<MutationOutcome> {
  const survived: MutationOutcome['survived'] = [];
  const killedBy: Record<string, string> = {};
  let stillborn = 0;
  let killed = 0;
  let sampled = 0;

  if (profile.mutate) {
    const [cmd, ...args] = profile.mutate.restore;
    const restore = () => spawnSync(cmd, args, { cwd: root, stdio: 'ignore' });
    restore();
    const { mutants } = generateInPlaceMutants(path.join(root, profile.mutate.dir), profile.mutate.paths, o);
    sampled = mutants.length;
    // candidates that do not even parse are discarded before sampling (they are not counted as mutants)
    try {
      for (const m of mutants) {
        writeFileSync(m.file, m.content);
        try {
          if (!(await startable(profile))) { stillborn++; continue; }
          const k = await check({});
          if (k) { killed++; killedBy[m.id] = k; }
          else survived.push({ id: m.id, operator: m.operator, line: m.line, change: `${m.original}   =>   ${m.mutated}` });
        } finally {
          writeFileSync(m.file, m.originalContent);
        }
      }
    } finally {
      restore();
    }
  } else {
    const script = profile.start?.script;
    if (!script) throw new Error(`app "${app}" has neither start.script nor mutate config`);
    const ms = generateMutants(path.join(root, script), path.join(root, 'benchmarks', app, '.mutants'), o);
    sampled = ms.length;
    for (const m of ms) {
      const rel = posix(path.relative(root, m.file));
      if (!(await startable(profile, rel))) { stillborn++; continue; }
      const k = await check({ serverScript: rel });
      if (k) { killed++; killedBy[m.id] = k; }
      else survived.push({ id: m.id, operator: m.operator, line: m.line, change: `${m.original}   =>   ${m.mutated}` });
    }
  }
  const valid = sampled - stillborn;
  return { sampled, stillborn, valid, killed, score: valid ? killed / valid : 0, seed: o.seed, survived, killedBy };
}
