import { test, expect } from '@playwright/test';

// Phase 0 smoke test: proves Playwright can reach the benchmark app through
// both the API (request fixture) and the UI (browser). Run on the clean app.
test.beforeEach(async ({ request }) => {
  await request.post('/__reset');
});

test('API: create then get a book', async ({ request }) => {
  const created = await request.post('/books', { data: { title: 'Dune', author: 'Frank Herbert', year: 1965 } });
  expect(created.status()).toBe(201);
  const book = await created.json();
  const got = await request.get(`/books/${book.id}`);
  expect(got.status()).toBe(200);
  expect((await got.json()).title).toBe('Dune');
});

test('UI: add a book and see it in the list', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Title').fill('Neuromancer');
  await page.getByLabel('Author').fill('William Gibson');
  await page.getByRole('button', { name: 'Add book' }).click();
  await expect(page.getByTestId('book-item')).toHaveCount(1);
  await expect(page.getByTestId('book-item')).toContainText('Neuromancer');
});
