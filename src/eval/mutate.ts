import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Source-level mutation of the benchmark app's server code. Unlike the hand-seeded bugs (B1..B7),
 * mutants are produced mechanically, so the "bugs found" number does not depend on which bugs the
 * author thought of.
 *
 * Scope: only lines between the "// ---- API ----" marker and the entry-point guard are mutated,
 * and lines that carry a seeded-bug hook (has('B..')) are skipped (their branches are dead code
 * on the clean app, so mutating them would only create equivalent mutants).
 * Equivalent mutants cannot be detected automatically, so the mutation score is a LOWER bound.
 */

export interface Mutant {
  id: string;
  operator: string;
  line: number; // 1-based
  original: string;
  mutated: string;
  file: string; // path of the generated mutant server script
}

const STATUS_SWAP: Record<string, string> = { '200': '201', '201': '200', '204': '200', '400': '404', '404': '400', '500': '400' };

type Op = { name: string; apply: (line: string) => string[] };

/** True when position `idx` of `line` lies inside a '...', "..." or `...` literal (mutating text there changes nothing). */
function inString(line: string, idx: number): boolean {
  let q: string | null = null;
  for (let i = 0; i < idx; i++) {
    const c = line[i];
    if (q) {
      if (c === '\\') i++;
      else if (c === q) q = null;
    } else if (c === "'" || c === '"' || c === '`') q = c;
  }
  return q !== null;
}

function replaceEach(line: string, re: RegExp, to: (m: RegExpExecArray) => string | null): string[] {
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  while ((m = r.exec(line))) {
    if (inString(line, m.index)) continue;
    const rep = to(m);
    if (rep !== null && rep !== m[0]) out.push(line.slice(0, m.index) + rep + line.slice(m.index + m[0].length));
  }
  return out;
}

const OPS: Op[] = [
  {
    name: 'ROR', // relational operator replacement
    apply: (l) => replaceEach(l, /(?<=\s)(<=|>=|<|>)(?=\s)/g, (m) => ({ '<': '<=', '<=': '<', '>': '>=', '>=': '>' } as Record<string, string>)[m[1]]),
  },
  { name: 'EQ', apply: (l) => replaceEach(l, /(===|!==)/g, (m) => (m[1] === '===' ? '!==' : '===')) },
  { name: 'LOGIC', apply: (l) => replaceEach(l, /(&&|\|\|)/g, (m) => (m[1] === '&&' ? '||' : '&&')) },
  { name: 'STATUS', apply: (l) => replaceEach(l, /\.status\((\d{3})\)/g, (m) => (STATUS_SWAP[m[1]] ? `.status(${STATUS_SWAP[m[1]]})` : null)) },
  {
    name: 'CONST+',
    apply: (l) => replaceEach(l, /(?<![\w.'"`$])(\d+)(?![\w.'"`])/g, (m) => (/\.status\($/.test(l.slice(0, m.index)) ? null : String(Number(m[1]) + 1))),
  },
  {
    name: 'CONST-',
    apply: (l) => replaceEach(l, /(?<![\w.'"`$])(\d+)(?![\w.'"`])/g, (m) => (/\.status\($/.test(l.slice(0, m.index)) || Number(m[1]) < 1 ? null : String(Number(m[1]) - 1))),
  },
  { name: 'NEG', apply: (l) => replaceEach(l, /!(?!=)(?=[\w(])/g, () => '') },
  {
    name: 'STMT-DEL', // remove a guard clause or a state-changing statement (never a response, which would hang)
    apply: (l) => (/^\s*(if \(.*\) return\b.*;|books\.(push|splice)\(.*\);|Object\.assign\(.*\);)\s*$/.test(l) ? [l.replace(/\S.*$/, '/* removed */')] : []),
  },
];

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateMutants(srcFile: string, outDir: string, o: { max?: number; seed?: number } = {}): Mutant[] {
  const lines = readFileSync(srcFile, 'utf8').split('\n');
  const start = lines.findIndex((l) => l.includes('// ---- API ----'));
  const end = lines.findIndex((l) => l.includes('const isMain'));
  if (start < 0 || end < 0) throw new Error('mutation markers ("// ---- API ----" / "const isMain") not found in ' + srcFile);

  const all: Omit<Mutant, 'file'>[] = [];
  const perLine = new Map<number, number>();
  for (let i = start + 1; i < end; i++) {
    const line = lines[i];
    if (/^\s*(\/\/|\/\*|\*)/.test(line) || /has\('[A-Za-z]\d+'\)/.test(line)) continue;
    for (const op of OPS) {
      for (const mutated of op.apply(line)) {
        const k = (perLine.get(i) ?? 0) + 1;
        perLine.set(i, k);
        all.push({ id: `L${i + 1}-${k}`, operator: op.name, line: i + 1, original: line.trim(), mutated: mutated.trim() });
      }
    }
  }

  // reproducible sample
  const rnd = mulberry32(o.seed ?? 1);
  const shuffled = [...all].sort(() => rnd() - 0.5);
  const chosen = (o.max && o.max < all.length ? shuffled.slice(0, o.max) : all).sort((a, b) => a.line - b.line || a.id.localeCompare(b.id));

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const original = lines;
  return chosen.map((m) => {
    const copy = [...original];
    // re-derive the mutated full line from the trimmed form, keeping indentation
    const indent = original[m.line - 1].match(/^\s*/)![0];
    copy[m.line - 1] = indent + m.mutated;
    const file = path.join(outDir, `server.${m.id}.ts`);
    writeFileSync(file, copy.join('\n'));
    return { ...m, file };
  });
}

// ---------------------------------------------------------------------------------------------
// In-place mutation of third-party TypeScript apps (several files, no instrumentation markers).
// ---------------------------------------------------------------------------------------------
import { createRequire } from 'node:module';
import { readdirSync, statSync } from 'node:fs';

export interface InPlaceMutant {
  id: string;
  operator: string;
  file: string; // absolute path of the source file
  line: number;
  original: string;
  mutated: string;
  originalContent: string;
  content: string; // whole file with the mutation applied
}

// esbuild (a dependency of tsx) parses TypeScript quickly; used to discard mutants that do not even parse
const esbuild = createRequire(import.meta.url)('esbuild') as typeof import('esbuild');

const HTTP_EX = /HttpException\(/;
const EX_SWAP: Record<string, string> = { '400': '404', '401': '403', '403': '404', '404': '400', '422': '400' };

const OPS_TS: Op[] = [
  // base operators, but never on exception-status lines (STATUS-EX handles those)
  ...OPS.map((op) => ({ name: op.name, apply: (l: string) => (HTTP_EX.test(l) ? [] : op.apply(l)) })),
  { name: 'STATUS-EX', apply: (l) => replaceEach(l, /HttpException\((\d{3})/g, (m) => (EX_SWAP[m[1]] ? `HttpException(${EX_SWAP[m[1]]}` : null)) },
  { name: 'THROW-DEL', apply: (l) => (/^\s*throw new HttpException\(.*\);\s*$/.test(l) ? [l.replace(/\S.*$/, '/* removed */')] : []) },
];

function listTs(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) listTs(p, out);
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts') && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

const syntaxOk = (code: string) => {
  try {
    esbuild.transformSync(code, { loader: 'ts' });
    return true;
  } catch {
    return false;
  }
};

export function generateInPlaceMutants(root: string, paths: string[], o: { max?: number; seed?: number } = {}): { mutants: InPlaceMutant[]; syntaxInvalid: number } {
  const files = paths.flatMap((p) => listTs(path.join(root, p))).sort();
  const all: InPlaceMutant[] = [];
  let syntaxInvalid = 0;
  for (const file of files) {
    const originalContent = readFileSync(file, 'utf8');
    // third-party files may use CRLF; the regex `.` does not match \r, so split on the file's own line ending
    const eol = originalContent.includes('\r\n') ? '\r\n' : '\n';
    const lines = originalContent.split(eol);
    const short = path.relative(root, file).replace(/\\/g, '/').replace(/^.*routes\/api\//, '').replace(/\.ts$/, '').replace(/[^\w]+/g, '_');
    const perLine = new Map<number, number>();
    lines.forEach((line, i) => {
      const t = line.trim();
      if (!t || /^(\/\/|\/\*|\*|import\b|export\b.*\bfrom\b|[}\])]+;?,?$)/.test(t)) return;
      for (const op of OPS_TS) {
        for (const mutated of op.apply(line)) {
          const copy = [...lines];
          copy[i] = mutated;
          const content = copy.join(eol);
          if (!syntaxOk(content)) { syntaxInvalid++; continue; }
          const k = (perLine.get(i) ?? 0) + 1;
          perLine.set(i, k);
          all.push({ id: `${short}:L${i + 1}-${k}`, operator: op.name, file, line: i + 1, original: t, mutated: mutated.trim(), originalContent, content });
        }
      }
    });
  }
  const rnd = mulberry32(o.seed ?? 1);
  const shuffled = [...all].sort(() => rnd() - 0.5);
  const chosen = o.max && o.max < all.length ? shuffled.slice(0, o.max) : all;
  return { mutants: chosen.sort((a, b) => a.id.localeCompare(b.id)), syntaxInvalid };
}
