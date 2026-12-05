import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

async function listProjects(api: any): Promise<any[]> {
  const body = await (await api.get('/api/v2/projects?per_page=50')).json();
  return body.items;
}

test('001-ui-01 [PRJ-R02, GEN-R04] tạo project trên giao diện: người tạo là owner, có bốn view', async ({ page }) => {
  await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'owner');
  await page.goto('projects');
  await page.getByRole('main').getByRole('link', { name: 'New project', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New project' });
  await dialog.getByRole('textbox', { name: 'Title' }).fill('UI Du an moi');
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();

  // spec: PRJ-R02
  await expect.poll(async () => (await listProjects(owner)).filter((p: any) => p.title === 'UI Du an moi').map((p: any) => p.owner?.username)).toEqual(['qa_owner']);
  const created = (await listProjects(owner)).find((p: any) => p.title === 'UI Du an moi');

  await page.goto(`projects/${created?.id}`);
  const main = page.getByRole('main');
  // spec: GEN-R04, PRJ-R04
  await expect(main.getByRole('link', { name: 'List', exact: true })).toBeVisible();
  // spec: GEN-R04, PRJ-R04
  await expect(main.getByRole('link', { name: 'Gantt', exact: true })).toBeVisible();
  // spec: GEN-R04, PRJ-R04
  await expect(main.getByRole('link', { name: 'Table', exact: true })).toBeVisible();
  // spec: GEN-R04, PRJ-R04
  await expect(main.getByRole('link', { name: 'Kanban', exact: true })).toBeVisible();
  // spec: PRJ-R02
  await expect(page.getByRole('navigation', { name: 'Projects', exact: true }).getByRole('link', { name: 'UI Du an moi', exact: true })).toBeVisible();
});

test('001-ui-02 [PRJ-R05] tạo project với title 1 ký tự trên giao diện', async ({ page }) => {
  await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'owner');
  await page.goto('projects');
  await page.getByRole('main').getByRole('link', { name: 'New project', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New project' });
  await dialog.getByRole('textbox', { name: 'Title' }).fill('z');
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();

  // spec: PRJ-R05
  await expect.poll(async () => (await listProjects(owner)).filter((p: any) => p.title === 'z').length).toBe(1);
  await page.goto('projects');
  // spec: PRJ-R05
  await expect(page.getByRole('main').getByRole('link', { name: 'z', exact: true })).toBeVisible();
});

test('001-ui-03 [PRJ-R06] không tạo được project với title rỗng trên giao diện', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const before = (await listProjects(owner)).map((p: any) => p.id).sort();
  // assumption: tiền đề, danh sách đọc được và có DP1
  expect(before).toContain(data.dp1);
  await loginUi(page, 'owner');
  await page.goto('projects');
  await page.getByRole('main').getByRole('link', { name: 'New project', exact: true }).click();
  const title = page.getByRole('dialog', { name: 'New project' }).getByRole('textbox', { name: 'Title' });
  await title.fill('tam');
  await title.fill('');
  // assumption: gửi form bằng Enter, không phụ thuộc nút Create bị khóa hay không (chưa có kỳ vọng, Q-25)
  await title.press('Enter');

  await page.goto('projects');
  // assumption: tiền đề, trang danh sách đã tải lại xong
  await expect(page.getByRole('main').getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible();
  // spec: PRJ-R06 (không có gì được tạo)
  expect((await listProjects(owner)).map((p: any) => p.id).sort()).toEqual(before);
});

test('001-ui-04 [PRJ-R06] xóa trống title khi sửa rồi Save: title không đổi', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'owner');
  await page.goto(`projects/${data.dp1}/settings/edit`);
  const dialog = page.getByRole('dialog', { name: 'Edit This Project' });
  const title = dialog.getByRole('textbox', { name: 'Title' });
  // assumption: tiền đề, hộp thoại đã nạp title hiện tại
  await expect(title).toHaveValue('QA Du an');
  await title.fill('');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();

  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  // spec: PRJ-R06 (title giữ nguyên trên giao diện)
  await expect(page.getByRole('navigation', { name: 'Projects', exact: true }).getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible();
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R06
  expect(project.title).toBe('QA Du an');
});
