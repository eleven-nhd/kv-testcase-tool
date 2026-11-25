import type { TestResult } from '../run/playwright.js';

/**
 * - passed:            test ran and all assertions held
 * - assertion_failure: test ran to an expectation and the expectation was false (executable test)
 * - script_error:      test could not run as written (TypeError, bad selector, timeout, ...) - NOT executable
 * - skipped:           not run
 *
 * Whether an assertion_failure is a real application bug or a wrong test is decided later by
 * comparing with the clean app (see eval/evaluate.ts), not here.
 */
export type Outcome = 'passed' | 'assertion_failure' | 'script_error' | 'skipped';

const ASSERTION = /(^|\n)\s*(Error: )?expect\(|\bExpected( substring| pattern)?:|\bReceived( string)?:/;

export function classify(r: Pick<TestResult, 'status' | 'error'>): Outcome {
  if (r.status === 'passed') return 'passed';
  if (r.status === 'skipped' || r.status === 'interrupted') return 'skipped';
  if (r.status === 'timedOut') return 'script_error';
  return r.error && ASSERTION.test(r.error) ? 'assertion_failure' : 'script_error';
}
