// Kiểm tĩnh file test bằng AST (quy tắc G1–G8 trong docs/SPEC.md mục 7.1).
// Đây là lớp chặn lỗi toàn vẹn, không phải sandbox: mã cố tình né vẫn có thể lọt.
import ts from 'typescript';

export interface Violation {
  rule: string;
  severity: 'error' | 'warning';
  file: string;
  line: number;
  message: string;
  test?: string;
}

export interface Assertion {
  matcher: string;
  negated: boolean;
  expected: string;
  line: number;
}

export interface TestInfo {
  file: string;
  title: string;
  tcId: string | null;
  line: number;
  assertions: Assertion[];
}

export interface FileResult {
  file: string;
  tests: TestInfo[];
  violations: Violation[];
}

export interface GuardOptions {
  allowedHosts: string[];
  adminPaths?: string[];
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
const HELPER_IMPORT = /^(\.\.?\/)+_qc\/[\w-]+$/;

export function analyzeSource(file: string, text: string, opts: GuardOptions): FileResult {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const violations: Violation[] = [];
  const tests: TestInfo[] = [];
  const adminPaths = opts.adminPaths ?? ['/healthz', '/__'];
  const tcPattern = new RegExp(`\\b${opts.pbi ?? '[A-Za-z0-9_]+'}-(?:api|ui)-\\d+\\b`);
  const infoParams = new Set<string>();

  const lineOf = (node: ts.Node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  const report = (rule: string, node: ts.Node | null, message: string, extra: Partial<Violation> = {}) =>
    violations.push({ rule, severity: 'error', file, line: node ? lineOf(node) : 1, message, ...extra });

  const parseErrors = (sf as unknown as { parseDiagnostics: ts.Diagnostic[] }).parseDiagnostics;
  if (parseErrors.length) {
    report('PARSE', null, `Lỗi cú pháp: ${ts.flattenDiagnosticMessageText(parseErrors[0]!.messageText, ' ')}`);
  }

  function visit(node: ts.Node): void {
    checkImports(node);
    checkIdentifier(node);
    checkMember(node);
    checkText(node);
    if (ts.isCallExpression(node)) checkTestDeclaration(node);
    ts.forEachChild(node, visit);
  }

  // G1, G2: import
  function checkImports(node: ts.Node): void {
    if (ts.isImportDeclaration(node)) {
      const from = (node.moduleSpecifier as ts.StringLiteral).text;
      if (from !== '@playwright/test' && !HELPER_IMPORT.test(from)) {
        report('G1', node, `Không được import "${from}"`);
      }
      const named = node.importClause?.namedBindings;
      if (named && ts.isNamedImports(named)) {
        for (const el of named.elements) {
          const original = el.propertyName?.text;
          if (original && original !== el.name.text && (original === 'test' || original === 'expect')) {
            report('G4', el, `Không được đổi tên "${original}" khi import`);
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
    if (name === 'test') {
      const p = node.parent;
      const direct = (ts.isCallExpression(p) || ts.isPropertyAccessExpression(p) || ts.isElementAccessExpression(p))
        && p.expression === node;
      if (!direct) report('G4', node, 'Không được gán hay truyền "test" đi nơi khác');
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
    const info: TestInfo = { file, title, tcId, line: lineOf(call), assertions: [] };
    tests.push(info);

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
    else if (!SPEC_COMMENT.test(call.getFullText(sf))) {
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
    let current: ts.Node = call;
    let negated = false;
    while (ts.isPropertyAccessExpression(current.parent) && current.parent.expression === current) {
      const access: ts.PropertyAccessExpression = current.parent;
      const name = access.name.text;
      if (name === 'not' || name === 'resolves' || name === 'rejects') {
        negated ||= name === 'not';
        current = access;
        continue;
      }
      const matcherCall = access.parent;
      if (!ts.isCallExpression(matcherCall) || matcherCall.expression !== access) break;
      const expected = matcherCall.arguments.map((a) => a.getText(sf).replace(/\s+/g, ' ')).join(', ');
      info.assertions.push({ matcher: name, negated, expected, line: lineOf(call) });

      const subject = call.arguments[0];
      if (subject && isConstant(subject)) report('G5', call, 'Assertion trên hằng số không kiểm gì', { test: info.title });
      if (isConditional(matcherCall, body)) {
        report('G8', call, 'Assertion bị bọc trong điều kiện, try hoặc catch', { test: info.title });
      }
      if (!hasSpecComment(matcherCall)) {
        report('G7', call, 'Assertion không có "// spec:" ngay trước hoặc cùng dòng', { severity: 'warning', test: info.title });
      }
      return;
    }
    report('G5', call, 'expect() không có matcher', { test: info.title });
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
  return { file, tests, violations };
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

/** G8: so bộ test hiện tại với bản đóng băng. */
export function compareSuites(before: FileResult[], after: FileResult[]): Violation[] {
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

const signature = (a: Assertion) => `${a.negated ? 'not.' : ''}${a.matcher}(${a.expected})`;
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

function isConstant(node: ts.Expression): boolean {
  return ts.isLiteralExpression(node)
    || node.kind === ts.SyntaxKind.TrueKeyword
    || node.kind === ts.SyntaxKind.FalseKeyword
    || node.kind === ts.SyntaxKind.NullKeyword;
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
