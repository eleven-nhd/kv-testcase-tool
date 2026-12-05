import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

const API = '/api/v2';

// Chờ lệnh ghi do thao tác trên giao diện gửi đi (nếu có); chỉ để đồng bộ, không phải kỳ vọng.
function writeResponse(page: any) {
  return page
    .waitForResponse((r: any) => r.request().method() !== 'GET' && /\/api\/v\d+\/(projects|tasks)\b/.test(r.url()), { timeout: 5000 })
    .catch(() => null);
}

test('001-ui-01 Tạo project trên giao diện', async ({ page }) => {
  await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'owner');

  await page.goto('/projects');
  await page.getByRole('main').getByRole('link', { name: 'New project', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New project' });
  await dialog.getByRole('textbox', { name: 'Title' }).fill('UI Du an moi');
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();

  const sidebar = page.getByRole('navigation', { name: 'Projects', exact: true });
  // spec: AC1, PRJ-R02
  await expect(sidebar.getByRole('link', { name: 'UI Du an moi', exact: true })).toBeVisible();

  const list = await owner.get(`${API}/projects`);
  expect(list.status()).toBe(200);
  const matches = (await list.json()).items.filter((p: any) => p.title === 'UI Du an moi');
  // spec: AC1
  expect(matches).toHaveLength(1);

  const read = await owner.get(`${API}/projects/${matches[0].id}`);
  // spec: AC1, PRJ-R02
  expect(read.status()).toBe(200);
  const project = await read.json();
  // spec: AC1
  expect(project.title).toBe('UI Du an moi');
  // spec: PRJ-R02
  expect(project.owner.username).toBe('qa_owner');

  await page.goto(`/projects/${project.id}`);
  // spec: GEN-R04, PRJ-R04
  await expect(page.getByRole('main').getByRole('link', { name: /^(List|Gantt|Table|Kanban)$/ })).toHaveCount(4);
});

test('001-ui-02 Xóa trắng title khi sửa không được lưu', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'owner');

  await page.goto(`/projects/${data.dp1}/settings/edit`);
  const dialog = page.getByRole('dialog', { name: 'Edit This Project' });
  const title = dialog.getByRole('textbox', { name: 'Title' });
  await expect(title).toHaveValue('QA Du an');
  await title.fill('');
  const save = dialog.getByRole('button', { name: 'Save' });
  if (await save.isEnabled()) {
    const sent = writeResponse(page);
    await save.click();
    await sent;
  }
  await page.reload();

  const read = await owner.get(`${API}/projects/${data.dp1}`);
  expect(read.status()).toBe(200);
  // spec: PRJ-R06
  expect((await read.json()).title).toBe('QA Du an');
});

test('001-ui-03 Reader xem được nhưng không lưu được thay đổi', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'reader');

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  const main = page.getByRole('main');
  // spec: PRJ-R25
  await expect(main.getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
  // spec: PRJ-R25
  await expect(main.getByRole('link', { name: 'QA viec qua han', exact: true })).toBeVisible();
  await page.waitForLoadState('networkidle');

  // Thêm task, chỉ khi giao diện cho dùng ô nhập.
  const addBox = main.getByRole('textbox', { name: 'Add a task…' });
  if ((await addBox.isVisible()) && (await addBox.isEditable())) {
    await addBox.fill('reader ghi');
    const sent = writeResponse(page);
    await addBox.press('Enter');
    await sent;
  }

  // Đánh dấu xong dt1, chỉ khi giao diện cho dùng ô chọn (ô bị ẩn nên dùng bàn phím).
  const done = main.getByRole('checkbox', { name: /Mark 'QA viec co han' as done/ });
  if ((await done.count()) > 0 && (await done.isEnabled())) {
    const sent = writeResponse(page);
    await done.focus();
    await page.keyboard.press('Space');
    await sent;
  }

  // Đổi title, chỉ khi giao diện cho dùng hộp thoại sửa.
  await page.goto(`/projects/${data.dp1}/settings/edit`);
  await page.waitForLoadState('networkidle');
  const dialog = page.getByRole('dialog', { name: 'Edit This Project' });
  const title = dialog.getByRole('textbox', { name: 'Title' });
  await title.waitFor({ timeout: 5000 }).catch(() => null);
  if ((await title.isVisible()) && (await title.isEditable())) {
    await title.fill('reader doi ten');
    const save = dialog.getByRole('button', { name: 'Save' });
    if ((await save.isVisible()) && (await save.isEnabled())) {
      const sent = writeResponse(page);
      await save.click();
      await sent;
    }
  }

  const tasks = await owner.get(`${API}/projects/${data.dp1}/tasks`);
  expect(tasks.status()).toBe(200);
  // spec: PRJ-R25
  expect((await tasks.json()).items.map((t: any) => t.id).sort()).toEqual([data.dt1, data.dt2, data.dt3].sort());
  const dt1 = await owner.get(`${API}/tasks/${data.dt1}`);
  expect(dt1.status()).toBe(200);
  // spec: PRJ-R25
  expect((await dt1.json()).done).toBe(false);
  const project = await owner.get(`${API}/projects/${data.dp1}`);
  expect(project.status()).toBe(200);
  // spec: PRJ-R25
  expect((await project.json()).title).toBe('QA Du an');
});

test('001-ui-04 Writer sửa title project trên giao diện', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'writer');

  await page.goto(`/projects/${data.dp1}/settings/edit`);
  const dialog = page.getByRole('dialog', { name: 'Edit This Project' });
  const title = dialog.getByRole('textbox', { name: 'Title' });
  await expect(title).toHaveValue('QA Du an');
  await title.fill('QA writer sua');
  await dialog.getByRole('button', { name: 'Save' }).click();

  // spec: PRJ-R26
  await expect.poll(async () => (await (await owner.get(`${API}/projects/${data.dp1}`)).json()).title).toBe('QA writer sua');

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  // spec: PRJ-R26
  await expect(page.getByRole('banner', { name: 'main navigation' })).toContainText('QA writer sua');
});
