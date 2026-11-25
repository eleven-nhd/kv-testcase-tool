import path from 'node:path';
import type { ApiModel, OperationModel, Schema } from '../ingest/openapi.js';
import { altValue, bodyCases, boundaryCases, validValue, type Case } from './schema-values.js';

/**
 * Deterministic (no-LLM) test generator for OpenAPI. Produces one Playwright spec per operation:
 *  - happy path (+ response schema validation + echo of request fields)
 *  - spec-implied negative cases: missing required, wrong type, boundaries
 *  - CRUD lifecycle heuristics: seed through POST on the parent collection, then
 *    GET-after-DELETE, GET-after-PUT, unknown id -> 404
 * This is the baseline that LLM-based generation (Phase 2) is compared against.
 */

const j = (v: unknown) => JSON.stringify(v);

function successCode(op: OperationModel): string | undefined {
  return Object.keys(op.responses).find((c) => c.startsWith('2'));
}

function status(varName: string, op: OperationModel, code: string, expectValid: boolean, indent = '    '): string {
  if (expectValid) return `${indent}expect(${varName}.status()).toBe(${code});`;
  return op.responses['400']
    ? `${indent}expect(${varName}.status()).toBe(400);`
    : `${indent}expect(${varName}.status()).toBeGreaterThanOrEqual(400);\n${indent}expect(${varName}.status()).toBeLessThan(500);`;
}

function test(title: string, body: string[]): string {
  return `test(${j(title)}, async ({ request }) => {\n${body.join('\n')}\n});\n`;
}

function urlWith(op: OperationModel, idExpr: string): string {
  return '`' + op.path.replace(/\{[^}]+\}/g, '${' + idExpr + '}') + '`';
}

function missingId(op: OperationModel): string {
  const p = op.pathParams[0];
  return p?.schema?.type === 'integer' ? '999999999' : '"nonexistent-id-000"';
}

/** Import specifier for src/run/helpers.ts as seen from a generated test directory. */
export function helperImportPath(outDir: string, repoRoot = process.cwd()): string {
  const rel = path.relative(outDir, path.join(repoRoot, 'src/run/helpers.ts')).replace(/\\/g, '/');
  return rel.startsWith('.') ? rel : './' + rel;
}

/** Test titles in a generated spec (used to tell the LLM what is already covered). */
export function testTitles(content: string): string[] {
  return [...content.matchAll(/^\s*test\((".*?"),/gm)].map((m) => JSON.parse(m[1]) as string);
}

export function generateApiTests(model: ApiModel, outDir: string, repoRoot = process.cwd()): Record<string, string> {
  const files: Record<string, string> = {};
  const importPath = helperImportPath(outDir, repoRoot);

  for (const op of model.operations) {
    const succ = successCode(op);
    if (!succ) continue;
    const respSchema = op.responses[succ]?.schema;
    const parentPath = op.path.replace(/\/\{[^}]+\}$/, '');
    const creator = op.pathParams.length
      ? model.operations.find((o) => o.method === 'post' && o.path === parentPath && o.requestSchema)
      : undefined;
    const creatorOk = creator ? successCode(creator) : undefined;
    const getOp = model.operations.find((o) => o.method === 'get' && o.path === op.path && o.pathParams.length);
    const idKey = op.pathParams[0]?.name ?? 'id';

    const tests: string[] = [];
    const needsSeed = !!(op.pathParams.length && creator && creatorOk);
    // Updates use a DIFFERENT valid value than the seed, otherwise "updated" cannot be told from "nothing happened".
    const validBody = op.requestSchema
      ? op.method === 'put' || op.method === 'patch'
        ? altValue(op.requestSchema)
        : validValue(op.requestSchema)
      : undefined;
    const seedBody = creator?.requestSchema ? validValue(creator.requestSchema) : undefined;

    const schemaCheck = respSchema ? [`    expectSchema(body, ${j(respSchema)});`] : [];
    const echoCheck = validBody
      ? [`    for (const [k, v] of Object.entries(${j(validBody)})) expect(body[k]).toEqual(v);`]
      : [];

    // ----- POST /collection -----
    if (op.method === 'post' && op.requestSchema) {
      tests.push(
        test(`valid payload returns ${succ} and matches response schema`, [
          `    const res = await request.post(${j(op.path)}, { data: ${j(validBody)} });`,
          status('res', op, succ, true),
          `    const body = await res.json();`,
          ...schemaCheck,
          ...echoCheck,
        ]),
      );
      for (const c of bodyCases(op.requestSchema)) {
        tests.push(
          test(`${c.valid ? 'accepts' : 'rejects'}: ${c.label}`, [
            `    const res = await request.post(${j(op.path)}, { data: ${j(c.value)} });`,
            status('res', op, succ, c.valid),
          ]),
        );
      }
    }

    // ----- GET collection -----
    if (op.method === 'get' && !op.pathParams.length) {
      tests.push(
        test(`returns ${succ} and matches response schema`, [
          `    const res = await request.get(${j(op.path)});`,
          status('res', op, succ, true),
          `    const body = await res.json();`,
          ...schemaCheck,
        ]),
      );
      for (const qp of op.queryParams) {
        for (const c of boundaryCases(qp.schema, qp.name) as Case[]) {
          tests.push(
            test(`query ${c.valid ? 'accepts' : 'rejects'}: ${c.label}`, [
              `    const res = await request.get(${j(op.path)}, { params: { ${j(qp.name)}: ${j(c.value)} } });`,
              status('res', op, succ, c.valid),
              ...(c.valid && respSchema ? [`    expectSchema(await res.json(), ${j(respSchema)});`] : []),
            ]),
          );
        }
      }
    }

    // ----- operations on a single resource -----
    if (op.pathParams.length && needsSeed) {
      const seed = [
        `    const seedRes = await request.post(${j(creator!.path)}, { data: ${j(seedBody)} });`,
        `    expect(seedRes.status(), 'seed resource').toBe(${creatorOk});`,
        `    const created = await seedRes.json();`,
      ];
      const url = urlWith(op, `created[${j(idKey)}]`);
      const missUrl = urlWith(op, missingId(op));
      const notFoundCheck = (v: string) =>
        op.responses['404']
          ? `    expect(${v}.status()).toBe(404);`
          : `    expect(${v}.status()).toBeGreaterThanOrEqual(400);`;

      if (op.method === 'get') {
        tests.push(
          test(`existing resource returns ${succ} and matches what was created`, [
            ...seed,
            `    const res = await request.get(${url});`,
            status('res', op, succ, true),
            `    const body = await res.json();`,
            ...schemaCheck,
            `    expect(body).toEqual(created);`,
          ]),
        );
        if (op.responses['404'])
          tests.push(test(`unknown id returns 404`, [`    const res = await request.get(${missUrl});`, notFoundCheck('res')]));
      }

      if (op.method === 'put' && op.requestSchema) {
        tests.push(
          test(`valid update returns ${succ}, matches schema and is visible afterwards`, [
            ...seed,
            `    const res = await request.put(${url}, { data: ${j(validBody)} });`,
            status('res', op, succ, true),
            `    const body = await res.json();`,
            ...schemaCheck,
            ...echoCheck,
            ...(getOp
              ? [
                  `    const after = await request.get(${urlWith(getOp, `created[${j(idKey)}]`)});`,
                  `    expect(after.status()).toBe(200);`,
                  `    const afterBody = await after.json();`,
                  `    for (const [k, v] of Object.entries(${j(validBody)})) expect(afterBody[k]).toEqual(v);`,
                ]
              : []),
          ]),
        );
        for (const c of bodyCases(op.requestSchema)) {
          tests.push(
            test(`${c.valid ? 'accepts' : 'rejects'} update: ${c.label}`, [
              ...seed,
              `    const res = await request.put(${url}, { data: ${j(c.value)} });`,
              status('res', op, succ, c.valid),
            ]),
          );
        }
        if (op.responses['404'])
          tests.push(
            test(`update of unknown id returns 404`, [
              `    const res = await request.put(${missUrl}, { data: ${j(validBody)} });`,
              notFoundCheck('res'),
            ]),
          );
      }

      if (op.method === 'delete') {
        tests.push(
          test(`delete returns ${succ}${getOp ? ' and resource is gone afterwards' : ''}`, [
            ...seed,
            `    const res = await request.delete(${url});`,
            status('res', op, succ, true),
            ...(getOp
              ? [
                  `    const after = await request.get(${urlWith(getOp, `created[${j(idKey)}]`)});`,
                  notFoundCheck('after'),
                ]
              : []),
          ]),
        );
        if (op.responses['404'])
          tests.push(test(`delete of unknown id returns 404`, [`    const res = await request.delete(${missUrl});`, notFoundCheck('res')]));
      }
    }

    if (!tests.length) continue;
    files[`${op.operationId}.spec.ts`] =
      `// GENERATED by api-deterministic from ${op.method.toUpperCase()} ${op.path} - do not edit by hand\n` +
      `import { test, expect } from '@playwright/test';\n` +
      `import { expectSchema } from '${importPath}';\n\n` +
      `test.describe(${j(`${op.method.toUpperCase()} ${op.path}`)}, () => {\n` +
      tests.map((t) => t.replace(/^/gm, '  ')).join('\n') +
      `});\n`;
  }
  return files;
}
