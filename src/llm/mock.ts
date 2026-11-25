import type { LlmProvider, LlmRequest, LlmResponse } from './types.js';

/**
 * OFFLINE STAND-IN, not a language model. It returns a fixed, hand-written spec for the Bookshelf
 * API so the plumbing (prompting, parsing, guard, repair loop, eval) can be tested without a key.
 * The first answer deliberately contains a type error so the repair loop has something to fix.
 * Never report results produced with this provider as LLM results.
 */
export class MockProvider implements LlmProvider {
  readonly name = 'mock';
  readonly model = 'mock-1';

  async generate(req: LlmRequest): Promise<LlmResponse> {
    const done = (text: string): LlmResponse => ({ text, usage: { promptTokens: 0, outputTokens: 0 }, finishReason: 'STOP', cached: false });

    if (req.prompt.startsWith('### NORMALIZE')) {
      return done(
        '```json\n' +
          JSON.stringify({
            scenarios: [
              { title: 'Add a book', steps: [{ keyword: 'When', text: 'I add "Dune" by "Frank Herbert"' }, { keyword: 'Then', text: 'the list shows it' }] },
              { title: 'Remove the second book', steps: [{ keyword: 'Given', text: 'Dune and Emma were added' }, { keyword: 'When', text: 'I delete Emma' }, { keyword: 'Then', text: 'Dune stays' }] },
            ],
          }) +
          '\n```',
      );
    }
    if (req.prompt.startsWith('### UI_GENERATE')) {
      const title = req.prompt.match(/## Scenario: (.*)/)?.[1] ?? 'scenario';
      const isDelete = /delet/i.test(title) || /remove/i.test(title);
      const body = isDelete
        ? `test(${JSON.stringify(title)}, async ({ page }) => {
  await page.goto('/');
  for (const [t, a] of [['Dune', 'Frank Herbert'], ['Emma', 'Jane Austen']]) {
    await page.getByLabel('Title').fill(t);
    await page.getByLabel('Author').fill(a);
    await page.getByRole('button', { name: 'Add book' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: t })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Remove Emma' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('listitem')).toContainText('Dune');
});`
        : `test(${JSON.stringify(title)}, async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Title').fill('Dune');
  await page.getByLabel('Author').fill('Frank Herbert');
  await page.getByRole('button', { name: 'Add book' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('listitem')).toContainText('Dune');
});`;
      return done('```ts\n' + body + '\n```');
    }
    if (req.prompt.startsWith('### REPAIR_UI')) {
      const file = req.prompt.match(/## Current file: (\S+)/)?.[1] ?? 'x.spec.ts';
      const code = req.prompt.match(/## Current file: \S+\n```ts\n([\s\S]*?)\n```/)?.[1] ?? '';
      return done('```ts\n// FILE: ' + file + '\n' + code.replace('Remove Emma', 'Delete Emma') + '\n```');
    }

    const helper = req.prompt.match(/import \{ expectSchema \} from '([^']+)'/)?.[1] ?? '../../src/run/helpers.ts';
    const head = `import { test, expect } from '@playwright/test';\nimport { expectSchema } from '${helper}';\n`;
    const good = `
test('list never returns more items than limit', async ({ request }) => {
  for (let i = 0; i < 3; i++) await request.post('/books', { data: { title: \`Mock \${i}\`, author: 'Mock Author' } });
  const res = await request.get('/books', { params: { limit: 1 } });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.items.length).toBeLessThanOrEqual(1);
  expect(body.total).toBeGreaterThanOrEqual(3);
});
`;
    const broken = `
test('broken on purpose', async ({ request }) => {
  const n: number = 'not a number';
  expect(n).toBe(1);
});
`;
    const isRepair = req.prompt.includes('### REPAIR');
    const text = '```ts\n// FILE: books_llm.spec.ts\n' + head + good + (isRepair ? '' : broken) + '```\n';
    return { text, usage: { promptTokens: 0, outputTokens: 0 }, finishReason: 'STOP', cached: false };
  }
}
