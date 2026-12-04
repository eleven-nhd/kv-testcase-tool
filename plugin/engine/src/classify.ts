// Phân loại một lượt chạy test từ dữ liệu thô do reporter của engine ghi.
// Chỉ passed và assertion_failure được tính là "chạy được".
export type TestClass =
  | 'passed' | 'assertion_failure' | 'element_mismatch' | 'vacuous'
  | 'locator_error' | 'script_error' | 'harness_error' | 'timeout'
  | 'load_error' | 'rejected' | 'skipped' | 'missing' | 'env_error';

export const EXECUTABLE: ReadonlySet<TestClass> = new Set<TestClass>(['passed', 'assertion_failure']);
/** Ứng viên nghi lỗi: người dùng được xác nhận hoặc bác. */
export const SUSPECT: ReadonlySet<TestClass> = new Set<TestClass>(['assertion_failure', 'element_mismatch']);

/** Một lượt chạy như reporter ghi lại. */
export interface RawResult {
  status: string;
  errors: string[];
  expects: number; // bước expect đã chạy xong trong thân test, không tính hook
  swallowed: number; // bước expect fail (kể cả trong hook), chỉ tính bước ngoài cùng
  hookFailed: boolean;
  lines: number[]; // dòng trong file test của các bước expect đã chạy
}

export const stripAnsi = (text: string) => text.replace(/\u001b\[[0-9;]*m/g, '');

// Dòng đầu đề của một matcher. Dòng trong diff luôn có tiền tố nên không khớp, dù chứa dữ liệu của app.
const MATCHER = /^(?:\w*Error: |Timed out \d+ms waiting for )?expect(?:\.soft|\.poll)?\((locator|page|received|response)?[^)\n]*\)(?:\.(?:not|resolves|rejects))*\.(\w+)/m;
const MATCHER_MISUSE = /^(?:\w*Error: )?expect\([^\n]*\n\nMatcher error:/m;
const ELEMENT = /^(?:Error: strict mode violation:|(?:Error|Received): <?element\(s\) not found>?$)/m;
// Các mẫu dưới đây chỉ so với dòng đầu của lỗi.
const ENVIRONMENT = /^(?:Error: QC_(?:RESET|SEED)_FAILED:|(?:\w*Error: )?(?:apiRequestContext\.\w+: connect ECONNREFUSED|(?:page|frame)\.\w+: net::ERR_CONNECTION_REFUSED|browserType\.\w+: Executable doesn't exist))/;
const SCRIPT = /^(?:Error: )?(?:TypeError|ReferenceError|SyntaxError|RangeError)\b|^Error: \w+ can be only used with/;
const ACTION = /^(?:\w*Error: )?(?:(?:locator|elementHandle|keyboard|mouse|touchscreen)\.\w+|(?:page|frame)\.(?:click|dblclick|fill|check|uncheck|setChecked|selectOption|press|type|hover|tap|focus|setInputFiles|dragAndDrop|dispatchEvent|waitForSelector|textContent|innerText|innerHTML|inputValue|getAttribute|isChecked)):/;
const TIMEOUT = /^(?:TimeoutError:|Test timeout of )/;

type Kind = 'environment' | 'script' | 'action' | 'element' | 'assertion' | 'timeout' | 'other';

function kindOf(message: string): Kind {
  const text = stripAnsi(message).replaceAll('\r\n', '\n');
  const head = text.split('\n', 1)[0]!;
  if (MATCHER_MISUSE.test(text)) return 'script';
  const matcher = MATCHER.exec(text);
  if (matcher) {
    const onPage = matcher[1] === 'locator' || matcher[1] === 'page';
    // toHaveCount sai số lượng là kỳ vọng không đạt, kể cả khi đếm được 0.
    return onPage && matcher[2] !== 'toHaveCount' && ELEMENT.test(text) ? 'element' : 'assertion';
  }
  if (ENVIRONMENT.test(head)) return 'environment';
  if (SCRIPT.test(head)) return 'script';
  if (ACTION.test(head)) return 'action';
  if (TIMEOUT.test(head)) return 'timeout';
  return 'other';
}

export function classify(result: RawResult): TestClass {
  if (result.status === 'passed') return result.expects === 0 || result.swallowed > 0 ? 'vacuous' : 'passed';
  if (result.status === 'skipped') return 'skipped';
  const kinds = new Set(result.errors.map(kindOf));
  if (kinds.has('environment')) return 'env_error';
  if (kinds.has('script')) return 'script_error';
  if (result.hookFailed) return 'harness_error';
  if (result.status === 'timedOut') return 'timeout';
  if (kinds.has('action')) return 'locator_error';
  if (kinds.has('timeout')) return 'timeout';
  if (kinds.has('other') || kinds.size === 0) return 'harness_error';
  return kinds.has('element') ? 'element_mismatch' : 'assertion_failure';
}

export function describeVacuous(result: RawResult): string {
  return result.swallowed > 0
    ? 'Test pass nhưng có expect đã fail rồi bị nuốt'
    : 'Test pass nhưng không có expect nào chạy trong thân test';
}
