// RQ6 (test sinh ra khớp đặc tả đến mức nào). Mẫu quy tắc chốt trước trong docs/team/rq6-mau.md.
// phieu: gom bằng chứng cho từng quy tắc trong mẫu để người chấm đọc. Máy không gán trạng thái.
// tinh : đếm trạng thái người chấm đã điền ở cột "Trạng thái" của rq6-mau.md.
//
// Chạy từ plugin/engine (cần tsx):
//   node --import tsx ../../bench/vikunja/rq6.mjs phieu <workspace> <mã PBI> [runId]
//   node --import tsx ../../bench/vikunja/rq6.mjs tinh [file phiếu, mặc định docs/team/rq6-mau.md]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSuite } from '../../plugin/engine/src/common.ts';
import { analyzeSuite } from '../../plugin/engine/src/guard.ts';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const samplePath = join(repo, 'docs/team/rq6-mau.md');
const STATES = ['Đúng', 'Sai', 'Mâu thuẫn', 'Chưa kiểm', 'Chưa xác định'];

function fail(message) {
  console.error(message);
  process.exit(2);
}

function readSample(file = samplePath) {
  const sample = new Map();
  let pbi = null;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const head = /^## PBI (\d+)/.exec(line);
    if (head) {
      pbi = head[1];
      sample.set(pbi, []);
      continue;
    }
    if (!pbi || !/^\|\s*\d+\s*\|/.test(line)) continue;
    const cells = line.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim());
    const [, rule, text, quote, state = '', note = ''] = cells;
    sample.get(pbi).push({ rule, text, quote, state: state.normalize('NFC'), note });
  }
  return sample;
}

const cell = (v) => String(v).replace(/\r?\n/g, ' ').replaceAll('<', '&lt;').replace(/(?<!\\)\|/g, '\\|').trim();
const cites = (source, id) => new RegExp(`(?<![\\w-])${id}(?!\\d)`).test(source);

function sheet(workspace, pbi, runId) {
  const rows = readSample().get(pbi) ?? fail(`rq6-mau.md không có PBI ${pbi}`);
  const dir = resolve(workspace, 'qc/pbi', pbi);
  const testsDir = runId ? join(dir, 'runs', runId, 'original') : join(dir, 'tests');
  if (!existsSync(testsDir)) fail(`Không có ${testsDir}`);
  const suite = readSuite(testsDir);
  const tests = analyzeSuite(suite.files, { pbi, allowedHosts: [] }).flatMap((r) => r.tests);
  if (!tests.length) fail(`Không có test nào trong ${testsDir}`);
  const cases = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8')).cases;
  const pbiLines = readFileSync(join(dir, 'pbi.md'), 'utf8').split(/\r?\n/);

  const out = [
    `# Phiếu chấm RQ6: PBI ${pbi}`,
    '',
    `Bằng chứng gom bằng máy từ ${runId ? `runs/${runId}/original` : 'tests'} và plan.json. **Máy không chấm.** Điền trạng thái vào cột "Trạng thái" của [rq6-mau.md](rq6-mau.md).`,
    '',
    'Danh sách assertion chỉ gồm những dòng **có dẫn mã quy tắc** trong chú thích `// spec:`. Assertion kiểm quy tắc mà dẫn mã khác không hiện ở đây: trước khi ghi "Chưa kiểm", đọc cả các ca liệt kê ở dòng "Ca nên đọc thêm".',
  ];
  for (const r of rows) {
    const acs = pbiLines.filter((l) => /^- \*\*AC\d+/.test(l) && cites(l, r.rule)).map((l) => /AC\d+/.exec(l)[0]);
    const cited = tests.flatMap((t) => t.assertions.filter((a) => cites(a.spec, r.rule)).map((a) => ({ t, a })));
    const shown = new Set(cited.map((c) => c.t.tcId ?? c.t.title));
    const planned = cases.filter((c) => (c.then ?? []).some((t) => cites([t.source ?? []].flat().join('; '), r.rule))).map((c) => c.tcId);
    const related = cases
      .filter((c) => planned.includes(c.tcId) || (c.then ?? []).some((t) => acs.some((ac) => cites([t.source ?? []].flat().join('; '), ac))))
      .map((c) => c.tcId)
      .filter((id) => !shown.has(id));
    const written = new Set(tests.map((t) => t.tcId));
    out.push('', `## ${r.rule} (${acs.join(', ') || 'không rõ AC'})`, '', `${r.text}`, '', `> ${r.quote}`, '');
    if (cited.length) {
      out.push('| TC-ID | Vị trí | Assertion | Chú thích nguồn |', '|---|---|---|---|');
      for (const { t, a } of cited) {
        out.push(`| ${t.tcId ?? cell(t.title)} | ${t.file}:${a.line} | \`${cell(`${a.subject}.${a.negated ? 'not.' : ''}${a.matcher}(${a.expected})`)}\` | ${cell(a.spec)} |`);
      }
    } else out.push('Không assertion nào dẫn mã này.');
    out.push('', `- Ca trong plan dẫn quy tắc: ${planned.join(', ') || 'không có'}`);
    out.push(`- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): ${related.map((id) => (written.has(id) ? id : `${id} (không có test)`)).join(', ') || 'không có'}`);
  }
  const target = join(repo, `docs/team/rq6-phieu-${pbi}.md`);
  writeFileSync(target, `${out.join('\n')}\n`);
  console.log(`${target}: ${rows.length} quy tắc, ${tests.length} test`);
}

function ratio(a, b) {
  return b ? `${a}/${b} (≈ ${((100 * a) / b).toFixed(2)}%)` : 'không tính được (mẫu số 0)';
}

function tally(file) {
  const total = Object.fromEntries(STATES.map((s) => [s, 0]));
  let graded = 0;
  const line = (name, c) => {
    const right = c['Đúng'];
    const judged = right + c['Sai'] + c['Mâu thuẫn'];
    console.log(`${name}: ${STATES.map((s) => `${s} ${c[s]}`).join(', ')}`);
    console.log(`  Được kiểm đúng: ${ratio(right, judged + c['Chưa kiểm'])}`);
    console.log(`  Kỳ vọng sai: ${ratio(c['Sai'] + c['Mâu thuẫn'], judged)}`);
  };
  for (const [pbi, rows] of readSample(file && resolve(file) || samplePath)) {
    const filled = rows.filter((r) => r.state);
    if (!filled.length) {
      console.log(`PBI ${pbi}: chưa chấm, bỏ qua`);
      continue;
    }
    const bad = rows.filter((r) => !STATES.includes(r.state));
    if (bad.length) fail(`PBI ${pbi}: chưa điền đủ hoặc sai tên trạng thái ở ${bad.map((r) => r.rule).join(', ')}. Dùng đúng: ${STATES.join(', ')}`);
    const counts = Object.fromEntries(STATES.map((s) => [s, rows.filter((r) => r.state === s).length]));
    for (const s of STATES) total[s] += counts[s];
    graded += 1;
    line(`PBI ${pbi}`, counts);
  }
  if (graded > 1) line(`Gộp ${graded} PBI`, total);
  if (!graded) process.exitCode = 1;
}

const [command, ...args] = process.argv.slice(2);
if (command === 'phieu' && args.length >= 2) sheet(...args);
else if (command === 'tinh') tally(args[0]);
else fail('Dùng: rq6.mjs phieu <workspace> <mã PBI> [runId] | rq6.mjs tinh [file]');
