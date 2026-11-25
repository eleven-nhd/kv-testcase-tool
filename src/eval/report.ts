import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const reportsDir = path.join(process.cwd(), 'reports');

interface Run { dir: string; s: any }

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs: number[]) => (xs.length < 2 ? 0 : Math.sqrt(xs.reduce((a, x) => a + (x - mean(xs)) ** 2, 0) / (xs.length - 1)));

function cell(xs: (number | null | undefined)[], pct = true): string {
  const v = xs.filter((x): x is number => typeof x === 'number');
  if (!v.length) return '–';
  const f = (x: number) => (pct ? (x * 100).toFixed(1) + '%' : x.toFixed(0));
  return v.length === 1 ? f(v[0]) : `${f(mean(v))} ± ${f(sd(v))}`;
}

function loadRuns(): Run[] {
  if (!existsSync(reportsDir)) return [];
  return readdirSync(reportsDir)
    .filter((d) => existsSync(path.join(reportsDir, d, 'summary.json')))
    .map((d) => ({ dir: d, s: JSON.parse(readFileSync(path.join(reportsDir, d, 'summary.json'), 'utf8')) }));
}

/**
 * Aggregates every reports/<run>/summary.json into reports/comparison.md (+ .csv).
 * Runs sharing a label (e.g. several samples of "hybrid-repair2" with different --salt) are averaged: mean ± sample sd.
 * Runs made with the mock provider are listed separately and never mixed into the results table.
 */
export async function writeReport(): Promise<void> {
  const runs = loadRuns();
  const mock = runs.filter((r) => r.s.generation?.WARNING);
  // a generation that stopped early (quota, outage) is not the configuration it is labelled as
  const incomplete = runs.filter((r) => r.s.generation?.incomplete);
  const real = runs.filter((r) => !r.s.generation?.WARNING && !r.s.generation?.incomplete);

  const groups = new Map<string, Run[]>();
  for (const r of real) groups.set(`${r.s.app}/${r.s.layer}/${r.s.label}`, [...(groups.get(`${r.s.app}/${r.s.layer}/${r.s.label}`) ?? []), r]);

  const head = ['config (app/layer/label)', 'n', 'tests', 'compile', 'executable', 'pass (clean)', 'stable pass', 'bugs found', 'mutation score', 'LLM tokens in/out', 'repair: first → last pass'];
  const rows: string[][] = [];
  for (const [key, rs] of [...groups].sort()) {
    const S = rs.map((r) => r.s);
    const tokens = S.map((s) => s.generation?.llm).filter(Boolean);
    const rep = S.map((s) => s.generation?.repair).filter((x: any[] | null) => x && x.length);
    rows.push([
      key,
      String(rs.length),
      cell(S.map((s) => s.tests), false),
      cell(S.map((s) => s.compile.rate)),
      cell(S.map((s) => s.metrics.executableRate)),
      cell(S.map((s) => s.metrics.passRate)),
      cell(S.map((s) => s.metrics.stablePassRate)),
      `${cell(S.map((s) => s.metrics.bugsDetected), false)} / ${S[0].metrics.bugsTotal}`,
      cell(S.map((s) => s.metrics.mutationScore)),
      tokens.length ? `${cell(tokens.map((t: any) => t.promptTokens), false)} / ${cell(tokens.map((t: any) => t.outputTokens), false)}` : '–',
      rep.length ? `${cell(rep.map((r: any[]) => r[0].passed / Math.max(1, r[0].llmTests)))} → ${cell(rep.map((r: any[]) => r.at(-1).passed / Math.max(1, r.at(-1).llmTests)))}` : '–',
    ]);
  }

  const md: string[] = [
    '# Experiment comparison',
    '',
    `Generated ${new Date().toISOString()} from ${real.length} run(s)` + (mock.length ? ` (${mock.length} mock run(s) excluded)` : '') + '.',
    '',
    '- **compile**: spec files without tsc errors. **executable**: tests that run to an assertion on the clean app (pass or assertion failure; no script error/timeout).',
    '- **bugs found**: seeded bugs (bugs.json) caught by a test that passes on the clean app. **mutation score**: killed / valid automatic mutants (lower bound; equivalent mutants count as survivors).',
    '- Cells with `±` are mean ± sample sd over `n` runs; with n = 1 there is no variance estimate.',
    '',
    `| ${head.join(' | ')} |`,
    `|${head.map(() => '---').join('|')}|`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ];

  // which seeded bugs does each config catch (union over its runs)
  const bugIds = [...new Set(real.flatMap((r) => r.s.perBug.map((b: any) => b.id)))].sort();
  if (bugIds.length) {
    md.push('', '## Seeded bugs caught (share of runs)', '', `| config | ${bugIds.join(' | ')} |`, `|---|${bugIds.map(() => '---').join('|')}|`);
    for (const [key, rs] of [...groups].sort()) {
      const cells = bugIds.map((id) => {
        const rel = rs.filter((r) => r.s.perBug.some((b: any) => b.id === id));
        return rel.length ? `${rel.filter((r) => r.s.perBug.find((b: any) => b.id === id).detected).length}/${rel.length}` : '·';
      });
      md.push(`| ${key} | ${cells.join(' | ')} |`);
    }
  }

  // surviving mutants, merged
  const surv = new Map<string, number>();
  let mutRuns = 0;
  for (const r of real) if (r.s.mutation) { mutRuns++; for (const x of r.s.mutation.survived) surv.set(`${x.id} [${x.operator}] ${x.change}`, (surv.get(`${x.id} [${x.operator}] ${x.change}`) ?? 0) + 1); }
  if (surv.size) {
    md.push('', '## Mutants that survived (candidates for missing tests or equivalent mutants)', '');
    for (const [k, n] of [...surv].sort((a, b) => b[1] - a[1]).slice(0, 25)) md.push(`- ${k}  _(survived in ${n}/${mutRuns} mutation run(s))_`);
  }

  if (incomplete.length) md.push('', '## Excluded: incomplete generations (stopped early)', '', ...incomplete.map((r) => `- ${r.dir}: ${String(r.s.generation.incomplete).slice(0, 120)}`));
  if (mock.length) md.push('', '## Excluded: mock-provider runs (plumbing tests only)', '', ...mock.map((r) => `- ${r.dir}`));

  writeFileSync(path.join(reportsDir, 'comparison.md'), md.join('\n') + '\n');
  writeFileSync(path.join(reportsDir, 'comparison.csv'), [head.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n') + '\n');
  console.log(md.join('\n'));
  console.log(`\nwritten: reports/comparison.md, reports/comparison.csv`);
}
