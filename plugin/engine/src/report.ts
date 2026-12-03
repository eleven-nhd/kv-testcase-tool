// Tổng hợp một lần chạy thành report.md và results.json. Mọi con số do engine tính.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { InputError, LimitError, loadConfig, pbiDir, readSuite, suiteHash } from './common.ts';
import { analyzeSuite, compareSuites } from './guard.ts';
import { latestRun, summarize, type TestResult } from './run.ts';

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
interface Decision { status: Exclude<Status, 'candidate'>; reason: string; at: string }

export interface ReportOptions {
  runId?: string;
  confirm?: string[];
  reject?: string[]; // "TC-ID:lý do"
  now?: Date;
}

const readJson = (path: string) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new InputError(`Không đọc được ${path}: ${(error as Error).message}`);
  }
};
const writeJson = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const cell = (value: unknown) => String(value ?? '').replace(/\r?\n/g, ' ').replaceAll('|', '\\|').trim();
const table = (head: string[], rows: unknown[][]) => rows.length
  ? [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n')
  : '_Không có._';
const percent = (r: { count: number; of: number }) => `${r.count}/${r.of} (${r.of ? ((100 * r.count) / r.of).toFixed(1) : '0.0'}%)`;
const acsIn = (text: string) => [...new Set(text.match(/\bAC\d+\b/g) ?? [])];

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

export function report(project: string, pbi: string, options: ReportOptions = {}) {
  const config = loadConfig(project);
  const dir = pbiDir(project, pbi);
  const runId = options.runId ?? latestRun(dir);
  if (!/^[\w-]+$/.test(runId)) throw new InputError(`runId không hợp lệ: ${runId}`);
  const runDir = join(dir, 'runs', runId);
  if (!existsSync(join(runDir, 'run.json'))) throw new InputError(`Lần ${runId} chưa chạy. Dùng lệnh run trước.`);
  const frozen = readJson(join(runDir, 'freeze.json'));
  const history = readJson(join(runDir, 'run.json'));
  const latest = history.latest;

  const original = readSuite(join(runDir, 'original'));
  if (suiteHash(original) !== frozen.hash) throw new LimitError('Bản đóng băng đã bị sửa. Từ chối lập báo cáo.');
  if (latest.status !== 'complete') throw new LimitError(`Lần chạy ${runId} chưa hoàn tất: ${latest.environmentErrors.join('; ')}`);
  const current = readSuite(join(dir, 'tests'));
  if (suiteHash(current) !== latest.testsHash) {
    throw new LimitError('Bộ test hiện tại khác bản đã chạy. Chạy lại lệnh run, hoặc khôi phục test.');
  }

  const tests: TestResult[] = latest.tests;
  const { totals, rates } = summarize(tests, latest.rates.retention.count);
  const before = history.beforeRepair;
  const opts = { pbi, allowedHosts: config.allowedHosts };
  const changedExpectations = compareSuites(analyzeSuite(original.files, opts), analyzeSuite(current.files, opts))
    .filter((v) => v.severity === 'warning');

  const warnings: string[] = [];
  const failing = new Set(tests.filter((t) => t.class === 'assertion_failure' && t.tcId).map((t) => t.tcId!));
  const defects = readDefects(runDir);

  // Quyết định của người dùng được lưu riêng; trường status trong defects.json bị bỏ qua.
  const decisionsPath = join(runDir, 'decisions.json');
  const decisions: Record<string, Decision> = existsSync(decisionsPath) ? readJson(decisionsPath) : {};
  const at = (options.now ?? new Date()).toISOString();
  const decide = (tcId: string, status: Decision['status'], reason: string) => {
    if (!failing.has(tcId)) throw new InputError(`${tcId} không phải test assertion fail của lần chạy ${runId}`);
    decisions[tcId] = { status, reason, at };
  };
  for (const tcId of options.confirm ?? []) decide(tcId, 'confirmed', '');
  for (const entry of options.reject ?? []) {
    const split = entry.indexOf(':');
    const reason = split < 0 ? '' : entry.slice(split + 1).trim();
    if (!reason) throw new InputError(`--reject cần dạng "TC-ID:lý do", nhận "${entry}"`);
    decide(entry.slice(0, split).trim(), 'rejected', reason);
  }
  if (options.confirm?.length || options.reject?.length) writeJson(decisionsPath, decisions);

  const grouped: (Defect & { status: Status; reason: string })[] = [];
  const covered = new Set<string>();
  for (const d of defects) {
    const valid = d.tcIds.filter((id) => failing.has(id) && !covered.has(id));
    if (valid.length !== d.tcIds.length) {
      warnings.push(`Nghi lỗi ${d.id}: bỏ TC-ID không phải assertion fail hoặc đã thuộc nghi lỗi khác`);
    }
    if (!valid.length) continue;
    valid.forEach((id) => covered.add(id));
    const made = valid.map((id) => decisions[id]);
    const status: Status = made.some((m) => m?.status === 'confirmed') ? 'confirmed'
      : made.every((m) => m?.status === 'rejected') ? 'rejected' : 'candidate';
    grouped.push({ ...d, tcIds: valid, status, reason: made.map((m) => m?.reason).filter(Boolean).join('; ') });
  }
  const unanalysed = [...failing].filter((id) => !covered.has(id));
  if (unanalysed.length) warnings.push(`Assertion fail chưa có trong defects.json: ${unanalysed.join(', ')}`);

  const plan = readPlan(dir);
  const pbiPath = join(dir, 'pbi.md');
  const criteria = existsSync(pbiPath) ? acsIn(readFileSync(pbiPath, 'utf8')) : [];
  if (!plan.size) warnings.push('Không có plan.json: không lập được bảng theo tiêu chí nghiệm thu');
  const statusOfFailure = (tcId: string): Status => decisions[tcId]?.status ?? 'candidate';
  const acceptance = criteria.map((ac) => {
    const own = tests.filter((t) => t.tcId && plan.get(t.tcId)?.acs.includes(ac));
    const failed = own.filter((t) => t.class === 'assertion_failure');
    const state = !own.length ? 'chưa có test'
      : failed.some((t) => statusOfFailure(t.tcId!) === 'confirmed') ? 'lỗi đã xác nhận'
      : failed.some((t) => statusOfFailure(t.tcId!) === 'candidate') ? 'nghi lỗi'
      : own.every((t) => t.class === 'passed' && !t.flaky) ? 'xanh'
      : 'chưa kiểm đủ';
    return {
      ac, state, tests: own.length,
      passed: own.filter((t) => t.class === 'passed').length,
      failed: failed.length,
      other: own.filter((t) => t.class !== 'passed' && t.class !== 'assertion_failure').length,
      onlyAssumptions: own.length > 0 && own.every((t) => plan.get(t.tcId!)!.assumption),
    };
  });
  const declaredIds = new Set(tests.map((t) => t.tcId));
  const notGenerated = [...plan.keys()].filter((id) => !declaredIds.has(id));

  const count = (status: Status) => grouped.filter((d) => d.status === status).length;
  const results = {
    pbi, runId, createdAt: at, frozenHash: frozen.hash, testsHash: latest.testsHash,
    planStatus: frozen.planStatus, repeat: latest.repeat, cleanStateGuaranteed: latest.cleanStateGuaranteed,
    iterations: history.iterations.length, repairsUsed: latest.repairsUsed,
    plannedCases: plan.size, casesNotGenerated: notGenerated,
    totals, rates, beforeRepair: { totals: before.totals, rates: before.rates },
    bugsFound: { confirmed: count('confirmed'), candidate: count('candidate'), rejected: count('rejected'), unanalysedFailures: unanalysed.length },
    acceptance, defects: grouped, changedExpectations, warnings,
  };
  writeJson(join(dir, 'results.json'), results);

  const repairsPath = join(runDir, 'repairs.md');
  const rateRows = ([['Tỉ lệ chạy được', 'executable'], ['Pass', 'pass'], ['Pass ổn định', 'stablePass'],
    ['Flaky', 'flaky'], ['Giữ lại', 'retention']] as const)
    .map(([label, key]) => [label, percent(before.rates[key]), percent(rates[key])]);
  const markdown = `# Báo cáo test PBI ${pbi}

## 1. Lần chạy
${table(['Mục', 'Giá trị'], [
    ['runId', runId], ['Thời điểm lập báo cáo', at], ['Hash bộ test gốc', frozen.hash.slice(0, 16)],
    ['Hash bộ test đã chạy', latest.testsHash.slice(0, 16)], ['Trạng thái plan khi đóng băng', frozen.planStatus],
    ['Số lần chạy lặp', latest.repeat], ['Số vòng sửa đã dùng', latest.repairsUsed],
    ['App khởi động sạch mỗi lần', latest.cleanStateGuaranteed ? 'có' : 'không'],
    ['Node', process.versions.node],
  ])}

## 2. Số liệu
Mẫu số là ${totals.declared} test khai báo trong bản gốc. Plan có ${plan.size} ca, ${notGenerated.length} ca chưa được sinh.

${table(['Chỉ số', 'Trước sửa', 'Sau sửa'], rateRows)}

${table(['Loại kết quả (sau sửa)', 'Số test'], Object.entries(totals).filter(([k]) => k !== 'declared'))}

## 3. Theo tiêu chí nghiệm thu
${table(['AC', 'Trạng thái', 'Số test', 'Pass', 'Assertion fail', 'Không chạy được', 'Ghi chú'],
    acceptance.map((a) => [a.ac, a.state, a.tests, a.passed, a.failed, a.other, a.onlyAssumptions ? 'chỉ dựa trên giả định' : '']))}

## 4. Nghi lỗi
Đã xác nhận: ${count('confirmed')}. Chờ xem: ${count('candidate')}. Đã bác: ${count('rejected')}. Assertion fail chưa phân tích: ${unanalysed.length}.

${table(['Mã', 'Trạng thái', 'TC-ID', 'AC', 'Mong đợi', 'Thực tế', 'Nguồn', 'Lý do bác'],
    grouped.map((d) => [d.id, d.status, d.tcIds.join(', '), d.ac, d.expected, d.actual, d.source, d.status === 'rejected' ? d.reason : '']))}

## 5. Test không chạy được và lịch sử sửa
${table(['TC-ID', 'Loại', 'Flaky', 'Thông báo'], tests.filter((t) => t.flaky || (t.class !== 'passed' && t.class !== 'assertion_failure'))
    .map((t) => [t.tcId ?? t.title, t.class, t.flaky ? 'có' : '', t.message.slice(0, 160)]))}

Kỳ vọng đã đổi so với bản gốc (cần người đọc kiểm):

${table(['Test', 'Thay đổi'], changedExpectations.map((v) => [v.test, v.message]))}

${existsSync(repairsPath) ? `Ghi chép sửa (do Claude viết trong repairs.md):\n\n${readFileSync(repairsPath, 'utf8').replace(/^/gm, '> ')}` : '_Không có repairs.md._'}

## 6. Nhận xét của Claude, không phải số liệu
${COMMENT_MARK}

## 7. Giới hạn
- Test pass không chứng minh tính năng đúng.
- Nghi lỗi chỉ được tính là lỗi sau khi người dùng xác nhận.
- Guard chỉ kiểm tĩnh; chất lượng của assertion cần người đọc.
${warnings.length ? `\n**Cảnh báo của engine:**\n${warnings.map((w) => `- ${cell(w)}`).join('\n')}\n` : ''}`;
  const reportPath = join(dir, 'report.md');
  writeFileSync(reportPath, markdown);
  return results;
}
