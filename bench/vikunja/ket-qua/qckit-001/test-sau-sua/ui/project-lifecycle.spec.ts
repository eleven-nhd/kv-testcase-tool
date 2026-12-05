import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

const API = '/api/v2';
const MERGE = { 'Content-Type': 'application/merge-patch+json' };

// Chờ lệnh ghi do thao tác trên giao diện gửi đi (nếu có); chỉ để đồng bộ, không phải kỳ vọng.
function writeResponse(page: any) {
  return page
    .waitForResponse((r: any) => r.request().method() !== 'GET' && /\/api\/v\d+\/(projects|tasks)\b/.test(r.url()), { timeout: 5000 })
    .catch(() => null);
}

async function openProjectMenu(page: any) {
  await page.getByRole('banner', { name: 'main navigation' }).getByRole('button', { name: 'Open project settings menu' }).click();
}

// assumption: coi sidebar là một "view làm việc chính" của PRJ-R17.
test('001-ui-05 Lưu trữ từ menu làm project rời sidebar', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // Project mốc: khi nó hiện ra thì sidebar đã nạp xong, việc vắng mặt của dp1 mới có nghĩa.
  const marker = await owner.post(`${API}/projects`, { data: { title: 'KB moc sidebar' } });
  expect(marker.status()).toBe(201);
  await loginUi(page, 'owner');

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  const sidebar = page.getByRole('navigation', { name: 'Projects', exact: true });
  const inSidebar = sidebar.getByRole('link', { name: 'QA Du an', exact: true });
  await expect(inSidebar).toBeVisible();

  await openProjectMenu(page);
  await page.getByRole('link', { name: 'Archive', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Do it!' }).click();

  // spec: PRJ-R17
  await expect.poll(async () => (await (await owner.get(`${API}/projects/${data.dp1}`)).json()).is_archived).toBe(true);

  await page.goto('/');
  await expect(sidebar.getByRole('link', { name: 'KB moc sidebar', exact: true })).toBeVisible();
  await page.waitForLoadState('networkidle');
  // spec: PRJ-R17
  await expect(inSidebar).toHaveCount(0);
});

test('001-ui-06 Project đã lưu trữ không thêm được task trên giao diện', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const archived = await owner.patch(`${API}/projects/${data.dp1}`, { headers: MERGE, data: { is_archived: true } });
  expect(archived.status()).toBe(200);
  await loginUi(page, 'owner');

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  const main = page.getByRole('main');
  // spec: PRJ-R17 (chỉ đọc, vẫn xem được)
  await expect(main.getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
  await page.waitForLoadState('networkidle');

  const addBox = main.getByRole('textbox', { name: 'Add a task…' });
  if ((await addBox.isVisible()) && (await addBox.isEditable())) {
    await addBox.fill('ui khi luu tru');
    const sent = writeResponse(page);
    await addBox.press('Enter');
    await sent;
  }

  const tasks = await owner.get(`${API}/projects/${data.dp1}/tasks`);
  expect(tasks.status()).toBe(200);
  // spec: PRJ-R19, PRJ-R17
  expect((await tasks.json()).items.map((t: any) => t.id).sort()).toEqual([data.dt1, data.dt2, data.dt3].sort());
});

// assumption: coi sidebar là một "view làm việc chính" của PRJ-R17.
test('001-ui-07 Bỏ lưu trữ từ cùng menu rồi thêm task', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const archived = await owner.patch(`${API}/projects/${data.dp1}`, { headers: MERGE, data: { is_archived: true } });
  expect(archived.status()).toBe(200);
  await loginUi(page, 'owner');

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  await openProjectMenu(page);
  await page.getByRole('link', { name: 'Un-Archive', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Do it!' }).click();

  // spec: PRJ-R18
  await expect.poll(async () => (await (await owner.get(`${API}/projects/${data.dp1}`)).json()).is_archived).toBe(false);

  // Chờ giao diện đóng hộp thoại và rời route của nó, để lệnh goto bên dưới không bị điều hướng đó cắt ngang.
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.waitForURL((u) => !u.pathname.endsWith('/settings/archive'));
  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  // spec: PRJ-R18, PRJ-R17
  await expect(page.getByRole('navigation', { name: 'Projects', exact: true }).getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible();

  const main = page.getByRole('main');
  await main.getByRole('textbox', { name: 'Add a task…' }).fill('sau bo luu tru');
  await main.getByRole('button', { name: 'Add', exact: true }).click();
  // spec: PRJ-R18
  await expect(main.getByRole('link', { name: 'sau bo luu tru', exact: true })).toBeVisible();
  // spec: PRJ-R18
  await expect.poll(async () => (await (await owner.get(`${API}/projects/${data.dp1}/tasks`)).json()).items.map((t: any) => t.title)).toContain('sau bo luu tru');
});

test('001-ui-08 Xóa project từ menu xóa cả project con', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // Project mốc: khi nó hiện ra thì sidebar đã nạp xong, việc vắng mặt của dp1, dp2 mới có nghĩa.
  const marker = await owner.post(`${API}/projects`, { data: { title: 'KB moc sidebar' } });
  expect(marker.status()).toBe(201);
  await loginUi(page, 'owner');

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  const sidebar = page.getByRole('navigation', { name: 'Projects', exact: true });
  await expect(sidebar.getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible();

  await openProjectMenu(page);
  await page.getByRole('link', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Do it!' }).click();

  // spec: PRJ-R23
  await expect.poll(async () => (await owner.get(`${API}/projects/${data.dp1}`)).status()).toBe(404);

  await page.goto('/');
  await expect(sidebar.getByRole('link', { name: 'KB moc sidebar', exact: true })).toBeVisible();
  await page.waitForLoadState('networkidle');
  // spec: PRJ-R23
  await expect(sidebar.getByRole('link', { name: 'QA Du an', exact: true })).toHaveCount(0);
  // spec: PRJ-R23
  await expect(sidebar.getByRole('link', { name: 'QA Con', exact: true })).toHaveCount(0);

  const dp1 = await owner.get(`${API}/projects/${data.dp1}`);
  // spec: PRJ-R23, PRJ-R16
  expect(dp1.status()).toBe(404);
  // spec: PRJ-R16
  expect((await dp1.json()).code).toBe(3001);
  const dp2 = await owner.get(`${API}/projects/${data.dp2}`);
  // spec: PRJ-R23, PRJ-R16
  expect(dp2.status()).toBe(404);
  // spec: PRJ-R16
  expect((await dp2.json()).code).toBe(3001);
});

// assumption: PRJ-R28 nói chép project con, mô tả projects-duplicate không nhắc.
test('001-ui-09 Nhân bản project từ menu', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const before = await owner.get(`${API}/projects`);
  expect(before.status()).toBe(200);
  const idsBefore = (await before.json()).items.map((p: any) => p.id);
  await loginUi(page, 'owner');

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  await openProjectMenu(page);
  await page.getByRole('link', { name: 'Duplicate', exact: true }).click();
  const duplicated = page.waitForResponse((r) => r.request().method() !== 'GET' && /\/duplicate\b/.test(r.url()));
  await page.getByRole('dialog', { name: 'Duplicate this project' }).getByRole('button', { name: 'Duplicate', exact: true }).click();
  await duplicated;

  const after = await owner.get(`${API}/projects`);
  expect(after.status()).toBe(200);
  const items = (await after.json()).items;
  const added = items.filter((p: any) => !idsBefore.includes(p.id));
  const addedIds = added.map((p: any) => p.id);
  const roots = added.filter((p: any) => !addedIds.includes(p.parent_project_id));
  // spec: PRJ-R28
  expect(roots).toHaveLength(1);
  const copyId = roots[0].id;
  // spec: PRJ-R28 (sub-projects)
  expect(items.filter((p: any) => p.parent_project_id === copyId)).toHaveLength(1);

  await page.goto(`/projects/${copyId}`);
  const main = page.getByRole('main');
  // spec: PRJ-R28
  await expect(main.getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
  // spec: PRJ-R28, GEN-R04
  await expect(main.getByRole('link', { name: /^(List|Gantt|Table|Kanban)$/ })).toHaveCount(4);
});

test('001-ui-11 Writer không xóa được project trên giao diện', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'writer');

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  await expect(page.getByRole('main').getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
  await page.waitForLoadState('networkidle');

  // Thử xóa qua menu project; không có mục Delete thì đi thẳng tới đường dẫn xóa.
  const menu = page.getByRole('banner', { name: 'main navigation' }).getByRole('button', { name: 'Open project settings menu' });
  const entry = page.getByRole('link', { name: 'Delete', exact: true });
  if ((await menu.isVisible()) && (await menu.isEnabled())) {
    await menu.click();
    await entry.waitFor({ timeout: 3000 }).catch(() => null);
  }
  if (await entry.isVisible()) {
    await entry.click();
  } else {
    await page.goto(`/projects/${data.dp1}/settings/delete`);
    await page.waitForLoadState('networkidle');
  }

  // Chỉ bấm xác nhận nếu giao diện cho phép.
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'Do it!' });
  await confirm.waitFor({ timeout: 5000 }).catch(() => null);
  if ((await confirm.isVisible()) && (await confirm.isEnabled())) {
    const sent = writeResponse(page);
    await confirm.click();
    await sent;
  }

  const dp1 = await owner.get(`${API}/projects/${data.dp1}`);
  // spec: PRJ-R22, PRJ-R13
  expect(dp1.status()).toBe(200);
  const dp2 = await owner.get(`${API}/projects/${data.dp2}`);
  // spec: PRJ-R22, PRJ-R13
  expect(dp2.status()).toBe(200);
});
