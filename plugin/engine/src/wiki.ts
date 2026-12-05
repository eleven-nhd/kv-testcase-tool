// Đọc wiki của project được test và kiểm nó bằng máy. Không có kiến thức riêng về app nào.
// Quy ước: mục có mã là dòng "- **XXX-Rnn** [Nhãn] nội dung"; mục [Tài liệu] kèm link tới raw/ và câu trích «...».
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { configPathOf, InputError, readConfigFile } from './common.ts';

export type RuleKind = 'documented' | 'observed' | 'unclear' | 'unlabeled';

export interface Rule {
  code: string;
  label: string; // chữ trong ngoặc vuông, rỗng nếu không có
  kind: RuleKind;
  text: string; // câu quy tắc, không gồm dòng nguồn
  quotes: string[];
  sources: string[]; // đường dẫn tuyệt đối của file raw/ được trỏ tới
  file: string; // tính từ gốc wiki
  line: number;
}

export interface WikiFinding {
  type: 'duplicate_code' | 'no_source' | 'missing_source' | 'no_quote' | 'quote_not_found' | 'broken_link';
  file: string;
  line: number;
  code?: string;
  message: string;
}

export interface Wiki {
  dir: string;
  pages: { file: string; lines: string[] }[]; // dòng trong khối ``` đã bỏ trống
  rules: Map<string, Rule>; // lần định nghĩa đầu tiên
  definitions: Rule[]; // mọi dòng định nghĩa, để tìm mã trùng
}

export const CODE = /\b[A-Z][A-Z0-9]*-[A-Z]*\d+\b/g;
const DEFINITION = /^\s*[-*]\s+\*\*([A-Z][A-Z0-9]*-[A-Z]*\d+)\*\*\s*(?:\[([^\]]*)\](?!\())?\s*(.*)$/;
const LINK = /\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const QUOTE = /«([\s\S]*?)»/g;

const squash = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();

function kindOf(label: string): RuleKind {
  const l = label.normalize('NFC').trim().toLowerCase();
  if (l.startsWith('tài liệu')) return 'documented';
  if (l.startsWith('quan sát')) return 'observed';
  if (l.startsWith('chưa rõ')) return 'unclear';
  return 'unlabeled';
}

/** Thư mục wiki khai báo ở inputs.wiki; null nghĩa là project không dùng wiki. */
export function wikiDirOf(project: string): string | null {
  const declared = readConfigFile(configPathOf(project)).inputs?.wiki;
  if (declared === undefined || declared === null || declared === '') return null;
  if (typeof declared !== 'string') throw new InputError('qc.config.json: "inputs.wiki" phải là đường dẫn thư mục');
  const dir = resolve(project, declared);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new InputError(`Không có thư mục wiki: ${dir}`);
  return dir;
}

/** Mọi trang .md của wiki, trừ raw/ (bản tải nguyên gốc là dữ liệu, không phải trang wiki) và đầu ra công cụ. */
function pageFiles(dir: string, current = dir): string[] {
  return readdirSync(current).sort().flatMap((name) => {
    const path = join(current, name);
    // graphify-out là đầu ra của công cụ dựng đồ thị, không phải trang wiki.
    if (name.startsWith('.') || name === 'node_modules' || name === 'graphify-out' || (current === dir && name === 'raw')) return [];
    if (statSync(path).isDirectory()) return pageFiles(dir, path);
    return name.endsWith('.md') ? [relative(dir, path).replaceAll('\\', '/')] : [];
  });
}

/** Bỏ trống các dòng trong khối ``` (khuôn mẫu, ví dụ), giữ nguyên số dòng. */
function withoutFences(text: string): string[] {
  let fence = '';
  return text.replace(/^\uFEFF/, '').split(/\r?\n/).map((line) => {
    const mark = /^\s*(```|~~~)/.exec(line)?.[1];
    if (fence) {
      if (mark === fence) fence = '';
      return '';
    }
    if (mark) fence = mark;
    return mark ? '' : line;
  });
}

export function readWiki(dir: string): Wiki {
  const pages = pageFiles(dir).map((file) => ({ file, lines: withoutFences(readFileSync(join(dir, file), 'utf8')) }));
  const definitions: Rule[] = [];
  const raw = join(dir, 'raw');
  for (const { file, lines } of pages) {
    lines.forEach((line, i) => {
      const found = DEFINITION.exec(line);
      if (!found) return;
      const [, code, label = '', rest = ''] = found;
      // Phần tiếp theo của mục: các dòng thụt vào ngay sau.
      let end = i + 1;
      while (end < lines.length && /^\s+\S/.test(lines[end]!) && !DEFINITION.test(lines[end]!)) end++;
      const block = [rest, ...lines.slice(i + 1, end)].join('\n');
      const links = [...block.matchAll(LINK)].flatMap((m) => {
        const path = resolve(dir, dirname(file), m[1]!.split('#')[0]!);
        const inside = relative(raw, path);
        return inside && !inside.startsWith('..') && resolve(raw, inside) === path ? [{ path, at: m.index }] : [];
      });
      const first = links[0]?.at;
      const quoted = first === undefined ? block : block.slice(first);
      // Câu quy tắc: phần trước dòng nguồn (dòng có link raw/ hoặc câu trích).
      const text = block.split('\n').filter((l, n) => n === 0 || !(/\]\(\s*<?(?:\.\.?\/)*raw\//.test(l) || l.includes('«')));
      definitions.push({
        code: code!, label: label.trim(), kind: kindOf(label), text: squash(text.join(' ')),
        quotes: [...quoted.matchAll(QUOTE)].map((m) => m[1]!), sources: [...new Set(links.map((l) => l.path))],
        file, line: i + 1,
      });
    });
  }
  const rules = new Map<string, Rule>();
  for (const rule of definitions) if (!rules.has(rule.code)) rules.set(rule.code, rule);
  return { dir, pages, rules, definitions };
}

export function checkWiki(wiki: Wiki) {
  const findings: WikiFinding[] = [];
  const cache = new Map<string, string>();
  const content = (path: string) => {
    let found = cache.get(path);
    if (found === undefined) cache.set(path, found = squash(readFileSync(path, 'utf8')));
    return found;
  };
  const shown = (path: string) => relative(wiki.dir, path).replaceAll('\\', '/');
  const documented = wiki.definitions.filter((r) => r.kind === 'documented');
  let quotes = 0;
  let verified = 0;
  for (const rule of wiki.definitions) {
    const add = (type: WikiFinding['type'], message: string) =>
      findings.push({ type, file: rule.file, line: rule.line, code: rule.code, message });
    const first = wiki.rules.get(rule.code)!;
    if (first !== rule) add('duplicate_code', `Mã ${rule.code} đã định nghĩa ở ${first.file}:${first.line}`);
    if (rule.kind !== 'documented') continue;
    if (!rule.sources.length) add('no_source', 'Mục [Tài liệu] không có link tới file nguồn trong raw/');
    const present = rule.sources.filter((p) => existsSync(p) && statSync(p).isFile());
    for (const path of rule.sources) {
      if (!present.includes(path)) add('missing_source', `File nguồn không có: ${shown(path)}`);
    }
    if (!rule.quotes.some((q) => squash(q))) add('no_quote', 'Mục [Tài liệu] không có câu trích «...»');
    for (const quote of rule.quotes.map(squash).filter(Boolean)) {
      quotes++;
      if (present.some((p) => content(p).includes(quote))) verified++;
      // Thiếu file nguồn thì chưa kiểm được câu trích: đã báo missing_source, không kết luận là câu trích sai.
      else if (present.length && present.length === rule.sources.length) {
        add('quote_not_found', `Câu trích không có trong ${present.map(shown).join(', ')}: «${quote.slice(0, 200)}»`);
      }
    }
  }
  for (const { file, lines } of wiki.pages) {
    lines.forEach((line, i) => {
      for (const m of line.replace(/`[^`]*`/g, '').replace(QUOTE, '').matchAll(LINK)) {
        const target = m[1]!;
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(target)) continue;
        let path = target.split(/[#?]/)[0]!;
        try {
          path = decodeURIComponent(path);
        } catch { /* giữ nguyên */ }
        if (path && !existsSync(resolve(wiki.dir, dirname(file), path))) {
          findings.push({ type: 'broken_link', file, line: i + 1, message: `Link nội bộ gãy: ${target}` });
        }
      }
    });
  }
  const counts: Record<string, number> = {};
  for (const f of findings) counts[f.type] = (counts[f.type] ?? 0) + 1;
  return {
    pages: wiki.pages.length, codes: wiki.rules.size, documentedRules: documented.length,
    quotes, quotesVerified: verified, counts, findings,
  };
}
