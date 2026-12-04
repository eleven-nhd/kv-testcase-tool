// Tổng hợp một lần đóng băng thành report.md và results.json. Mọi con số do engine tính lại từ dữ liệu thô.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXECUTABLE, stripAnsi, SUSPECT } from './classify.ts';
import { configPathOf, fileHash, InputError, LimitError, pbiDir, readSuite, sha256, suiteHash } from './common.ts';
import {
  evaluate, frozenOptions, isSuspect, iterationNumbers, layerOf, readJson, results, summarize, verifySeals, type TestResult,
} from './evaluate.ts';
import { analyzeSuite, compareSuites } from './guard.ts';
import { latestRun } from './run.ts';

export const COMMENT_MARK = '<!-- QC:NHAN-XET -->';

export interface Defect {
  id: string;
  tcIds: string[];
  ac?: string;
  steps?: string[];
  expected?: string;
  source?: string;
  actual?: string;
  confidence?: string;
}

type Status = 'candidate' | 'confirmed' | 'rejected';
/** Quyết định của người dùng gắn với đúng thân test và thông báo lỗi đã xem. */
interface Decision { status: Exclude<Status, 'candidate'>; reason: string; at: string; bodyHash: string; messageHash: string }

export interface ReportOptions {
  runId?: string;
  confirm?: string[];
  reject?: string[]; // "TC-ID:lý do"
  now?: Date;
}

const writeJson = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const cell = (value: unknown) => String(value ?? '').replace(/\r?\n/g, ' ').replaceAll('|', '\\|').trim();
const table = (head: string[], rows: unknown[][]) => rows.length
  ? [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n')
  : '_Không có._';
const percent = (r: { count: number; of: number }) => `${r.count}/${r.of} (${r.of ? ((100 * r.count) / r.of).toFixed(1) : '0.0'}%)`;
const acsIn = (text: string) => [...new Set(text.match(/\bAC\d+\b/g) ?? [])];
// Bỏ call log vì số lần thử trong đó đổi giữa các lượt.
const messageHash = (message: string) => sha256(stripAnsi(message).split(/\n\s*Call [Ll]og:/)[0]!.trim());

/** Ca trong plan và AC mà mỗi ca phủ: trường "ac", nếu không có thì lấy từ bảng plan.md và "source". */
function readPlan(dir: string): Map<string, { acs: string[]; assumption: boolean }> {
  const cases = new Map<string, { acs: string[]; assumption: boolean }>();
  const jsonPath = join(dir, 'plan.json');
  if (!existsSync(jsonPath)) return cases;
  const mdPath = join(dir, 'plan.md');
  const rows = existsSync(mdPath) ? readFileSync(mdPath, 'utf8').split(/\r?\n/).filter((l) => l.startsWith('|')) : [];
  for (const c of readJson(jsonPath).cases ?? []) {
    const row = rows.find((l) => l.split('|')[1]?.trim() === c.tcId);
    const declared: string[] = Array.isArray(c.ac) ? c.ac : [];
    const acs = declared.length ? declared : acsIn(row ?? String(c.source ?? ''));
    cases.set(c.tcId, { acs, assumption: c.assumption === true });
  }
  return cases;
}

function readDefects(runDir: string): Defect[] {
  const path = join(runDir, 'defects.json');
  if (!existsSync(path)) return [];
  const raw = readJson(path);
  const list = Array.isArray(raw) ? raw : raw.defects;
  if (!Array.isArray(list) || !list.every((d) => typeof d?.id === 'string' && Array.isArray(d.tcIds) && d.tcIds.length)) {
    throw new InputError('defects.json phải có dạng {"defects":[{"id":"D1","tcIds":["..."], ...}]}');
  }
  return list;
}

function listFreezes(dir: string) {
  const runs = join(dir, 'runs');
  return readdirSync(runs).filter((n) => existsSync(join(runs, n, 'freeze.json'))).map((n) => {
    const f = readJson(join(runs, n, 'freeze.json'));
    return {
      runId: n, createdAt: String(f.createdAt), declaredTests: Number(f.declaredTests),
      hash: String(f.hash).slice(0, 16), iterations: iterationNumbers(join(runs, n)).length,
    };
  }).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function report(project: string, pbi: string, options: ReportOptions = {}) {
  const dir = pbiDir(project, pbi);
  const runId = options.runId ?? latestRun(dir);
  if (!/^[\w-]+$/.test(runId)) throw new InputError(`runId không hợp lệ: ${runId}`);
  const runDir = join(dir, 'runs', runId);
  if (!existsSync(join(runDir, 'run.json'))) throw new InputError(`Lần ${runId} chưa chạy. Dùng lệnh run trước.`);
  const sealWarnings = verifySeals(runDir);
  const ev = evaluate(runDir);
  const { frozen, original, uncountable } = ev.ctx;
  const latest = ev.iterations.at(-1);
  if (!latest) throw new InputError(`Lần ${runId} không còn dữ liệu iter-*`);
  if (latest.status !== 'complete') throw new LimitError(`Lần chạy ${runId} chưa hoàn tất: ${latest.environmentErrors.join('; ')}`);
  const current = readSuite(join(dir, 'tests'));
  if (suiteHash(current) !== latest.testsHash) {
    throw new LimitError('Bộ test hiện tại khác bản đã chạy. Chạy lại lệnh run, hoặc khôi phục test.');
  }
  if (!ev.baseline) {
    throw new LimitError('Không có lần chạy đầy đủ nào trên đúng bản đóng băng: không lập được cột "Trước sửa".');
  }

  const before = results(ev, ev.baseline, 'suite');
  const tests = results(ev, latest, 'body');
  const first = summarize(before);
  const { totals, rates, changedBodies, layers } = summarize(tests);
  const opts = frozenOptions(frozen);
  const changedExpectations = compareSuites(analyzeSuite(original.files, opts), analyzeSuite(current.files, opts))
    .filter((v) => v.severity === 'warning');
  const transitions = tests.flatMap((t, i) => t.class === 'passed' && before[i]!.class !== 'passed' ? [{
    test: t.tcId ?? t.title, from: before[i]!.class, bodyChanged: t.changed,
    changes: changedExpectations.filter((v) => v.test === t.title).map((v) => v.message),
  }] : []);
  const unexecutedAssertions = tests.filter((t) => t.unexecuted.length)
    .map((t) => ({ test: t.tcId ?? t.title, file: t.file, lines: t.unexecuted }));
  const freezes = listFreezes(dir);
  const iterationLog = ev.iterations.map((i) => ({
    iteration: i.n, testsHash: i.testsHash.slice(0, 16), status: i.status, attempts: i.attempts,
    passed: [...i.entries.values()].filter((e) => !e.excluded && e.attempts[0]!.class === 'passed').length,
  }));
  const repairsUsed = new Set([frozen.hash, ...ev.iterations.map((i) => i.testsHash)]).size - 1;

  // Cảnh báo làm thay đổi cách đọc số liệu: đặt ở đầu báo cáo.
  const alerts: string[] = [];
  if (freezes.length > 1) {
    alerts.push(`PBI này đã đóng băng ${freezes.length} lần. Số liệu dưới đây chỉ thuộc lần ${runId}; phải đọc cùng các lần còn lại (mục 1).`);
  }
  if (uncountable.length) {
    alerts.push(`Có khai báo test không đếm tĩnh được (${uncountable.map((u) => `${u.file}:${u.line}`).join(', ')}): mẫu số không đáng tin.`);
  }
  for (const [file, hash] of [['plan.json', frozen.planHash], ['pbi.md', frozen.pbiHash]] as const) {
    if (fileHash(join(dir, file)) !== hash) alerts.push(`${file} đã đổi sau khi đóng băng: bảng theo tiêu chí nghiệm thu không còn là bản đã duyệt.`);
  }
  if (fileHash(configPathOf(project)) !== frozen.configHash) alerts.push('qc.config.json đã đổi sau khi đóng băng.');
  if (repairsUsed > frozen.maxRepair) alerts.push(`Đã dùng ${repairsUsed} vòng sửa, quá trần ${frozen.maxRepair}.`);
  alerts.push(...sealWarnings);

  const warnings: string[] = [];
  const suspects = new Map(tests.filter((t) => t.tcId && isSuspect(t)).map((t) => [t.tcId!, t]));
  const byId = new Map(tests.map((t) => [t.tcId, t]));
  const defects = readDefects(runDir);

  // Quyết định của người dùng được lưu riêng; trường status trong defects.json bị bỏ qua.
  const decisionsPath = join(runDir, 'decisions.json');
  const decisions: Record<string, Decision> = existsSync(decisionsPath) ? readJson(decisionsPath) : {};
  const at = (options.now ?? new Date()).toISOString();
  const decide = (tcId: string, status: Decision['status'], reason: string) => {
    const t = suspects.get(tcId);
    if (!t) throw new InputError(`${tcId} không phải test assertion fail hay element_mismatch của lần chạy ${runId}`);
    decisions[tcId] = { status, reason, at, bodyHash: t.bodyHash, messageHash: messageHash(t.message) };
  };
  for (const tcId of options.confirm ?? []) decide(tcId, 'confirmed', '');
  for (const entry of options.reject ?? []) {
    const split = entry.indexOf(':');
    const reason = split < 0 ? '' : entry.slice(split + 1).trim();
    if (!reason) throw new InputError(`--reject cần dạng "TC-ID:lý do", nhận "${entry}"`);
    decide(entry.slice(0, split).trim(), 'rejected', reason);
  }
  if (options.confirm?.length || options.reject?.length) writeJson(decisionsPath, decisions);

  const valid = (tcId: string): Decision | undefined => {
    const d = decisions[tcId];
    const t: TestResult | undefined = byId.get(tcId);
    return d && t && isSuspect(t) && d.bodyHash === t.bodyHash && d.messageHash === messageHash(t.message) ? d : undefined;
  };
  for (const tcId of Object.keys(decisions)) {
    if (!valid(tcId)) warnings.push(`Quyết định cũ về ${tcId} không còn hiệu lực vì thân test hoặc thông báo lỗi đã đổi`);
  }

  const grouped: (Defect & { status: Status; reason: string; flaky: boolean; classes: string })[] = [];
  const covered = new Set<string>();
  const group = (d: Defect, ids: string[]) => {
    // Test flaky không được cộng chung: nhóm có test ổn định thì chỉ tính theo test ổn định.
    const stable = ids.filter((id) => !suspects.get(id)!.flaky);
    const basis = stable.length ? stable : ids;
    if (basis.length < ids.length) {
      warnings.push(`Nghi lỗi ${d.id}: ${ids.filter((id) => !basis.includes(id)).join(', ')} là test flaky, không dùng để tính`);
    }
    const made = basis.map(valid);
    const status: Status = made.some((m) => m?.status === 'confirmed') ? 'confirmed'
      : made.every((m) => m?.status === 'rejected') ? 'rejected' : 'candidate';
    const classes = [...new Set(basis.map((id) => {
      const t = suspects.get(id)!;
      return SUSPECT.has(t.class) ? t.class : t.runs.find((c) => SUSPECT.has(c))!;
    }))].join(', ');
    grouped.push({
      ...d, tcIds: basis, status, classes, flaky: !stable.length,
      reason: made.map((m) => m?.reason).filter(Boolean).join('; '),
    });
  };
  for (const d of defects) {
    const ids = d.tcIds.filter((id) => suspects.has(id) && !covered.has(id));
    if (ids.length !== d.tcIds.length) {
      warnings.push(`Nghi lỗi ${d.id}: bỏ TC-ID không phải test fail hoặc đã thuộc nghi lỗi khác`);
    }
    if (!ids.length) continue;
    ids.forEach((id) => covered.add(id));
    group(d, ids);
  }
  const unanalysed: string[] = [];
  for (const [id, t] of suspects) {
    if (covered.has(id)) continue;
    // Người dùng đã quyết định, hoặc test flaky: vẫn là một nghi lỗi riêng.
    if (valid(id) || t.flaky) group({ id: `TC ${id}`, tcIds: [id], actual: t.message.split('\n', 1)[0] }, [id]);
    else unanalysed.push(id);
  }
  if (unanalysed.length) warnings.push(`Test fail chưa có trong defects.json: ${unanalysed.join(', ')}`);

  const plan = readPlan(dir);
  const pbiPath = join(dir, 'pbi.md');
  const criteria = existsSync(pbiPath) ? acsIn(readFileSync(pbiPath, 'utf8')) : [];
  if (!plan.size) warnings.push('Không có plan.json: không lập được bảng theo tiêu chí nghiệm thu');
  const statusOf = (t: TestResult): Status => valid(t.tcId!)?.status ?? 'candidate';
  const acceptance = criteria.map((ac) => {
    const own = tests.filter((t) => t.tcId && plan.get(t.tcId)?.acs.includes(ac));
    const suspect = own.filter(isSuspect);
    const stable = suspect.filter((t) => !t.flaky);
    const state = !own.length ? 'chưa có test'
      : stable.some((t) => statusOf(t) === 'confirmed') ? 'lỗi đã xác nhận'
      : stable.some((t) => statusOf(t) === 'candidate') ? 'nghi lỗi'
      : suspect.some((t) => t.flaky && statusOf(t) !== 'rejected') ? 'nghi lỗi (flaky)'
      : own.every((t) => t.class === 'passed' && !t.flaky) ? 'xanh'
      : 'chưa kiểm đủ';
    return {
      ac, state, tests: own.length,
      passed: own.filter((t) => t.class === 'passed').length,
      failed: own.filter((t) => SUSPECT.has(t.class)).length,
      other: own.filter((t) => t.class !== 'passed' && !SUSPECT.has(t.class)).length,
      onlyAssumptions: own.length > 0 && own.every((t) => plan.get(t.tcId!)!.assumption),
    };
  });
  const declaredIds = new Set(tests.map((t) => t.tcId));
  const notGenerated = [...plan.keys()].filter((id) => !declaredIds.has(id));

  const count = (flaky: boolean, status: Status) => grouped.filter((d) => d.flaky === flaky && d.status === status).length;
  const tally = (flaky: boolean) => ({
    confirmed: count(flaky, 'confirmed'), candidate: count(flaky, 'candidate'), rejected: count(flaky, 'rejected'),
  });
  const layerNames = Object.keys(layers);
  const inLayer = (d: { tcIds: string[] }, layer: string) => d.tcIds.some((id) => layerOf({ tcId: id }) === layer);
  // Một nghi lỗi gom test của cả hai lớp được đếm ở mỗi lớp, nên tổng các lớp có thể lớn hơn số gộp.
  const bugsByLayer = Object.fromEntries(layerNames.map((layer) => {
    const of = (flaky: boolean, status: Status) =>
      grouped.filter((d) => d.flaky === flaky && d.status === status && inLayer(d, layer)).length;
    return [layer, {
      confirmed: of(false, 'confirmed'), candidate: of(false, 'candidate'), rejected: of(false, 'rejected'),
      unanalysedFailures: unanalysed.filter((id) => layerOf({ tcId: id }) === layer).length,
      flaky: { confirmed: of(true, 'confirmed'), candidate: of(true, 'candidate'), rejected: of(true, 'rejected') },
    }];
  }));
  const output = {
    pbi, runId, createdAt: at, frozenHash: frozen.hash, testsHash: latest.testsHash,
    planStatus: frozen.planStatus, repeat: latest.repeat, cleanStateGuaranteed: frozen.cleanStateGuaranteed,
    iterations: ev.iterations.length, iterationLog, repairsUsed, freezes,
    countReliable: uncountable.length === 0,
    plannedCases: plan.size, casesNotGenerated: notGenerated,
    totals, rates, changedBodies, layers, beforeRepair: { totals: first.totals, rates: first.rates, layers: first.layers },
    bugsFound: { ...tally(false), unanalysedFailures: unanalysed.length }, bugsByLayer,
    flakySuspects: tally(true),
    acceptance, defects: grouped, transitions, unexecutedAssertions, changedExpectations,
    warnings: [...alerts, ...warnings],
  };
  writeJson(join(dir, 'results.json'), output);

  const repairsPath = join(runDir, 'repairs.md');
  const RATES = [['Tỉ lệ chạy được (chặt)', 'executable'], ['Chạy được tính cả element_mismatch', 'executableWithElementMismatch'],
    ['Pass', 'pass'], ['Pass ổn định', 'stablePass'], ['Flaky', 'flaky'], ['Giữ lại', 'retention']] as const;
  const rateRows = RATES.map(([label, key]) => [label, percent(first.rates[key]), percent(rates[key])]);
  const layerLabel = (l: string) => l === 'api' ? 'API' : l === 'ui' ? 'Giao diện' : 'Không rõ lớp';
  const layerHead = ['Chỉ số', ...layerNames.flatMap((l) => [`${layerLabel(l)}: trước sửa`, `${layerLabel(l)}: sau sửa`])];
  const layerRows = [
    ['Test khai báo', ...layerNames.flatMap((l) => [first.layers[l]?.totals.declared ?? 0, layers[l]!.totals.declared])],
    ...RATES.map(([label, key]) => [label, ...layerNames.flatMap((l) => [first.layers[l], layers[l]]
      .map((m) => m && m.totals.declared ? percent(m.rates[key]) : 'không có test'))]),
    ['Số test đổi thân', ...layerNames.flatMap((l) => ['', layers[l]!.changedBodies])],
  ];
  const defectTable = (flaky: boolean) => table(['Mã', 'Trạng thái', 'TC-ID', 'Loại', 'AC', 'Mong đợi', 'Thực tế', 'Nguồn', 'Lý do bác'],
    grouped.filter((d) => d.flaky === flaky).map((d) => [
      d.id, d.status, d.tcIds.join(', '), d.classes, d.ac, d.expected, d.actual, d.source, d.status === 'rejected' ? d.reason : '',
    ]));
  const completed = ev.iterations.filter((i) => i.status === 'complete').length;
  const markdown = `# Báo cáo test PBI ${pbi}
${alerts.length ? `\n**CẢNH BÁO QUAN TRỌNG, đọc trước khi dùng số liệu:**\n${alerts.map((w) => `- ${cell(w)}`).join('\n')}\n` : ''}
## 1. Lần chạy
${table(['Mục', 'Giá trị'], [
    ['runId', runId], ['Thời điểm lập báo cáo', at], ['Hash bộ test gốc', frozen.hash.slice(0, 16)],
    ['Hash bộ test đã chạy', latest.testsHash.slice(0, 16)], ['Trạng thái plan khi đóng băng', frozen.planStatus],
    ['Số lần chạy lệnh run', `${ev.iterations.length} (${completed} hoàn tất)`],
    ['Số lượt lặp của lần chạy cuối', latest.repeat], ['Số vòng sửa đã dùng', repairsUsed],
    ['App khởi động sạch mỗi lượt', frozen.cleanStateGuaranteed ? 'có' : 'không'],
    ['Node', process.versions.node],
  ])}

Mọi lần đóng băng của PBI này:

${table(['runId', 'Thời điểm', 'Số test', 'Hash', 'Số lần chạy', ''],
    freezes.map((f) => [f.runId, f.createdAt, f.declaredTests, f.hash, f.iterations, f.runId === runId ? 'báo cáo này' : '']))}

Mọi lần chạy của lần đóng băng này:

${table(['iter', 'Hash bộ test', 'Trạng thái', 'Số lượt', 'Pass ở lượt đầu'],
    iterationLog.map((i) => [i.iteration, i.testsHash, i.status, i.attempts, i.passed]))}

## 2. Số liệu
Mẫu số là ${totals.declared} test khai báo trong bản gốc${uncountable.length ? ' (đếm không đáng tin, xem cảnh báo)' : ''}. Plan có ${plan.size} ca, ${notGenerated.length} ca chưa được sinh.
"Trước sửa" là các lần chạy đầy đủ trên đúng bản gốc. Loại kết quả lấy từ lượt đầu; flaky và pass ổn định tính trên mọi lần chạy có cùng test.

${table(['Chỉ số', 'Trước sửa', 'Sau sửa'], rateRows)}

Số test bị đổi thân so với bản gốc (gồm hook, hàm dùng chung): ${changedBodies}/${totals.declared}.

Các số trên là số gộp. Tách theo lớp (mã ca <pbi>-(api|ui)-N):

${table(layerHead, layerRows)}

${table(['Loại kết quả (sau sửa)', 'Số test', ...layerNames.map(layerLabel)],
    Object.entries(totals).filter(([k]) => k !== 'declared').map(([k, v]) => [k, v, ...layerNames.map((l) => layers[l]!.totals[k] ?? 0)]))}

## 3. Theo tiêu chí nghiệm thu
${table(['AC', 'Trạng thái', 'Số test', 'Pass', 'Fail (assertion, element_mismatch)', 'Không chạy được', 'Ghi chú'],
    acceptance.map((a) => [a.ac, a.state, a.tests, a.passed, a.failed, a.other, a.onlyAssumptions ? 'chỉ dựa trên giả định' : '']))}

## 4. Nghi lỗi
Đã xác nhận: ${count(false, 'confirmed')}. Chờ xem: ${count(false, 'candidate')}. Đã bác: ${count(false, 'rejected')}. Test fail chưa phân tích: ${unanalysed.length}.

${table(['Lớp', 'Đã xác nhận', 'Chờ xem', 'Đã bác', 'Fail chưa phân tích'], layerNames.map((l) => {
    const b = bugsByLayer[l]!;
    return [layerLabel(l), b.confirmed, b.candidate, b.rejected, b.unanalysedFailures];
  }))}

${defectTable(false)}

Nghi lỗi chỉ đến từ test flaky, **không cộng vào số trên** (xác nhận: ${count(true, 'confirmed')}, chờ xem: ${count(true, 'candidate')}, bác: ${count(true, 'rejected')}):

${defectTable(true)}

## 5. Test không chạy được và lịch sử sửa
${table(['TC-ID', 'Loại', 'Flaky', 'Thông báo'], tests.filter((t) => t.flaky || !EXECUTABLE.has(t.class))
    .map((t) => [t.tcId ?? t.title, t.class, t.flaky ? 'có' : '', t.message.slice(0, 160)]))}

Test chuyển từ không pass sang pass (người đọc phải kiểm trước khi tính):

${table(['Test', 'Loại trước sửa', 'Thân đổi', 'Kỳ vọng hoặc hook đổi'],
    transitions.map((t) => [t.test, t.from, t.bodyChanged ? 'có' : 'không', t.changes.join(' / ')]))}

Test pass nhưng có dòng expect không hề chạy (ví dụ vòng lặp trên danh sách rỗng, hàm không được gọi):

${table(['Test', 'File', 'Dòng'], unexecutedAssertions.map((u) => [u.test, u.file, u.lines.join(', ')]))}

Kỳ vọng đã đổi so với bản gốc (cần người đọc kiểm):

${table(['Test', 'Thay đổi'], changedExpectations.map((v) => [v.test, v.message]))}

${existsSync(repairsPath) ? `Ghi chép sửa (do Claude viết trong repairs.md):\n\n${readFileSync(repairsPath, 'utf8').replace(/^/gm, '> ')}` : '_Không có repairs.md._'}

## 6. Nhận xét của Claude, không phải số liệu
${COMMENT_MARK}

## 7. Giới hạn
- Test pass không chứng minh tính năng đúng.
- Nghi lỗi chỉ được tính là lỗi sau khi người dùng xác nhận.
- Guard chỉ kiểm tĩnh; chất lượng của assertion cần người đọc.
- Dữ liệu thô nằm trong thư mục ghi được: engine phát hiện sửa tay vô ý, không chống được người cố tình tạo lại cả dữ liệu lẫn hash.
${warnings.length ? `\n**Cảnh báo khác của engine:**\n${warnings.map((w) => `- ${cell(w)}`).join('\n')}\n` : ''}`;
  writeFileSync(join(dir, 'report.md'), markdown);
  return output;
}
