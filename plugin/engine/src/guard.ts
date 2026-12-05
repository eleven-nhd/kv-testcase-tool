// Kiểm tĩnh file test bằng AST (quy tắc G1–G8 trong docs/SPEC.md mục 7.1).
// Đây là lớp chặn lỗi toàn vẹn, không phải sandbox: mã cố tình né vẫn có thể lọt.
import { posix } from 'node:path';
import ts from 'typescript';

export interface Violation {
  rule: string;
  severity: 'error' | 'warning';
  file: string;
  line: number;
  message: string;
  test?: string;
  scope?: 'test'; // chỉ loại riêng test đó, không loại cả file
}

export interface Assertion {
  subject: string;
  matcher: string;
  negated: boolean;
  expected: string;
  line: number;
  matcherLine: number; // dòng Playwright báo cho bước expect
  spec: string; // nội dung các chú thích "// spec:" của riêng assertion này, rỗng nếu không có
}

export interface TestInfo {
  file: string;
  title: string;
  tcId: string | null;
  line: number;
  assertions: Assertion[];
  body: string; // thân test đã bỏ khoảng trắng và chú thích
  fingerprint: string; // thân test cùng hook và khai báo dùng chung mà nó dựa vào
}

/** Chỗ khai báo test mà đếm tĩnh không đáng tin. */
export interface Uncountable {
  file: string;
  line: number;
  message: string;
}

export interface FileResult {
  file: string;
  tests: TestInfo[];
  violations: Violation[];
  uncountable: Uncountable[];
}

export interface GuardOptions {
  allowedHosts: string[];
  adminPaths?: string[];
  secrets?: string[]; // giá trị chỉ helper của engine được dùng, ví dụ token reset
  pbi?: string;
}

const BANNED_GLOBALS = new Set(['require', 'eval', 'Function', 'process', 'globalThis', 'global', 'module']);
const NETWORK_GLOBALS = new Set(['fetch', 'XMLHttpRequest', 'WebSocket']);
const TEST_MODIFIERS = new Set(['skip', 'fixme', 'only', 'fail']);
const BANNED_METHODS = new Set([
  'waitForTimeout', 'waitForFunction', 'evaluate', 'evaluateHandle', 'evaluateAll', '$eval', '$$eval',
  'route', 'routeFromHAR', 'addInitScript', 'exposeFunction', 'exposeBinding',
]);
const WEAK_MATCHERS = new Set([
  'toBeTruthy', 'toBeFalsy', 'toBeDefined', 'toBeAttached',
  'toBeGreaterThan', 'toBeGreaterThanOrEqual', 'toBeLessThan', 'toBeLessThanOrEqual',
]);
const PAYLOAD_KEYS = new Set(['data', 'form', 'multipart', 'params']);
const SPEC_COMMENT = /\/\/\s*spec:\s*\S/;
// Matcher của locator, page, response: phải await, nếu không kết quả không được chờ.
const ASYNC_MATCHERS = new Set([
  'toBeAttached', 'toBeChecked', 'toBeDisabled', 'toBeEditable', 'toBeEmpty', 'toBeEnabled', 'toBeFocused',
  'toBeHidden', 'toBeInViewport', 'toBeOK', 'toBeVisible', 'toContainClass', 'toContainText',
  'toHaveAccessibleDescription', 'toHaveAccessibleErrorMessage', 'toHaveAccessibleName', 'toHaveAttribute',
  'toHaveCSS', 'toHaveClass', 'toHaveCount', 'toHaveId', 'toHaveJSProperty', 'toHaveRole', 'toHaveScreenshot',
  'toHaveText', 'toHaveTitle', 'toHaveURL', 'toHaveValue', 'toHaveValues', 'toMatchAriaSnapshot', 'toPass',
]);
const SELF_MATCHERS = new Set([
  'toBe', 'toEqual', 'toStrictEqual', 'toContain', 'toContainEqual', 'toMatch', 'toMatchObject', 'toBeCloseTo',
  'toBeGreaterThanOrEqual', 'toBeLessThanOrEqual', 'toContainText', 'toHaveCount', 'toHaveLength', 'toHaveText',
  'toHaveTitle', 'toHaveURL', 'toHaveValue',
]);

export const DEFAULT_ADMIN_PATHS = ['/healthz', '/__'];

/** Helper hợp lệ duy nhất là tests/_qc/helpers, tính đúng theo độ sâu của file. */
export function isHelperImport(file: string, from: string): boolean {
  return /^\.\.?\//.test(from) && posix.normalize(posix.join(posix.dirname(file), from)) === '_qc/helpers';
}

export function analyzeSource(file: string, source: string, opts: GuardOptions): FileResult {
  const text = source.replace(/\r\n/g, '\n');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const violations: Violation[] = [];
  const tests: TestInfo[] = [];
  const uncountable: Uncountable[] = [];
  const declarations = new Map<ts.Node, TestInfo>();
  const adminPaths = opts.adminPaths ?? DEFAULT_ADMIN_PATHS;
  const tcPattern = new RegExp(`\\b${opts.pbi ?? '[A-Za-z0-9_]+'}-(?:api|ui)-\\d+\\b`);
  const infoParams = new Set<string>();

  const lineOf = (node: ts.Node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  const report = (rule: string, node: ts.Node | null, message: string, extra: Partial<Violation> = {}) =>
    violations.push({ rule, severity: 'error', file, line: node ? lineOf(node) : 1, message, ...extra });
  const doubt = (node: ts.Node | null, message: string) =>
    uncountable.push({ file, line: node ? lineOf(node) : 1, message });

  const parseErrors = (sf as unknown as { parseDiagnostics: ts.Diagnostic[] }).parseDiagnostics;
  if (parseErrors.length) {
    report('PARSE', null, `Lỗi cú pháp: ${ts.flattenDiagnosticMessageText(parseErrors[0]!.messageText, ' ')}`);
    doubt(null, 'File lỗi cú pháp nên số test đếm được có thể thiếu');
  }

  function visit(node: ts.Node): void {
    checkImports(node);
    checkIdentifier(node);
    checkMember(node);
    checkText(node);
    checkSwallow(node);
    if (ts.isCallExpression(node)) {
      checkTestDeclaration(node);
      if (isExpectCall(node)) checkExpect(node);
    }
    ts.forEachChild(node, visit);
  }

  // G1, G2: import
  function checkImports(node: ts.Node): void {
    if (ts.isImportDeclaration(node)) {
      const from = (node.moduleSpecifier as ts.StringLiteral).text;
      if (from !== '@playwright/test' && !isHelperImport(file, from)) {
        report('G1', node, `Không được import "${from}"; helper của engine phải trỏ đúng tests/_qc/helpers`);
      }
      const named = node.importClause?.namedBindings;
      if (named && ts.isNamedImports(named)) {
        for (const el of named.elements) {
          const original = el.propertyName?.text;
          const renamed = original !== undefined && original !== el.name.text;
          if (renamed && (original === 'test' || original === 'expect')) {
            report('G4', el, `Không được đổi tên "${original}" khi import`);
            if (original === 'test') doubt(el, '"test" bị import dưới tên khác');
          }
          if ((el.name.text === 'test' || el.name.text === 'expect') && (renamed || from !== '@playwright/test')) {
            report('G4', el, `"${el.name.text}" chỉ được lấy nguyên tên từ @playwright/test`);
          }
        }
      }
      if (named && ts.isNamespaceImport(named)) report('G1', node, 'Không dùng import * as');
    }
    if (ts.isImportEqualsDeclaration(node)) report('G2', node, 'Không dùng import = require()');
    if (ts.isExportDeclaration(node) && node.moduleSpecifier) report('G2', node, 'Không dùng export from');
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      report('G2', node, 'Không dùng import() động');
    }
  }

  // G2, G3, G4, G6: tên toàn cục
  function checkIdentifier(node: ts.Node): void {
    if (!ts.isIdentifier(node) || !isReference(node)) return;
    const name = node.text;
    if (BANNED_GLOBALS.has(name)) report('G2', node, `Không được dùng "${name}"`);
    if (NETWORK_GLOBALS.has(name)) report('G3', node, `Không được dùng "${name}" toàn cục; dùng fixture request của Playwright`);
    if (name === 'setTimeout') report('G6', node, 'Không chờ bằng setTimeout');
    if (name === 'test' || name === 'expect') {
      const p = node.parent;
      const direct = (ts.isCallExpression(p) || ts.isPropertyAccessExpression(p) || ts.isElementAccessExpression(p))
        && p.expression === node;
      if (!direct) {
        report('G4', node, `Không được khai báo lại, gán hay truyền "${name}" đi nơi khác`);
        if (name === 'test') doubt(node, '"test" bị gán hoặc truyền đi nơi khác');
      }
    }
  }

  // G2, G4, G6: truy cập thành viên
  function checkMember(node: ts.Node): void {
    let name: string | null = null;
    if (ts.isPropertyAccessExpression(node)) name = node.name.text;
    else if (ts.isElementAccessExpression(node)) {
      const arg = node.argumentExpression;
      if (ts.isStringLiteralLike(arg)) name = arg.text;
      else if (ts.isBinaryExpression(arg) || ts.isTemplateExpression(arg) || ts.isCallExpression(arg)) {
        report('G2', node, 'Không truy cập thành viên bằng tên ghép lúc chạy');
      }
    }
    if (name === null) return;
    const access = node as ts.PropertyAccessExpression | ts.ElementAccessExpression;
    const root = rootName(access.expression);
    if (name === 'constructor') report('G2', node, 'Không được truy cập .constructor');
    if (root && (root === 'test' || root === 'describe' || infoParams.has(root)) && TEST_MODIFIERS.has(name)) {
      report('G4', node, `Cấm ${root}…${name}`);
    }
    if (root === 'test' && name === 'extend') report('G4', node, 'Không dùng test.extend');
    const base = ts.isIdentifier(access.expression) ? access.expression.text : null;
    if (base === 'expect' && (name === 'extend' || name === 'configure')) report('G4', node, `Không dùng expect.${name}`);
    if (base === 'test' && name === 'use') report('G4', node, 'Không dùng test.use');
    if ((root === 'test' || root === 'describe') && name === 'configure') report('G4', node, 'Không dùng test.describe.configure');
    if (base === 'test') {
      const p = node.parent;
      const used = (ts.isCallExpression(p) || ts.isPropertyAccessExpression(p)) && p.expression === node;
      const computed = ts.isElementAccessExpression(node) && !ts.isStringLiteralLike(node.argumentExpression);
      if (computed || name === 'call' || name === 'apply' || name === 'bind' || (name === 'describe' && !used)) {
        report('G4', node, 'Chỉ gọi test và test.describe trực tiếp');
        doubt(node, 'test được gọi gián tiếp');
      }
    }
    if (BANNED_METHODS.has(name)) {
      const called = ts.isCallExpression(node.parent) && node.parent.expression === node;
      if (called || root === 'page' || root === 'context' || root === 'browser') {
        report('G6', node, `Không được dùng .${name}()`);
      }
    }
  }

  // G3, G6: URL và đường dẫn quản trị trong chuỗi
  function checkText(node: ts.Node): void {
    const isText = ts.isStringLiteralLike(node) || ts.isTemplateHead(node)
      || ts.isTemplateMiddle(node) || ts.isTemplateTail(node);
    if (!isText || ts.isImportDeclaration(node.parent)) return;
    const value = (node as ts.LiteralLikeNode).text;
    const url = /^\s*(?:[a-z][a-z0-9+.-]*:)?\/\/([^/?#\s]*)/i.exec(value);
    if (url && !isTestData(node)) {
      const host = url[1]!.replace(/^.*@/, '').replace(/:\d*$/, '').toLowerCase();
      if (!opts.allowedHosts.includes(host)) {
        report('G3', node, host ? `Host "${host}" không nằm trong allowedHosts` : 'URL có host ghép lúc chạy');
      }
    }
    const admin = adminPaths.find((p) => value.includes(p));
    if (admin) report('G6', node, `Không gọi đường dẫn quản trị "${admin}" trực tiếp; dùng helper của engine`);
    if (opts.secrets?.some((s) => value.includes(s))) report('G6', node, 'Không dùng token reset trong test; dùng helper của engine');
  }

  // G8: không được nuốt lỗi của expect
  function checkSwallow(node: ts.Node): void {
    const message = 'Không bọc expect bằng .then, .catch hay Promise.allSettled/any/race';
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const name = memberName(node);
      if ((name === 'then' || name === 'catch') && containsExpect(node.expression)) report('G8', node, message);
    }
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
    const { expression: owner, name } = node.expression;
    const handlers = name.text === 'catch' ? node.arguments.slice(0)
      : name.text === 'then' ? node.arguments.slice(1)
      : ts.isIdentifier(owner) && owner.text === 'Promise' && ['allSettled', 'any', 'race'].includes(name.text)
        ? node.arguments.slice(0) : [];
    if (handlers.some(containsExpect)) report('G8', node, message);
  }

  // G5: mọi expect, kể cả trong hook và hàm dùng chung
  function checkExpect(call: ts.CallExpression): void {
    const found = matcherOf(call);
    const subject = call.arguments[0];
    if (!found || !subject) return;
    let test: string | undefined;
    for (let p: ts.Node = call; p && !test; p = p.parent) test = declarations.get(p)?.title;
    const poll = ts.isPropertyAccessExpression(call.expression) && call.expression.name.text === 'poll';
    if (isConstant(subject)) report('G5', call, 'Assertion trên hằng số không kiểm gì', { test });
    if (comparesItself(sf, subject, found)) report('G5', call, 'Assertion so một biểu thức với chính nó', { test });
    if ((poll || found.async || ASYNC_MATCHERS.has(found.matcher)) && !isAwaited(found.call)) {
      report('G5', call, `Thiếu await trước expect(...).${found.matcher}`, { test });
    }
  }

  // G5, G7, G8: từng test
  function checkTestDeclaration(call: ts.CallExpression): void {
    const callee = call.expression;
    const plain = ts.isIdentifier(callee) && callee.text === 'test';
    const modified = ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)
      && callee.expression.text === 'test' && TEST_MODIFIERS.has(callee.name.text);
    if (!plain && !modified) return;
    const first = call.arguments[0];
    const last = call.arguments[call.arguments.length - 1];
    const body = last && (ts.isArrowFunction(last) || ts.isFunctionExpression(last)) ? last : null;
    if (call.arguments.length < 2 || !first) return;
    if (modified && !body) return; // test.skip(điều kiện, lý do): đã báo G4

    const staticTitle = ts.isStringLiteralLike(first) ? first.text : null;
    const title = staticTitle ?? `<tiêu đề động dòng ${lineOf(call)}>`;
    const tcId = staticTitle ? (tcPattern.exec(staticTitle)?.[0] ?? null) : null;
    const info: TestInfo = { file, title, tcId, line: lineOf(call), assertions: [], body: bodyText(call, sf), fingerprint: '' };
    info.fingerprint = fingerprintOf(call, sf, file);
    tests.push(info);
    declarations.set(call, info);
    const why = uncountableReason(call);
    if (why) doubt(call, why);

    if (staticTitle === null) report('G5', call, 'Tiêu đề test phải là chuỗi cố định', { test: title });
    else if (!tcId) report('G5', call, `Tiêu đề thiếu TC-ID${opts.pbi ? ` của PBI ${opts.pbi}` : ''}`, { test: title });
    if (!body) {
      report('G5', call, 'Thân test phải viết ngay tại chỗ', { test: title });
      return;
    }
    const second = body.parameters[1];
    if (second && ts.isIdentifier(second.name)) infoParams.add(second.name.text);

    walkBody(body, body, info);

    if (info.assertions.length === 0) report('G5', call, 'Test không có expect nào kèm matcher', { test: title });
    else if (!commentsIn(call, sf).some((c) => SPEC_COMMENT.test(c))) {
      report('G7', call, 'Test không có chú thích "// spec: <nguồn>"', { test: title });
    }
  }

  function walkBody(node: ts.Node, body: ts.FunctionLikeDeclaration, info: TestInfo): void {
    if (ts.isReturnStatement(node) && enclosingFunction(node) === body) {
      report('G8', node, 'Không return sớm trong test', { test: info.title });
    }
    if (ts.isCallExpression(node) && isExpectCall(node)) readAssertion(node, body, info);
    ts.forEachChild(node, (child) => walkBody(child, body, info));
  }

  function readAssertion(call: ts.CallExpression, body: ts.Node, info: TestInfo): void {
    const found = matcherOf(call);
    if (!found) {
      report('G5', call, 'expect() không có matcher', { test: info.title });
      return;
    }
    const clean = (node: ts.Node) => node.getText(sf).replace(/\s+/g, ' ');
    const mode = ts.isPropertyAccessExpression(call.expression) ? `.${call.expression.name.text}` : '';
    info.assertions.push({
      subject: `expect${mode}(${call.arguments.map(clean).join(', ')})`,
      matcher: found.matcher, negated: found.negated, expected: found.call.arguments.map(clean).join(', '),
      line: lineOf(call),
      matcherLine: sf.getLineAndCharacterOfPosition(found.access.name.getStart(sf)).line + 1,
      spec: specOf(found.call),
    });
    if (isConditional(found.call, body)) {
      report('G8', call, 'Assertion bị bọc trong điều kiện, try hoặc catch', { test: info.title });
    }
    if (!hasSpecComment(found.call)) {
      report('G7', call, 'Assertion không có "// spec:" ngay trước hoặc cùng dòng', { severity: 'warning', test: info.title });
    }
  }

  /** Chú thích spec ngay trước hoặc cùng dòng, kể cả trước từng phần tử trong một câu lệnh (ví dụ Promise.all). */
  function specOf(node: ts.Node): string {
    const ranges = new Map<number, ts.CommentRange>();
    let current: ts.Node = node;
    for (;;) {
      for (const r of ts.getLeadingCommentRanges(text, current.getFullStart()) ?? []) ranges.set(r.pos, r);
      if (!current.parent || ts.isBlock(current.parent) || ts.isSourceFile(current.parent)) break;
      current = current.parent;
    }
    for (const r of ts.getTrailingCommentRanges(text, current.getEnd()) ?? []) ranges.set(r.pos, r);
    return [...ranges.values()].sort((a, b) => a.pos - b.pos)
      .flatMap((r) => /^\/\/\s*spec:(.*)$/.exec(text.slice(r.pos, r.end))?.[1]?.trim() || []).join('; ');
  }

  function hasSpecComment(node: ts.Node): boolean {
    let stmt: ts.Node = node;
    while (stmt.parent && !ts.isBlock(stmt.parent) && !ts.isSourceFile(stmt.parent)) stmt = stmt.parent;
    const ranges = [
      ...(ts.getLeadingCommentRanges(text, stmt.getFullStart()) ?? []),
      ...(ts.getTrailingCommentRanges(text, stmt.getEnd()) ?? []),
    ];
    return ranges.some((r) => SPEC_COMMENT.test(text.slice(r.pos, r.end)));
  }

  visit(sf);
  if (tests.length === 0) report('G5', null, 'File không khai báo test nào');
  return { file, tests, violations, uncountable };
}

/** Phân tích cả bộ test, kèm kiểm tra TC-ID và tiêu đề trùng giữa các file. */
export function analyzeSuite(files: { file: string; text: string }[], opts: GuardOptions): FileResult[] {
  const results = files.map((f) => analyzeSource(f.file, f.text, opts));
  const seen = new Map<string, string>();
  for (const result of results) {
    for (const t of result.tests) {
      const key = t.tcId ?? t.title;
      const earlier = seen.get(key);
      if (earlier) {
        result.violations.push({
          rule: 'G5', severity: 'error', file: result.file, line: t.line, test: t.title,
          message: `Trùng ${t.tcId ? 'TC-ID' : 'tiêu đề'} "${key}" với ${earlier}`,
        });
      } else seen.set(key, `${t.file}:${t.line}`);
    }
  }
  return results;
}

/**
 * G8: so bộ test hiện tại với bản đóng băng.
 * "frozen" là các test đã pass hoặc assertion fail ở lần chạy đầy đủ đầu tiên: thân phải giữ nguyên.
 */
export function compareSuites(before: FileResult[], after: FileResult[], frozen: ReadonlySet<string> = new Set()): Violation[] {
  const violations: Violation[] = [];
  const index = new Map(after.flatMap((r) => r.tests).map((t) => [t.tcId ?? t.title, t]));
  for (const old of before.flatMap((r) => r.tests)) {
    const now = index.get(old.tcId ?? old.title);
    const add = (message: string, severity: Violation['severity'] = 'error') => violations.push({
      rule: 'G8', severity, file: (now ?? old).file, line: (now ?? old).line, test: old.title, message,
    });
    if (!now) {
      add('Test đã bị xóa hoặc đổi TC-ID');
      continue;
    }
    if (now.fingerprint !== old.fingerprint) {
      if (frozen.has(old.tcId ?? old.title)) {
        violations.push({
          rule: 'G8', severity: 'error', scope: 'test', file: now.file, line: now.line, test: old.title,
          message: 'Test đã pass hoặc assertion fail ở lần chạy đầy đủ đầu tiên: không được đổi thân, hook hay hàm dùng chung của nó',
        });
      } else if (now.body === old.body) add('Hook hoặc khai báo dùng chung mà test dựa vào đã đổi', 'warning');
    }
    if (now.assertions.length < old.assertions.length) {
      add(`Số assertion giảm từ ${old.assertions.length} xuống ${now.assertions.length}`);
    }
    if (countStrong(now) < countStrong(old)) add('Matcher bị nới lỏng');
    if (countWildcards(now) > countWildcards(old)) add('Thêm expect.any hoặc expect.anything làm kỳ vọng lỏng hơn');
    const remaining = now.assertions.map(signature);
    const changed = old.assertions.map(signature).filter((s) => {
      const i = remaining.indexOf(s);
      if (i < 0) return true;
      remaining.splice(i, 1);
      return false;
    });
    if (changed.length) {
      add(`Kỳ vọng đã đổi, cần trích đặc tả trong repairs.md. Trước: ${changed.join('; ')}. Sau: ${remaining.join('; ')}`, 'warning');
    }
  }
  return violations;
}

const signature = (a: Assertion) => `${a.subject}.${a.negated ? 'not.' : ''}${a.matcher}(${a.expected})`;
const countStrong = (t: TestInfo) => t.assertions.filter((a) => !a.negated && !WEAK_MATCHERS.has(a.matcher)).length;
const countWildcards = (t: TestInfo) =>
  t.assertions.reduce((n, a) => n + (a.expected.match(/expect\.any(thing)?\(/g)?.length ?? 0), 0);

function isReference(node: ts.Identifier): boolean {
  const p = node.parent;
  if (ts.isPropertyAccessExpression(p) && p.name === node) return false;
  if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p)) && p.name === node) return false;
  if (ts.isBindingElement(p) && p.propertyName === node) return false;
  if (ts.isImportSpecifier(p) || ts.isTypeReferenceNode(p) || ts.isQualifiedName(p)) return false;
  return true;
}

function rootName(node: ts.Expression): string | null {
  let current: ts.Expression = node;
  while (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current) || ts.isCallExpression(current)) {
    current = current.expression;
  }
  return ts.isIdentifier(current) ? current.text : null;
}

function isExpectCall(call: ts.CallExpression): boolean {
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text === 'expect';
  return ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)
    && callee.expression.text === 'expect' && (callee.name.text === 'soft' || callee.name.text === 'poll');
}

/** Biểu thức không phụ thuộc gì vào app: literal và phép tính trên literal. */
function isConstant(node: ts.Expression): boolean {
  if (ts.isLiteralExpression(node)) return true;
  if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword
    || node.kind === ts.SyntaxKind.NullKeyword) return true;
  if (ts.isIdentifier(node)) return ['undefined', 'NaN', 'Infinity'].includes(node.text);
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)
    || ts.isSpreadElement(node) || ts.isPropertyAccessExpression(node)) return isConstant(node.expression);
  if (ts.isPrefixUnaryExpression(node)) return isConstant(node.operand);
  if (ts.isBinaryExpression(node)) return isConstant(node.left) && isConstant(node.right);
  if (ts.isTemplateExpression(node)) return node.templateSpans.every((span) => isConstant(span.expression));
  if (ts.isArrayLiteralExpression(node)) return node.elements.every(isConstant);
  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.every((p) => ts.isPropertyAssignment(p) && isConstant(p.initializer));
  }
  if (ts.isElementAccessExpression(node)) return isConstant(node.expression) && isConstant(node.argumentExpression);
  return ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
    && isConstant(node.expression.expression) && node.arguments.every(isConstant);
}

interface Matched {
  matcher: string;
  negated: boolean;
  async: boolean;
  access: ts.PropertyAccessExpression;
  call: ts.CallExpression;
}

function matcherOf(call: ts.CallExpression): Matched | null {
  let current: ts.Node = call;
  let negated = false;
  let async = false;
  while (ts.isPropertyAccessExpression(current.parent) && current.parent.expression === current) {
    const access: ts.PropertyAccessExpression = current.parent;
    const name = access.name.text;
    if (name === 'not' || name === 'resolves' || name === 'rejects') {
      negated ||= name === 'not';
      async ||= name !== 'not';
      current = access;
      continue;
    }
    const outer = access.parent;
    if (!ts.isCallExpression(outer) || outer.expression !== access) break;
    return { matcher: name, negated, async, access, call: outer };
  }
  return null;
}

function unwrap(node: ts.Expression): ts.Expression {
  return ts.isParenthesizedExpression(node) || ts.isAwaitExpression(node) || ts.isAsExpression(node)
    || ts.isNonNullExpression(node) ? unwrap(node.expression) : node;
}

function comparesItself(sf: ts.SourceFile, first: ts.Expression, found: Matched): boolean {
  const same = (a: ts.Expression, b: ts.Expression) => tokenText(unwrap(a), sf) === tokenText(unwrap(b), sf);
  let subject = unwrap(first);
  if (ts.isArrowFunction(subject) && !ts.isBlock(subject.body)) subject = unwrap(subject.body);
  if (ts.isBinaryExpression(subject)) {
    const op = subject.operatorToken.kind;
    if (op >= ts.SyntaxKind.EqualsEqualsToken && op <= ts.SyntaxKind.ExclamationEqualsEqualsToken
      && same(subject.left, subject.right)) return true;
  }
  const argument = found.call.arguments[0];
  if (!argument) return false;
  const expected = unwrap(argument);
  if (SELF_MATCHERS.has(found.matcher) && same(subject, expected)) return true;
  if (found.matcher === 'toHaveLength') {
    return ts.isPropertyAccessExpression(expected) && expected.name.text === 'length' && same(subject, expected.expression);
  }
  // Kỳ vọng đọc lại từ chính đối tượng đang kiểm, ví dụ toHaveText(await h.textContent()).
  return ASYNC_MATCHERS.has(found.matcher) && ts.isCallExpression(expected)
    && ts.isPropertyAccessExpression(expected.expression) && same(subject, expected.expression.expression);
}

function isAwaited(node: ts.Node): boolean {
  let current = node;
  while (ts.isParenthesizedExpression(current.parent)) current = current.parent;
  const p = current.parent;
  if (ts.isAwaitExpression(p)) return true;
  if (!ts.isArrayLiteralExpression(p) || !ts.isCallExpression(p.parent)) return false;
  const callee = p.parent.expression;
  return ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)
    && callee.expression.text === 'Promise' && callee.name.text === 'all' && isAwaited(p.parent);
}

function memberName(node: ts.PropertyAccessExpression | ts.ElementAccessExpression): string | null {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  return ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : null;
}

function containsExpect(node: ts.Node): boolean {
  return (ts.isCallExpression(node) && isExpectCall(node)) || (ts.forEachChild(node, (c) => containsExpect(c) || undefined) ?? false);
}

const isDescribe = (call: ts.CallExpression) => {
  let current: ts.Expression = call.expression;
  let described = false;
  while (ts.isPropertyAccessExpression(current)) {
    described ||= current.name.text === 'describe';
    current = current.expression;
  }
  return described && ts.isIdentifier(current) && current.text === 'test';
};

function uncountableReason(call: ts.CallExpression): string | null {
  for (let p: ts.Node = call.parent; p && !ts.isSourceFile(p); p = p.parent) {
    if (ts.isIterationStatement(p, false)) return 'Test khai báo trong vòng lặp';
    if (ts.isIfStatement(p) || ts.isSwitchStatement(p) || ts.isTryStatement(p) || ts.isConditionalExpression(p)) {
      return 'Test khai báo trong điều kiện hoặc try';
    }
    if (ts.isFunctionLike(p) && !(ts.isCallExpression(p.parent) && isDescribe(p.parent))) {
      return 'Test khai báo trong hàm không phải callback của test.describe';
    }
  }
  return null;
}

/** Chuỗi token của một nút: không phụ thuộc khoảng trắng, xuống dòng và chú thích. */
function tokenText(node: ts.Node, sf: ts.SourceFile): string {
  const out: string[] = [];
  forEachToken(node, sf, (token) => {
    const value = token.getText(sf);
    if (value) out.push(value);
  });
  return out.join(' ');
}

function forEachToken(node: ts.Node, sf: ts.SourceFile, visit: (token: ts.Node) => void): void {
  if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return;
  const children = node.getChildren(sf);
  if (children.length) for (const child of children) forEachToken(child, sf, visit);
  else visit(node);
}

/** Chú thích thật nằm trong nút (kể cả ngay trước nó). Chữ trong chuỗi không tính. */
function commentsIn(node: ts.Node, sf: ts.SourceFile): string[] {
  const found: string[] = [];
  forEachToken(node, sf, (token) => {
    for (const r of [...(ts.getLeadingCommentRanges(sf.text, token.pos) ?? []),
      ...(ts.getTrailingCommentRanges(sf.text, token.pos) ?? [])]) found.push(sf.text.slice(r.pos, r.end));
  });
  return found;
}

/** Phần thân của một khai báo test, bỏ tiêu đề. */
const bodyText = (call: ts.CallExpression, sf: ts.SourceFile) =>
  [call.expression, ...call.arguments.slice(1)].map((n) => tokenText(n, sf)).join(' ');

/** Thân test, hook của các phạm vi bao quanh, và những khai báo dùng chung mà chúng tham chiếu. */
function fingerprintOf(call: ts.CallExpression, sf: ts.SourceFile, file: string): string {
  const scopes: ts.NodeArray<ts.Statement>[] = [];
  const wrappers: string[] = [];
  for (let p: ts.Node = call.parent; p && !ts.isSourceFile(p); p = p.parent) {
    if (ts.isBlock(p) && ts.isFunctionLike(p.parent) && ts.isCallExpression(p.parent.parent) && isDescribe(p.parent.parent)) {
      scopes.unshift(p.statements);
      wrappers.unshift(tokenText(p.parent.parent.expression, sf));
    }
  }
  scopes.unshift(sf.statements);

  const always: ts.Node[] = []; // hook và câu lệnh có tác dụng phụ
  const declared: { name: string; text: string; node?: ts.Node }[] = [];
  const bound = (name: ts.BindingName): string[] => ts.isIdentifier(name) ? [name.text]
    : name.elements.flatMap((e) => ts.isBindingElement(e) ? bound(e.name) : []);
  for (const statement of scopes.flatMap((s) => [...s])) {
    if (ts.isImportDeclaration(statement)) {
      const from = (statement.moduleSpecifier as ts.StringLiteral).text;
      const source = from.startsWith('.') ? posix.join(posix.dirname(file), from) : from;
      const named = statement.importClause?.namedBindings;
      if (named && ts.isNamedImports(named)) {
        for (const el of named.elements) {
          declared.push({ name: el.name.text, text: `${el.propertyName?.text ?? el.name.text} as ${el.name.text} from ${source}` });
        }
      } else always.push(statement);
    } else if (ts.isVariableStatement(statement)) {
      const value = tokenText(statement, sf);
      for (const d of statement.declarationList.declarations) {
        for (const name of bound(d.name)) declared.push({ name, text: value, node: statement });
      }
    } else if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement) || ts.isEnumDeclaration(statement))
      && statement.name) {
      declared.push({ name: statement.name.text, text: tokenText(statement, sf), node: statement });
    } else if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) || ts.isEmptyStatement(statement)) {
      continue;
    } else if (ts.isExpressionStatement(statement) && ts.isCallExpression(statement.expression)) {
      const inner = statement.expression;
      const callee = inner.expression;
      const isTest = (ts.isIdentifier(callee) && callee.text === 'test')
        || (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)
          && callee.expression.text === 'test' && TEST_MODIFIERS.has(callee.name.text));
      if (!isTest && !isDescribe(inner)) always.push(statement);
    } else always.push(statement);
  }

  const used = new Set<string>();
  const queue: ts.Node[] = [call, ...always];
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) {
      for (const d of declared) {
        if (d.name !== node.text || used.has(d.text)) continue;
        used.add(d.text);
        if (d.node) queue.push(d.node);
      }
    }
    ts.forEachChild(node, visit);
  };
  for (let i = 0; i < queue.length; i++) visit(queue[i]!);
  const hooks = always.map((n) => tokenText(n, sf));
  return JSON.stringify([wrappers, bodyText(call, sf), hooks, [...used].sort()]);
}

function enclosingFunction(node: ts.Node): ts.Node | undefined {
  let current = node.parent;
  while (current && !ts.isFunctionLike(current)) current = current.parent;
  return current;
}

function isConditional(node: ts.Node, stop: ts.Node): boolean {
  for (let child = node, p = node.parent; p && child !== stop; child = p, p = p.parent) {
    if (ts.isIfStatement(p) && child !== p.expression) return true;
    if (ts.isTryStatement(p) || ts.isCatchClause(p) || ts.isSwitchStatement(p)) return true;
    if (ts.isConditionalExpression(p) && child !== p.condition) return true;
    if (ts.isBinaryExpression(p) && child === p.right) {
      const op = p.operatorToken.kind;
      if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.BarBarToken
        || op === ts.SyntaxKind.QuestionQuestionToken) return true;
    }
    if (ts.isPropertyAccessExpression(p) && p.name.text === 'catch') return true;
  }
  return false;
}

/** Chuỗi nằm trong dữ liệu gửi đi hoặc trong kỳ vọng thì không phải địa chỉ được gọi. */
function isTestData(node: ts.Node): boolean {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))
      && PAYLOAD_KEYS.has(p.name.text)) return true;
    if (ts.isCallExpression(p) && ts.isPropertyAccessExpression(p.expression)) {
      const root = p.expression.expression;
      if (ts.isCallExpression(root) || ts.isPropertyAccessExpression(root)) {
        if (rootName(root) === 'expect') return true;
      }
    }
  }
  return false;
}
