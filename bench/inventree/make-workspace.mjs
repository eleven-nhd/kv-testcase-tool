// Tạo thư mục làm việc tách riêng cho phiên sinh test: plugin, config không có "variants", đặc tả, wiki,
// PBI được chọn, lớp bọc wrapper.mjs + serve.py, và Playwright chép từ repo (không cài gì). App không chép vào
// workspace (là cây mã nguồn): config trỏ tới junction <đích>-runtime cạnh workspace, dẫn tới đúng bản được đo.
// Dùng: node bench/inventree/make-workspace.mjs [thư mục đích ngoài repo] [--pbi 005] [--with-raw] [--replace]
// Mặc định: E:/qc-ws/inventree-005, PBI 005. --replace dựng lại thư mục do script này tạo và chưa có phiên nào làm việc.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const source = dirname(fileURLToPath(import.meta.url));
const repo = resolve(source, '..', '..');

function fail(message) {
  console.error(message);
  process.exit(2);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { pbi: { type: 'string', multiple: true }, 'with-raw': { type: 'boolean' }, replace: { type: 'boolean' } },
});
if (positionals.length > 1) fail('Dùng: node make-workspace.mjs [thư mục đích ngoài repo] [--pbi <mã>] [--with-raw] [--replace]');
values.pbi ??= ['005'];
const dest = resolve(positionals[0] ?? 'E:/qc-ws/inventree-005');
const MARKER = '.qc-workspace';
const inside = (child, parent) => {
  const path = relative(parent, child);
  return path === '' || (!path.startsWith(`..${sep}`) && path !== '..' && !isAbsolute(path));
};
if (inside(dest, repo) || inside(repo, dest)) fail(`Thư mục đích phải nằm ngoài repo ${repo}`);
const old = existsSync(dest) && readdirSync(dest).length > 0;
if (old) {
  if (!values.replace) fail(`Thư mục đích không rỗng: ${dest} (thêm --replace nếu muốn dựng lại)`);
  if (!existsSync(join(dest, MARKER))) fail(`${dest} không do script này tạo: không xóa`);
  const pbis = join(dest, 'qc', 'pbi');
  const worked = existsSync(pbis) && readdirSync(pbis).some((code) => readdirSync(join(pbis, code)).some((n) => n !== 'pbi.md'));
  if (worked) fail(`${dest} đã có sản phẩm của phiên sinh test trong qc/pbi: không xóa`);
}
for (let dir = dest; dir !== dirname(dir); dir = dirname(dir)) {
  if (existsSync(join(dir, '.git'))) fail(`${dir} là một repo git: phiên sinh test sẽ thấy .git. Chọn chỗ khác.`);
}

const configPath = join(source, 'qc', 'qc.config.json');
const config = JSON.parse(readFileSync(configPath, 'utf8'));
const variants = Object.keys(config.variants ?? {});
delete config.variants;

const slot = config.target.command.indexOf('--home') + 1;
if (!slot) fail('target.command thiếu --home');
const program = resolve(config.target.command[slot].replaceAll('{root}', source));
if (!existsSync(join(program, 'golden', 'db.sqlite3'))) fail(`Chưa dựng dữ liệu chuẩn của app: ${program}`);
const runtime = `${dest}-runtime`;
for (const code of values.pbi) {
  if (!/^[A-Za-z0-9_]+$/.test(code)) fail(`Mã PBI không hợp lệ: ${code}`);
  if (!existsSync(join(source, 'qc', 'pbi', code, 'pbi.md'))) fail(`Không có qc/pbi/${code}/pbi.md`);
}

// Kiểm đủ đầu vào trước khi tạo hay xóa gì, để chạy lại được khi wiki viết xong.
for (const path of [config.inputs?.openapi, config.inputs?.wiki, ...(config.inputs?.scenarios ?? [])].filter(Boolean)) {
  if (!existsSync(resolve(source, path))) fail(`Chưa có đầu vào: ${resolve(source, path)}`);
}
if (old) rmSync(dest, { recursive: true, force: true });

/** Đường dẫn đầu vào trong config phải nằm trong thư mục nguồn, và được giữ nguyên ở đích. */
function copyInput(path, filter) {
  const from = resolve(source, path);
  if (!inside(from, source) || !existsSync(from)) fail(`Đầu vào trong config không có hoặc nằm ngoài ${source}: ${path}`);
  cpSync(from, join(dest, relative(source, from)), { recursive: true, filter });
}

mkdirSync(join(dest, 'qc'), { recursive: true });
writeFileSync(join(dest, MARKER), 'Thư mục đo do make-workspace.mjs tạo.');

// Wiki: bỏ nhật ký, và bỏ raw/ (bản tải tài liệu nguyên trang) trừ khi yêu cầu hoặc PBI trỏ tới.
const wiki = config.inputs?.wiki ? resolve(source, config.inputs.wiki) : null;
if (wiki) {
  copyInput(config.inputs.wiki, (from) => {
    const path = relative(wiki, from).replaceAll('\\', '/');
    return path !== 'log.md' && (values['with-raw'] || (path !== 'raw' && !path.startsWith('raw/')));
  });
}
for (const path of [config.inputs?.openapi, ...(config.inputs?.scenarios ?? [])].filter(Boolean)) {
  if (wiki && inside(resolve(source, path), wiki)) continue;
  copyInput(path);
}

for (const code of values.pbi) {
  const folder = join(source, 'qc', 'pbi', code);
  mkdirSync(join(dest, 'qc', 'pbi', code), { recursive: true });
  cpSync(join(folder, 'pbi.md'), join(dest, 'qc', 'pbi', code, 'pbi.md'));
  // PBI có thể trỏ thẳng tới một file trong raw/ (ví dụ đặc tả): chép đúng những file được trỏ tới.
  for (const [, link] of readFileSync(join(folder, 'pbi.md'), 'utf8').matchAll(/\]\(([^)#\s]+)/g)) {
    const target = resolve(folder, link);
    if (wiki && inside(target, join(wiki, 'raw')) && existsSync(target) && statSync(target).isFile()) {
      cpSync(target, join(dest, relative(source, target)));
    }
  }
}

// Junction ngoài workspace, chỉ tới một bản, để config không trỏ ngược về repo.
if (lstatSync(runtime, { throwIfNoEntry: false })) {
  if (!lstatSync(runtime).isSymbolicLink()) fail(`${runtime} đã tồn tại và không phải junction`);
  rmdirSync(runtime);
}
symlinkSync(program, runtime, 'junction');
config.target.command[slot] = runtime.replaceAll('\\', '/');
for (const name of ['wrapper.mjs', 'serve.py']) cpSync(join(source, name), join(dest, name));
writeFileSync(join(dest, 'qc', 'qc.config.json'), `${JSON.stringify(config, null, 2)}\n`);

for (const part of ['.claude-plugin', 'agents', 'skills', join('engine', 'qc.mjs')]) {
  cpSync(join(repo, 'plugin', part), join(dest, 'plugin', part), { recursive: true });
}

// Playwright: chép đúng bản mà engine đang dùng khi chạy trong repo.
const packages = {};
let from = createRequire(join(source, 'noop.js'));
for (const name of ['@playwright/test', 'playwright', 'playwright-core']) {
  const manifest = from.resolve(`${name}/package.json`);
  cpSync(dirname(manifest), join(dest, 'node_modules', name), { recursive: true });
  packages[name] = JSON.parse(readFileSync(manifest, 'utf8')).version;
  from = createRequire(manifest);
}

// Đồ thị wiki để skill tìm trang cần đọc: dựng từ bản chép, chỉ đọc cấu trúc Markdown, không gọi mô hình.
if (wiki) {
  execFileSync('graphify', ['update', '.'], { cwd: join(dest, relative(source, wiki)), stdio: 'pipe' });
}

// Kiểm lại: chỗ nào trong bản chép còn nhắc tên biến thể hoặc đường dẫn repo.
const mentions = [];
const repoForms = [repo, repo.replaceAll('\\', '/'), repo.replaceAll('\\', '\\\\')].map((s) => s.toLowerCase());
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (path !== join(dest, 'node_modules')) walk(path);
      continue;
    }
    const lines = readFileSync(path, 'utf8').split('\n');
    const shown = relative(dest, path).replaceAll('\\', '/');
    lines.forEach((line, i) => {
      if (repoForms.some((r) => line.toLowerCase().includes(r))) mentions.push(`${shown}:${i + 1} chứa đường dẫn repo`);
      if (shown.startsWith('plugin/engine/')) return; // mã đóng gói có nhiều chuỗi giống số phiên bản
      for (const v of variants) if (line.includes(v)) mentions.push(`${shown}:${i + 1} nhắc "${v}"`);
    });
  }
};
walk(dest);

console.log(JSON.stringify({
  workspace: dest, pbi: values.pbi, runtime, playwright: packages,
  rawIncluded: Boolean(values['with-raw']), mentions,
  next: [
    `Phiên sinh test (mở tại workspace): claude --plugin-dir ./plugin`,
    `Chấm, chạy ngoài phiên, từ repo: node plugin/engine/qc.mjs score --project "${dest}" --pbi <mã> --variant <${variants.join('|')}> --variant-config "${configPath}"`,
  ],
  limits: [
    'Khi chấm, bên biến thể chạy wrapper.mjs, serve.py trong repo: không đổi hai file này giữa lúc dựng workspace và lúc chấm.',
    'Junction runtime dẫn tới cây mã nguồn của app: transcript phải không có lần đọc nào vào đó.',
    'Phiên sinh test vẫn đọc được mọi nơi trên máy nếu được cấp quyền: phải kiểm transcript không có truy cập ra ngoài workspace.',
    'Các dòng trong "mentions" cho phiên biết là có bản khác (không kèm đáp án nếu wiki không ghi).',
  ],
}, null, 2));
