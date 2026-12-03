// Phân loại một lần chạy test. Chỉ passed và assertion_failure được tính là "chạy được".
export type TestClass =
  | 'passed' | 'assertion_failure'
  | 'locator_error' | 'script_error' | 'harness_error' | 'timeout'
  | 'load_error' | 'rejected' | 'skipped' | 'missing' | 'env_error';

export const EXECUTABLE: ReadonlySet<TestClass> = new Set<TestClass>(['passed', 'assertion_failure']);

export const stripAnsi = (text: string) => text.replace(/\u001b\[[0-9;]*m/g, '');

const ENVIRONMENT = /QC_RESET_FAILED|ECONNREFUSED|ERR_CONNECTION_REFUSED|Executable doesn't exist/;
const LOCATOR = /element\(s\) not found|strict mode violation|resolved to 0 elements/;
const SCRIPT = /^(?:Error: )?(?:TypeError|ReferenceError|SyntaxError|RangeError)\b|Matcher error|is not a function/;
const ASSERTION = /\bexpect(?:\.soft|\.poll)?\([^)\n]*\)(?:\.(?:not|resolves|rejects))*\.\w+/;

export function classify(status: string, messages: string[]): TestClass {
  if (status === 'passed') return 'passed';
  if (status === 'skipped') return 'skipped';
  const clean = messages.map(stripAnsi);
  const all = clean.join('\n');
  if (ENVIRONMENT.test(all)) return 'env_error';
  const first = clean[0] ?? '';
  // Không tìm thấy phần tử là lỗi của test, kể cả khi lời báo đến từ expect().
  if (LOCATOR.test(first)) return 'locator_error';
  if (/waiting for (?:locator|getBy)/.test(all) && /[Tt]imeout/.test(all) && !ASSERTION.test(first)) return 'locator_error';
  if (status === 'timedOut') return 'timeout';
  if (SCRIPT.test(first)) return 'script_error';
  if (ASSERTION.test(first)) return 'assertion_failure';
  return 'harness_error';
}
