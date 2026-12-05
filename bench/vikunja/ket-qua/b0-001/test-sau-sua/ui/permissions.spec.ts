import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

test('001-ui-05 [PRJ-R26] writer sửa được title project', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'writer');
  await page.goto(`projects/${data.dp1}/settings/edit`);
  const dialog = page.getByRole('dialog', { name: 'Edit This Project' });
  const title = dialog.getByRole('textbox', { name: 'Title' });
  // assumption: tiền đề, hộp thoại đã nạp title hiện tại
  await expect(title).toHaveValue('QA Du an');
  await title.fill('QA writer sua');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();

  // spec: PRJ-R26
  await expect.poll(async () => (await (await owner.get(`/api/v2/projects/${data.dp1}`)).json()).title).toBe('QA writer sua');
  await page.goto('projects');
  // spec: PRJ-R26 (title mới được hiển thị)
  await expect(page.getByRole('main').getByRole('link', { name: 'QA writer sua', exact: true })).toBeVisible();
});

test('001-ui-06 [PRJ-R26] writer tạo được task trong project được chia sẻ', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'writer');
  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  const main = page.getByRole('main');
  await main.getByRole('textbox', { name: 'Add a task…' }).fill('UI writer tao');
  await main.getByRole('button', { name: 'Add', exact: true }).click();

  // spec: PRJ-R26
  await expect(main.getByRole('link', { name: 'UI writer tao', exact: true })).toBeVisible();
  // spec: PRJ-R26
  await expect.poll(async () => (await (await owner.get(`/api/v2/projects/${data.dp1}/tasks?per_page=50`)).json()).items.map((t: any) => t.title)).toContain('UI writer tao');
});

test('001-ui-07 [PRJ-R25] reader xem được task của project', async ({ page }) => {
  const data = await seedApp();
  await loginUi(page, 'reader');
  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  const main = page.getByRole('main');

  // spec: PRJ-R25
  await expect(main.getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
  // spec: PRJ-R25
  await expect(main.getByRole('link', { name: 'QA viec qua han', exact: true })).toBeVisible();
});

test('001-ui-08 [PRJ-R25] reader thử đổi title project: không có gì được lưu', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'reader');
  await page.goto(`projects/${data.dp1}/settings/edit`);
  const dialog = page.getByRole('dialog', { name: 'Edit This Project' });
  const title = dialog.getByRole('textbox', { name: 'Title' });
  // assumption: tiền đề, giao diện mở được hộp thoại sửa cho reader (chỉ dùng để thao tác)
  await expect(title).toHaveValue('QA Du an');
  await title.fill('QA reader sua');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();

  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  // spec: PRJ-R25 (title cũ vẫn hiển thị)
  await expect(page.getByRole('navigation', { name: 'Projects', exact: true }).getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible();
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R25
  expect(project.title).toBe('QA Du an');
});

test('001-ui-09 [PRJ-R25] reader thử đánh dấu xong task: không có gì được lưu', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'reader');
  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  const main = page.getByRole('main');
  const checkbox = main.getByRole('checkbox', { name: "Mark 'QA viec co han' as done" });
  // assumption: checkbox bị ẩn nên bấm vào phần tử bao; force vì giao diện có thể khóa ô này (chưa có kỳ vọng ẩn hay khóa)
  await checkbox.locator('xpath=..').click({ force: true });

  await page.reload();
  // spec: PRJ-R25 (reader vẫn xem được task)
  await expect(main.getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
  const task = await (await owner.get(`/api/v2/tasks/${data.dt1}`)).json();
  // spec: PRJ-R25
  expect(task.done).toBe(false);
});

test('001-ui-10 [PRJ-R22] writer thử xóa project trên giao diện: project còn nguyên', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'writer');
  await page.goto(`projects/${data.dp1}/settings/delete`);
  // assumption: giao diện cho writer mở hộp thoại xóa qua đường dẫn trực tiếp (chỉ dùng để thao tác)
  await page.getByRole('dialog', { name: 'Delete this project' }).getByRole('button', { name: 'Do it!' }).click();

  await page.goto('projects');
  // spec: PRJ-R22
  await expect(page.getByRole('main').getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible();
  const project = await owner.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R22
  expect(project.status()).toBe(200);
});
