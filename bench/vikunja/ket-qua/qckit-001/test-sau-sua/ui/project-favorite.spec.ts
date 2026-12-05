import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

const API = '/api/v2';

// Vị trí theo chiều dọc của lần xuất hiện cao nhất; Infinity nếu không có phần tử nào đang hiện.
async function topY(links: any) {
  const boxes = await Promise.all((await links.all()).map((link: any) => link.boundingBox()));
  return Math.min(...boxes.filter(Boolean).map((box: any) => box.y));
}

test('001-ui-10 Project yêu thích hiện ở đầu sidebar', async ({ page }) => {
  await seedApp();
  const owner = await apiAs('owner');
  const created = await owner.post(`${API}/projects`, { data: { title: 'KB yeu thich' } });
  expect(created.status()).toBe(201);
  await loginUi(page, 'owner');
  await page.goto('/');

  // Sidebar gồm mọi vùng navigation: mục yêu thích có thể nằm ngoài vùng "Projects".
  const favorite = page.getByRole('navigation').getByRole('link', { name: 'KB yeu thich', exact: true });
  const reference = page.getByRole('navigation').getByRole('link', { name: 'QA Du an', exact: true });
  await expect(favorite.first()).toBeVisible();
  await expect(reference.first()).toBeVisible();
  expect(await topY(favorite), 'tiền điều kiện: ban đầu nằm dưới QA Du an').toBeGreaterThan(await topY(reference));

  const item = page
    .getByRole('navigation', { name: 'Projects', exact: true })
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: 'KB yeu thich', exact: true }) });
  await item.hover();
  const saved = page.waitForResponse((r) => r.request().method() !== 'GET' && /\/api\/v\d+\/projects\/\d+/.test(r.url()));
  await item.getByRole('button', { name: 'Mark this project as favorite' }).click();
  await saved;

  await page.reload();
  await expect(favorite.first()).toBeVisible();
  await expect(reference.first()).toBeVisible();
  // spec: PRJ-R29
  await expect.poll(async () => (await topY(reference)) - (await topY(favorite))).toBeGreaterThan(0);
});
