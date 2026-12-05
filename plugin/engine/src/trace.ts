// Truy nguồn kỳ vọng: mỗi then[].source của plan và mỗi "// spec:" của assertion được đối chiếu với wiki,
// pbi.md và đặc tả. Chỉ báo cáo: không loại test, không đổi số đo nào. "Hợp lệ" là truy được, không phải đúng nội dung.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { EXECUTABLE } from './classify.ts';
import { configPathOf, InputError, pbiDir, readConfigFile, readSuite, type Suite } from './common.ts';
import { evaluate, readJson, results, verifySeals } from './evaluate.ts';
import { analyzeSuite } from './guard.ts';
import { latestRun } from './run.ts';
import { checkWiki, CODE, readWiki, wikiDirOf, type Wiki } from './wiki.ts';

export const MEANING = '"Hợp lệ" chỉ nghĩa là TRUY ĐƯỢC (mã tồn tại và được phép làm kỳ vọng), KHÔNG chứng minh '
  + 'kỳ vọng đúng với nội dung nguồn. Người đọc phải đối chiếu câu quy tắc và câu trích.';

export type Verdict = 'valid' | 'missing' | 'unknown_code' | 'not_allowed' | 'scenario_only' | 'no_code';

const VERDICTS: Record<Verdict, string> = {
  valid: 'hợp lệ (truy được)',
  missing: 'thiếu chú thích nguồn',
  unknown_code: 'mã không tồn tại',
  not_allowed: 'chỉ dựa mục không được làm kỳ vọng',
  scenario_only: 'chỉ dẫn mã kịch bản',
  no_code: 'không có mã nào',
};

interface Operation { id: string; method: string; path: string; text: string }

export interface Spec {
  loaded: boolean;
  operations: Operation[];
  schemas: Map<string, string>;
  prefixes: string[]; // tiền tố đường dẫn trong servers, basePath, apiBase
}

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
const unquote = (s: string) => s.trim().replace(/^(['"])(.*)\1$/, '$2');

/** Đọc YAML dạng khối vừa đủ để lấy paths, operationId, tên schema; không phải trình đọc YAML đầy đủ. */
function readYaml(text: string): Omit<Spec, 'loaded' | 'prefixes'> & { servers: string[] } {
  const stack: { indent: number; key: string }[] = [];
  const operations = new Map<string, Operation>();
  const schemas = new Map<string, string>();
  const servers: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const url = /^\s*-?\s*url:\s*(\S+)/.exec(line)?.[1];
    if (url && stack[0]?.key === 'servers') servers.push(unquote(url));
    const found = /^( *)("[^"]*"|'[^']*'|[^\s#'"-][^:]*?):(?:\s+(.*))?$/.exec(line);
    if (!found) continue;
    const indent = found[1]!.length;
    while (stack.length && stack.at(-1)!.indent >= indent) stack.pop();
    stack.push({ indent, key: unquote(found[2]!) });
    const keys = stack.map((s) => s.key);
    if (keys[0] === 'paths' && keys.length >= 3 && METHODS.includes(keys[2]!)) {
      const at = `${keys[2]} ${keys[1]}`;
      const op = operations.get(at) ?? { id: '', method: keys[2]!.toUpperCase(), path: keys[1]!, text: '' };
      operations.set(at, op);
      if (keys.length === 4 && keys[3] === 'operationId') op.id = unquote(found[3] ?? '');
      if (keys.length === 4 && (keys[3] === 'summary' || keys[3] === 'description')) {
        op.text = [op.text, unquote(found[3] ?? '').replace(/^[|>][-+]?$/, '')].filter(Boolean).join('. ');
      }
    }
    if ((keys.length === 3 && keys[0] === 'components' && keys[1] === 'schemas')
      || (keys.length === 2 && keys[0] === 'definitions')) schemas.set(keys.at(-1)!, '');
  }
  return { operations: [...operations.values()], schemas, servers };
}

export function readSpec(project: string): Spec {
  const config = readConfigFile(configPathOf(project));
  const declared = config.inputs?.openapi;
  const empty: Spec = { loaded: false, operations: [], schemas: new Map(), prefixes: [] };
  if (!declared) return empty;
  const path = resolve(project, String(declared));
  if (!existsSync(path)) throw new InputError(`Không có đặc tả khai báo ở inputs.openapi: ${path}`);
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  let parsed: ReturnType<typeof readYaml>;
  if (text.trimStart().startsWith('{')) {
    const doc = readJson(path);
    parsed = {
      operations: Object.entries<any>(doc.paths ?? {}).flatMap(([p, item]) => Object.entries<any>(item ?? {})
        .filter(([method]) => METHODS.includes(method)).map(([method, op]) => ({
          id: String(op?.operationId ?? ''), method: method.toUpperCase(), path: p,
          text: [op?.summary, op?.description].filter(Boolean).join('. '),
        }))),
      schemas: new Map(Object.entries<any>(doc.components?.schemas ?? doc.definitions ?? {})
        .map(([name, s]) => [name, String(s?.description ?? '')])),
      servers: [...(doc.servers ?? []).map((s: any) => String(s?.url ?? '')), String(doc.basePath ?? '')],
    };
  } else parsed = readYaml(text);
  const prefixes = [...parsed.servers, String(config.apiBase ?? '')]
    .map((u) => u.replace(/^[a-z]+:\/\/[^/]+/i, '').replace(/\/+$/, '')).filter((u) => u.startsWith('/'));
  return { loaded: parsed.operations.length > 0, operations: parsed.operations, schemas: parsed.schemas, prefixes };
}

function findEndpoint(spec: Spec, method: string, raw: string): Operation | undefined {
  const path = raw.split(/[?#]/)[0]!.replace(/[.,:)\]]+$/, '').replace(/(.)\/+$/, '$1');
  const tries = [path, ...spec.prefixes.filter((p) => path.startsWith(`${p}/`)).map((p) => path.slice(p.length))];
  const matches = (template: string, ref: string) => {
    const a = template.replace(/(.)\/+$/, '$1').split('/');
    const b = ref.split('/');
    return a.length === b.length && a.every((part, i) => /^\{.*\}$/.test(part) ? b[i] !== '' : part === b[i]);
  };
  const same = spec.operations.filter((o) => o.method === method);
  return tries.map((t) => same.find((o) => o.path === t)).find(Boolean)
    ?? tries.map((t) => same.find((o) => matches(o.path, t))).find(Boolean);
}

interface PbiScope { acs: Map<string, string>; rules: string[] }

/** AC của PBI (dòng định nghĩa và phần thụt vào) và các mã quy tắc nêu trong đó. */
export function readPbi(text: string): PbiScope {
  const lines = text.split(/\r?\n/);
  const start = /^\s*(?:[-*+]\s+|\d+[.)]\s+|#+\s+|\|\s*)?(?:\*\*)?(AC\d+)\b/;
  const acs = new Map<string, string>();
  lines.forEach((line, i) => {
    const id = start.exec(line)?.[1];
    if (!id || acs.has(id)) return;
    const heading = /^\s*#/.test(line);
    let end = i + 1;
    while (end < lines.length && !start.test(lines[end]!) && !/^\s*#/.test(lines[end]!)
      && (heading || /^\s+\S/.test(lines[end]!))) end++;
    acs.set(id, lines.slice(i, end).join(' ').replace(/\s+/g, ' ').trim().replace(/^[-*+#|]+\s*/, ''));
  });
  if (!acs.size) for (const id of text.match(/\bAC\d+\b/g) ?? []) acs.set(id, '');
  return { acs, rules: [...new Set([...acs.values()].flatMap((t) => t.match(CODE) ?? []))] };
}

interface Sources { wiki: Wiki; spec: Spec; pbi: PbiScope; scenarioFiles: string[]; quoteNotes: Map<string, string> }

export interface Judged {
  verdict: Verdict;
  rules: string[]; // quy tắc [Tài liệu] được dẫn
  acs: string[];
  refs: string[]; // operationId, endpoint, schema được dẫn
  unknown: string[];
  notAllowed: string[]; // mã wiki không được làm kỳ vọng, kể cả khi đi kèm nguồn hợp lệ
  outOfScope: string[]; // quy tắc [Tài liệu] không nêu trong AC nào của PBI
  quotes: { ref: string; text: string }[];
}

const unique = <T>(list: T[]) => [...new Set(list)];
const schemaText = (description: string) => `[đặc tả] ${description || '(schema không có mô tả: mở file đặc tả để đối chiếu)'}`;

/** Phân loại một chuỗi nguồn, dạng chuẩn "MÃ-QUY-TẮC; AC; operationId". */
export function judge(source: string, s: Sources): Judged {
  const out: Judged = {
    verdict: 'missing', rules: [], acs: [], refs: [], unknown: [], notAllowed: [], outOfScope: [], quotes: [],
  };
  if (!source.trim()) return out;
  const scenarios: string[] = [];
  const prefixes = new Set([...s.wiki.rules.keys()].map((c) => c.split('-')[0]));
  const quote = (ref: string, text: string) => {
    if (!out.quotes.some((q) => q.ref === ref)) out.quotes.push({ ref, text });
  };
  const code = (id: string) => {
    const rule = s.wiki.rules.get(id);
    if (!rule) {
      // Chữ giống mã nhưng khác hẳn kiểu mã của wiki (ví dụ UTF-8) thì bỏ qua.
      if (prefixes.has(id.split('-')[0]) || /-R\d+$/.test(id)) out.unknown.push(id);
      return;
    }
    const quoted = rule.quotes.map((q) => `«${q.replace(/\s+/g, ' ')}»`).join(' ');
    const note = s.quoteNotes.get(id);
    const doubt = note ? ` (CHÚ Ý: ${note})` : '';
    quote(id, `[${rule.label || 'không nhãn'}] ${rule.text}${quoted ? ` ${quoted}` : ''}${doubt}`);
    if (rule.kind === 'documented') {
      out.rules.push(id);
      if (s.pbi.rules.length && !s.pbi.rules.includes(id)) out.outOfScope.push(id);
    } else if (rule.kind === 'unlabeled' && s.scenarioFiles.includes(resolve(s.wiki.dir, rule.file))) scenarios.push(id);
    else if (rule.kind === 'unlabeled' && /^\[?(api|ui)\b/i.test(rule.label)) scenarios.push(id);
    else out.notAllowed.push(id);
  };
  for (const raw of source.split(/[;,]/)) {
    let part = raw.trim();
    part = part.replace(/\b(GET|PUT|POST|DELETE|OPTIONS|HEAD|PATCH|TRACE)\s+(\/[^\s;]*)/g, (all, method: string, path: string) => {
      if (!s.spec.loaded) return ' ';
      const op = findEndpoint(s.spec, method, path);
      const ref = `${method} ${path}`;
      if (!op) out.unknown.push(ref);
      else {
        out.refs.push(ref);
        quote(ref, `[đặc tả] ${op.id} ${op.text}`.trim());
      }
      return ' ';
    });
    part = part.replace(/\bschema\s+([A-Za-z_][\w.-]*\w)/g, (all, name: string) => {
      if (!s.spec.loaded) return ' ';
      const description = s.spec.schemas.get(name);
      if (description === undefined) out.unknown.push(`schema ${name}`);
      else {
        out.refs.push(`schema ${name}`);
        quote(`schema ${name}`, schemaText(description));
      }
      return ' ';
    });
    part = part.replace(CODE, (id) => {
      code(id);
      return ' ';
    });
    part = part.replace(/\bAC\d+\b/g, (id) => {
      const text = s.pbi.acs.get(id);
      if (text === undefined) out.unknown.push(id);
      else {
        out.acs.push(id);
        quote(id, `[PBI] ${text}`.trim());
      }
      return ' ';
    });
    if (!s.spec.loaded) continue;
    const words = part.split(/[\s()[\]`'"]+/).map((w) => w.replace(/[.:]+$/, '')).filter(Boolean);
    const alone = words.filter((w) => !/^\d+$/.test(w)).length === 1; // bỏ qua mã status đi kèm
    for (const word of words) {
      const op = s.spec.operations.find((o) => o.id === word);
      const schema = s.spec.schemas.get(word);
      if (op) {
        out.refs.push(word);
        quote(word, `[đặc tả] ${op.method} ${op.path} ${op.text}`.trim());
      } else if (schema !== undefined && alone) {
        out.refs.push(`schema ${word}`);
        quote(`schema ${word}`, schemaText(schema));
      } else if (alone && /^[a-z][A-Za-z0-9]*(?:[-_][A-Za-z0-9]+)+$|^[a-z]+[A-Z][A-Za-z0-9]*$/.test(word)) {
        out.unknown.push(word); // đứng một mình, dạng operationId, mà đặc tả không có
      }
    }
  }
  for (const key of ['rules', 'acs', 'refs', 'unknown', 'notAllowed', 'outOfScope'] as const) out[key] = unique(out[key]);
  out.verdict = out.unknown.length ? 'unknown_code'
    : out.rules.length || out.acs.length || out.refs.length ? 'valid'
    : out.notAllowed.length ? 'not_allowed'
    : scenarios.length ? 'scenario_only' : 'no_code';
  return out;
}

export interface Row extends Judged {
  tcId: string;
  where: string;
  statement: string; // assertion hoặc kỳ vọng
  source: string;
}

function planRows(dir: string, s: Sources): Row[] | null {
  const path = join(dir, 'plan.json');
  if (!existsSync(path)) return null;
  const cases = readJson(path)?.cases;
  if (!Array.isArray(cases)) throw new InputError(`${path} phải có dạng {"cases":[...]}`);
  return cases.flatMap((c: any, n: number) => {
    const tcId = String(c?.tcId ?? `cases[${n}]`);
    const row = (where: string, statement: string, source: string): Row => ({ tcId, where, statement, source, ...judge(source, s) });
    if (!Array.isArray(c?.then) || !c.then.length) return [row('plan.json', '(ca không có then[])', '')];
    return c.then.map((t: any, i: number) => row(`plan.json then[${i}]`,
      String(t?.expect ?? (typeof t === 'string' ? t : '')), [t?.source ?? []].flat().join('; ')));
  });
}

function testRows(suite: Suite, pbi: string, s: Sources): Row[] {
  return analyzeSuite(suite.files, { pbi, allowedHosts: [] }).flatMap((r) => r.tests.flatMap((t) => t.assertions.map((a) => ({
    tcId: t.tcId ?? t.title, where: `${t.file}:${a.line}`,
    statement: `${a.subject}.${a.negated ? 'not.' : ''}${a.matcher}(${a.expected})`,
    source: a.spec, ...judge(a.spec, s),
  }))));
}

function summarize(rows: Row[]) {
  const counts = Object.fromEntries(Object.keys(VERDICTS).map((v) => [v, rows.filter((r) => r.verdict === v).length]));
  return {
    total: rows.length, counts: counts as Record<Verdict, number>,
    outOfScopeRules: unique(rows.flatMap((r) => r.outOfScope)).sort(),
    validWithDisallowedExtra: rows.filter((r) => r.verdict === 'valid' && r.notAllowed.length).length,
  };
}

/** AC và quy tắc trong phạm vi PBI mà các dòng đã cho chưa dẫn tới. AC được tính khi dẫn thẳng hoặc qua quy tắc của nó. */
function uncovered(rows: Row[], pbi: PbiScope, documented: string[]) {
  const rules = new Set(rows.flatMap((r) => r.rules));
  const acs = new Set(rows.flatMap((r) => r.acs));
  return {
    acs: [...pbi.acs].filter(([id, text]) => !acs.has(id) && !(text.match(CODE) ?? []).some((c) => rules.has(c))).map(([id]) => id),
    rules: documented.filter((c) => !rules.has(c)).sort(),
  };
}

/** Test chạy được ở lần đầy đủ đầu tiên trên bản đóng băng gốc, và assertion của chính bản đó. */
function executableRows(dir: string, runId: string, pbi: string, s: Sources) {
  const runDir = join(dir, 'runs', runId);
  verifySeals(runDir);
  const ev = evaluate(runDir);
  if (!ev.baseline) return null;
  const ok = new Set(results(ev, ev.baseline, 'suite').filter((t) => EXECUTABLE.has(t.class)).map((t) => t.tcId ?? t.title));
  return { tests: ok.size, rows: testRows(ev.ctx.original, pbi, s).filter((r) => ok.has(r.tcId)) };
}

const escape = (v: string) => v.replace(/\r?\n/g, ' ').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('|', '\\|').trim();

function rowTable(rows: Row[], statement: string): string {
  if (!rows.length) return '_Không có._';
  const lines = rows.map((r) => {
    const notes = [
      r.unknown.length ? `không tồn tại: ${r.unknown.join(', ')}` : '',
      r.notAllowed.length ? `không được làm kỳ vọng: ${r.notAllowed.join(', ')}` : '',
      r.outOfScope.length ? `ngoài phạm vi AC: ${r.outOfScope.join(', ')}` : '',
    ].filter(Boolean);
    const cells = [
      escape(r.tcId), escape(r.where), escape(r.statement), escape(r.source) || '_(không có)_',
      r.quotes.map((q) => `**${escape(q.ref)}** ${escape(q.text)}`).join('<br>'),
      [VERDICTS[r.verdict], ...notes.map(escape)].join('<br>'), '',
    ];
    return `| ${cells.join(' | ')} |`;
  });
  return [`| TC-ID | Vị trí | ${statement} | Mã đã dẫn | Câu quy tắc và câu trích | Phân loại (máy) | Chấm tay |`,
    '|---|---|---|---|---|---|---|', ...lines].join('\n');
}

export function trace(project: string, pbi: string, runId?: string) {
  const wikiDir = wikiDirOf(project);
  if (!wikiDir) return null;
  const dir = pbiDir(project, pbi);
  const pbiPath = join(dir, 'pbi.md');
  if (!existsSync(pbiPath)) throw new InputError(`Không có ${pbiPath}`);
  const wiki = readWiki(wikiDir);
  const check = checkWiki(wiki);
  const config = readConfigFile(configPathOf(project));
  const scenarioFiles = [config.inputs?.scenarios ?? []].flat().flatMap((p: string) => {
    const path = resolve(project, p);
    if (!existsSync(path)) return [];
    return statSync(path).isDirectory() ? readdirSync(path).map((n) => join(path, n)) : [path];
  });
  const s: Sources = {
    wiki, spec: readSpec(project), pbi: readPbi(readFileSync(pbiPath, 'utf8')), scenarioFiles,
    quoteNotes: new Map(check.findings.filter((f) => f.code && f.type !== 'duplicate_code').map((f) => [f.code!,
      f.type === 'missing_source' ? 'chưa kiểm được câu trích vì thiếu file nguồn' : 'lệnh wiki báo lỗi nguồn hoặc câu trích của mục này'])),
  };

  const warnings: string[] = [];
  if (runId !== undefined && (!/^[\w-]+$/.test(runId) || !existsSync(join(dir, 'runs', runId, 'freeze.json')))) {
    throw new InputError(`Không có lần đóng băng ${runId}`);
  }
  const plan = planRows(dir, s);
  const testsDir = runId ? join(dir, 'runs', runId, 'original') : join(dir, 'tests');
  const suite = existsSync(testsDir) ? readSuite(testsDir) : null;
  const tests = suite?.files.length ? testRows(suite, pbi, s) : null;
  if (!plan && !tests) throw new InputError(`Không có plan.json hay file test nào để kiểm trong ${dir}`);

  // Có lần chạy thì tính thêm phần được "test chạy được" dẫn tới.
  let run: { runId: string; tests: number; rows: Row[] } | null = null;
  const hasRun = existsSync(join(dir, 'runs')) && readdirSync(join(dir, 'runs'))
    .some((n) => existsSync(join(dir, 'runs', n, 'freeze.json')));
  if (hasRun) {
    const id = runId ?? latestRun(dir);
    try {
      const found = executableRows(dir, id, pbi, s);
      if (found) run = { runId: id, ...found };
      else warnings.push(`Lần ${id} chưa có lần chạy đầy đủ trên bản gốc: không tính được phần "test chạy được dẫn tới"`);
    } catch (error) {
      if (runId) throw error;
      warnings.push(`Không đọc được lần ${id}: ${(error as Error).message}`);
    }
  }

  const documented = s.pbi.rules.filter((c) => wiki.rules.get(c)?.kind === 'documented');
  const strangers = s.pbi.rules.filter((c) => !documented.includes(c));
  if (strangers.length) warnings.push(`pbi.md nêu trong AC mã không phải quy tắc [Tài liệu] của wiki: ${strangers.join(', ')}`);
  if (!s.pbi.rules.length) warnings.push('AC của PBI không nêu mã quy tắc nào: không xác định được quy tắc trong phạm vi');
  if (!wiki.definitions.some((r) => r.kind === 'documented')) warnings.push('Wiki không có mục nào dạng "- **XXX-Rnn** [Tài liệu]"');
  if (!s.spec.loaded) warnings.push('Không đọc được operation nào từ inputs.openapi: tham chiếu đặc tả không được kiểm, không tính là nguồn');
  if (check.findings.length) warnings.push(`Wiki có ${check.findings.length} phát hiện: chạy lệnh wiki để xem`);

  const coverage = {
    acsInScope: s.pbi.acs.size,
    rulesInScope: documented.length,
    notCitedByPlan: plan && uncovered(plan, s.pbi, documented),
    notCitedByAssertions: tests && uncovered(tests, s.pbi, documented),
    notCitedByExecutableTests: run && { runId: run.runId, executableTests: run.tests, ...uncovered(run.rows, s.pbi, documented) },
  };
  const testsSource = runId ? `runs/${runId}/original` : 'tests';
  const data = {
    pbi, reportFile: `qc/pbi/${pbi}/trace.md`, meaning: MEANING, testsSource: tests ? testsSource : null,
    plan: plan && summarize(plan), tests: tests && summarize(tests), coverage,
  };

  const list = (items: string[]) => items.length ? items.join(', ') : 'không có';
  const gap = (title: string, g: { acs: string[]; rules: string[] } | null) => g
    ? [`- ${title}`, `  - AC (${g.acs.length}/${coverage.acsInScope}): ${list(g.acs)}`,
      `  - Quy tắc (${g.rules.length}/${coverage.rulesInScope}): ${list(g.rules)}`]
    : [`- ${title}: không tính được (chưa có dữ liệu)`];
  const tally = (title: string, t: ReturnType<typeof summarize> | null) => t
    ? [`- ${title}: ${t.total} dòng; ${Object.entries(VERDICTS).map(([k, label]) => `${label} ${t.counts[k as Verdict]}`).join('; ')}`,
      `  - Quy tắc được dẫn nhưng ngoài phạm vi AC (chưa tính sai): ${list(t.outOfScopeRules)}`,
      `  - Dòng hợp lệ nhưng còn kèm mã không được làm kỳ vọng: ${t.validWithDisallowedExtra}`]
    : [`- ${title}: không có`];
  const markdown = [
    `# Truy nguồn kỳ vọng: PBI ${pbi}`, '',
    `> ${MEANING}`, '> Báo cáo này không loại test và không đổi số đo nào. File do engine sinh, chạy lại sẽ ghi đè.', '',
    '## Tổng hợp', '', ...tally('Kỳ vọng trong plan.json', data.plan), ...tally(`Assertion trong ${testsSource}`, data.tests), '',
    ...(warnings.length ? ['## Cảnh báo', '', ...warnings.map((w) => `- ${w}`), ''] : []),
    '## Chưa được dẫn tới', '',
    ...gap('Bởi kỳ vọng nào trong plan', coverage.notCitedByPlan),
    ...gap(`Bởi assertion nào trong ${testsSource}`, coverage.notCitedByAssertions),
    ...gap(run ? `Bởi test chạy được (lần ${run.runId}, bản đóng băng gốc, ${run.tests} test)` : 'Bởi test chạy được',
      coverage.notCitedByExecutableTests), '',
    '## Assertion', '', tests ? rowTable(tests, 'Assertion') : '_Không có test._', '',
    '## Kỳ vọng trong plan', '', plan ? rowTable(plan, 'Kỳ vọng') : '_Không có plan.json._', '',
  ].join('\n');
  writeFileSync(join(dir, 'trace.md'), markdown);

  const problems = [...(plan ?? []), ...(tests ?? [])].filter((r) => r.verdict !== 'valid')
    .map(({ tcId, where, source, verdict, unknown, notAllowed }) => ({ tcId, where, source, verdict, unknown, notAllowed }));
  return { data: { ...data, problems }, warnings };
}
