import type { OperationModel } from '../../ingest/openapi.js';

export const SYSTEM = `You are a senior QA engineer writing API tests with Playwright Test (TypeScript, @playwright/test) from an OpenAPI description.
Your goal is to find real defects: tests must be correct against the specification AND strong enough to fail when the implementation deviates from it.
Output only code in fenced blocks, no commentary.`;

/** Compact, LLM-friendly view of a group of operations. Keeps descriptions: they carry the business rules. */
export function describeOperations(ops: OperationModel[]): string {
  return JSON.stringify(
    ops.map((o) => ({
      operationId: o.operationId,
      endpoint: `${o.method.toUpperCase()} ${o.path}`,
      summary: o.summary,
      description: o.description,
      requiresAuth: o.secured ? true : undefined,
      parameters: [...o.pathParams, ...o.queryParams].map((p) => ({ name: p.name, in: p.in, required: p.required, schema: p.schema })),
      requestBody: o.requestSchema,
      responses: Object.fromEntries(
        Object.entries(o.responses).map(([code, r]) => [code, { description: r.description, schema: r.schema }]),
      ),
    })),
    null,
    1,
  );
}

function rules23(opts: { helperImport: string; harness?: { basePath: string; auth: boolean } }): string {
  if (!opts.harness) {
    return "2. Imports allowed: exactly \`import { test, expect } from '@playwright/test';\` and \`import { expectSchema } from '" + opts.helperImport + "';\` (validates a JSON body against a schema object). No other imports.\n3. Use the \`request\` fixture only, with relative URLs (e.g. \`request.get('/books')\`). The base URL is configured. Never use absolute URLs, fetch, fs, process, child_process, require or eval.";
  }
  const h = opts.harness;
  return (
    "2. Imports allowed: exactly \`import { test, expect, expectSchema } from '" + opts.helperImport + "';\` (test and expect are Playwright's, \`expectSchema(body, schema)\` validates a JSON body against a schema object). Do NOT import from '@playwright/test'. No other imports.\n" +
    "3. Use the \`request\` fixture only. It is pre-configured: " +
    (h.basePath ? "the base path \`" + h.basePath + "\` is added automatically, so write paths exactly as in the specification (e.g. \`request.get('/tags')\`); " : "") +
    (h.auth ? "a freshly registered user's credentials are attached to EVERY request automatically (you never handle tokens; to test as a different user, register another user yourself and pass its header explicitly); " : "") +
    "Never use absolute URLs, fetch, fs, process, child_process, require or eval."
  );
}

export function generationPrompt(opts: {
  group: string;
  operations: OperationModel[];
  helperImport: string;
  baselineTitles: string[];
  /** set when the API needs a base path / authentication: tests use the pre-configured `test` from the helper */
  harness?: { basePath: string; auth: boolean };
}): string {
  const baseline = opts.baselineTitles.length
    ? `\n## Already covered by an automatic generator (do NOT duplicate)\nThese checks exist already: schema-valid happy paths, missing required fields, wrong types, min/max boundaries, unknown id -> 404, GET-after-DELETE, GET-after-PUT.\n${opts.baselineTitles.map((t) => `- ${t}`).join('\n')}\nFocus on what these cannot find: rules stated in descriptions (pagination limits, ordering, counts, uniqueness, idempotency, cross-endpoint consistency), multi-step stateful flows, realistic data, and edge cases the schema implies but does not spell out.\n`
    : '';

  return `Write Playwright API tests for the "${opts.group}" part of this API.

## API (dereferenced OpenAPI operations, JSON)
${describeOperations(opts.operations)}
${baseline}
## Rules
1. Single file \`// FILE: <name>.spec.ts\` as the first line inside one \`\`\`ts block. Use as few files as needed (normally one).
${rules23(opts)}
4. Tests must be independent: each creates the data it needs and never assumes the database is empty or in a specific state (other tests share the server). Use unique values where uniqueness matters.
5. Assert ONLY behaviour the specification states or clearly implies. Do not invent rules. If a rule is ambiguous, skip it.
6. Prefer strong assertions (exact status codes, exact values, counts, ordering, relationships between calls) over weak ones such as "status < 500".
7. Give every test a unique, descriptive title. Aim for 8-15 high-value tests, not volume.
8. The code must compile under strict TypeScript. Type JSON bodies as \`any\` where needed.

Return the code now.`;
}

/**
 * Ablation baseline: the same information as generationPrompt (the operations) but none of the prompt
 * engineering - no rules about independence, strong assertions, schema helper, no "already covered" list.
 * Only what is needed to make the output runnable in this harness.
 */
export function naiveGenerationPrompt(opts: { group: string; operations: OperationModel[] }): string {
  return `Write Playwright API tests in TypeScript (@playwright/test) for this API.

${describeOperations(opts.operations)}

Use the \`request\` fixture with relative URLs (the base URL is configured). Return one \`\`\`ts block whose first line is \`// FILE: ${opts.group}.spec.ts\`.`;
}

export function repairPrompt(opts: {
  fileName: string;
  code: string;
  problems: string;
  operations: OperationModel[];
  helperImport: string;
  harness?: { basePath: string; auth: boolean };
}): string {
  return `### REPAIR
The test file below was generated for this API but has problems when compiled and run against the application.

## API (OpenAPI operations, JSON)
${describeOperations(opts.operations)}

## Current file: ${opts.fileName}
\`\`\`ts
${opts.code}
\`\`\`

## Problems found
${opts.problems}

## Instructions
- Fix compile errors and script errors (wrong calls, wrong types, bad assumptions about shared state).
- For a failed assertion, compare the expectation with the specification. If the specification does not clearly support the expectation, correct or remove that test. If the specification clearly states the expectation, keep the assertion as it is.
- Keep every passing test unchanged. Do not weaken passing assertions.
- Same rules as before: ${opts.harness ? "only \`import { test, expect, expectSchema } from '" + opts.helperImport + "'\` (the request fixture adds the base path and authentication itself)" : "only \`import { test, expect } from '@playwright/test'\` and \`import { expectSchema } from '" + opts.helperImport + "'\`"}, relative URLs, independent tests.
Return the complete corrected file as one \`\`\`ts block whose first line is \`// FILE: ${opts.fileName}\`.`;
}
