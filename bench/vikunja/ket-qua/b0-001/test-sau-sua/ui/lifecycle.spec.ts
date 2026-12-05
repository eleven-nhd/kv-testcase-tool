import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

const MERGE = { 'Content-Type': 'application/merge-patch+json' };
const SEED_TITLES = ['QA viec co han', 'QA viec da xong', 'QA viec qua han'];

async function listProjects(api: any): Promise<any[]> {
  const body = await (await api.get('/api/v2/projects?per_page=50')).json();
  return body.items;
}

test('001-ui-11 [PRJ-R17] lưu trữ từ menu project: project bị ẩn khỏi sidebar và danh sách', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'owner');
  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  await page.getByRole('banner', { name: 'main navigation' }).getByRole('button', { name: 'Open project settings menu' }).click();
  await page.getByRole('link', { name: 'Archive', exact: true }).click();
  await page.getByRole('dialog', { name: 'Archive this project' }).getByRole('button', { name: 'Do it!' }).click();

  // spec: PRJ-R17
  await expect.poll(async () => (await (await owner.get(`/api/v2/projects/${data.dp1}`)).json()).is_archived).toBe(true);
  await page.goto('projects');
  const main = page.getByRole('main');
  const sidebar = page.getByRole('navigation', { name: 'Projects', exact: true });
  // assumption: tiền đề, danh sách và sidebar đã tải (Inbox luôn có)
  await expect(main.getByRole('link', { name: 'Inbox', exact: true })).toBeVisible();
  // assumption: tiền đề, sidebar đã tải
  await expect(sidebar.getByRole('link', { name: 'Inbox', exact: true })).toBeVisible();
  // spec: PRJ-R17
  await expect(sidebar.getByRole('link', { name: 'QA Du an', exact: true })).toHaveCount(0);
  // spec: PRJ-R17, PRJ-R20
  await expect(main.getByRole('link', { name: 'QA Du an', exact: true })).toHaveCount(0);
});

test('001-ui-12 [PRJ-R17, PRJ-R19] project đã lưu trữ không thêm được task trên giao diện', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const archived = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { is_archived: true } });
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect(archived.status()).toBe(200);
  await loginUi(page, 'owner');
  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  const main = page.getByRole('main');

  // spec: PRJ-R17 (chỉ đọc: task vẫn xem được)
  await expect(main.getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
  // assumption: giao diện thể hiện "không thêm được task" bằng cách không có ô thêm task; nếu app giữ ô nhập và chỉ server từ chối thì xem lại ca này
  await expect(main.getByRole('textbox', { name: 'Add a task…' })).toHaveCount(0);
});

test('001-ui-13 [PRJ-R18] bỏ lưu trữ từ cùng menu project rồi thêm được task', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const archived = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { is_archived: true } });
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect(archived.status()).toBe(200);
  await loginUi(page, 'owner');
  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  await page.getByRole('banner', { name: 'main navigation' }).getByRole('button', { name: 'Open project settings menu' }).click();
  await page.getByRole('link', { name: 'Un-Archive', exact: true }).click();
  await page.getByRole('dialog', { name: 'Un-Archive this project' }).getByRole('button', { name: 'Do it!' }).click();

  // spec: PRJ-R18
  await expect.poll(async () => (await (await owner.get(`/api/v2/projects/${data.dp1}`)).json()).is_archived).toBe(false);
  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  const main = page.getByRole('main');
  // spec: PRJ-R18 (project trở lại sidebar)
  await expect(page.getByRole('navigation', { name: 'Projects', exact: true }).getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible();
  await main.getByRole('textbox', { name: 'Add a task…' }).fill('sau bo luu tru');
  await main.getByRole('button', { name: 'Add', exact: true }).click();
  // spec: PRJ-R18
  await expect(main.getByRole('link', { name: 'sau bo luu tru', exact: true })).toBeVisible();
  // spec: PRJ-R18
  await expect.poll(async () => (await (await owner.get(`/api/v2/projects/${data.dp1}/tasks?per_page=50`)).json()).items.map((t: any) => t.title)).toContain('sau bo luu tru');
});

test('001-ui-14 [PRJ-R22, PRJ-R23] admin xóa project từ menu: project và project con biến mất', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'owner');
  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  await page.getByRole('banner', { name: 'main navigation' }).getByRole('button', { name: 'Open project settings menu' }).click();
  await page.getByRole('link', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog', { name: 'Delete this project' }).getByRole('button', { name: 'Do it!' }).click();

  // spec: PRJ-R22, PRJ-R16
  await expect.poll(async () => (await owner.get(`/api/v2/projects/${data.dp1}`)).status()).toBe(404);
  const child = await owner.get(`/api/v2/projects/${data.dp2}`);
  // spec: PRJ-R23, PRJ-R16
  expect(child.status()).toBe(404);
  // spec: PRJ-R16
  expect((await child.json()).code).toBe(3001);
  const task = await owner.get(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R23, TSK-R29
  expect(task.status()).toBe(404);

  await page.goto('projects');
  const sidebar = page.getByRole('navigation', { name: 'Projects', exact: true });
  // assumption: tiền đề, sidebar đã tải (Inbox luôn có)
  await expect(sidebar.getByRole('link', { name: 'Inbox', exact: true })).toBeVisible();
  // spec: PRJ-R23
  await expect(sidebar.getByRole('link', { name: 'QA Du an', exact: true })).toHaveCount(0);
  // spec: PRJ-R23
  await expect(sidebar.getByRole('link', { name: 'QA Con', exact: true })).toHaveCount(0);
});

test('001-ui-15 [PRJ-R28] nhân bản từ menu project: có bản sao task, view và project con', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const before: number[] = (await listProjects(owner)).map((p: any) => p.id);
  // assumption: tiền đề, danh sách đọc được và có DP1
  expect(before).toContain(data.dp1);
  await loginUi(page, 'owner');
  await page.goto(`projects/${data.dp1}/${data.dp1ListView}`);
  await page.getByRole('banner', { name: 'main navigation' }).getByRole('button', { name: 'Open project settings menu' }).click();
  await page.getByRole('link', { name: 'Duplicate', exact: true }).click();
  await page.getByRole('dialog', { name: 'Duplicate this project' }).getByRole('button', { name: 'Duplicate', exact: true }).click();

  // spec: PRJ-R28 (bản sao của project và của project con)
  await expect.poll(async () => (await listProjects(owner)).filter((p: any) => !before.includes(p.id)).length).toBe(2);
  const added = (await listProjects(owner)).filter((p: any) => !before.includes(p.id));
  // assumption: không chọn project cha trong hộp thoại thì bản sao của DP1 (đang ở cấp gốc) cũng ở cấp gốc
  const copy = added.find((p: any) => p.parent_project_id === 0);
  // spec: PRJ-R28 (project con của bản sao nằm dưới bản sao)
  expect(added.filter((p: any) => p.id !== copy?.id).map((p: any) => p.parent_project_id)).toEqual([copy?.id]);
  // spec: PRJ-R28
  await expect.poll(async () => (await (await owner.get(`/api/v2/projects/${copy?.id}/tasks?per_page=50`)).json()).items.map((t: any) => t.title).sort()).toEqual(SEED_TITLES);
  const views = (await (await owner.get(`/api/v2/projects/${copy?.id}/views`)).json()).items;
  // spec: PRJ-R28, GEN-R04
  expect(views).toHaveLength(4);

  await page.goto(`projects/${copy?.id}`);
  // spec: PRJ-R28
  await expect(page.getByRole('main').getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
});

test('001-ui-16 [PRJ-R29] project được đánh dấu yêu thích hiện ở đầu sidebar', async ({ page }) => {
  await seedApp();
  const owner = await apiAs('owner');
  const created = await owner.post('/api/v2/projects', { data: { title: 'KB yeu thich' } });
  // assumption: tiền đề, tạo thêm project sau DP1
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  await loginUi(page, 'owner');
  await page.goto('projects');
  const sidebar = page.getByRole('complementary');
  const projects = page.getByRole('navigation', { name: 'Projects', exact: true });
  const link = projects.getByRole('link', { name: 'KB yeu thich', exact: true });
  const isAboveDp1 = async () => {
    const names = (await sidebar.getByRole('link').allInnerTexts()).map((n) => n.trim());
    const favorite = names.indexOf('KB yeu thich');
    const dp1 = names.indexOf('QA Du an');
    return favorite >= 0 && dp1 >= 0 && favorite < dp1;
  };
  // assumption: tiền đề, sidebar đã tải
  await expect(link).toBeVisible();
  // assumption: trước khi đánh dấu, project tạo sau nằm dưới DP1 trong sidebar
  await expect(sidebar.getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible();
  // assumption: trước khi đánh dấu, project tạo sau nằm dưới DP1 trong sidebar
  expect(await isAboveDp1()).toBe(false);

  await link.hover();
  await projects.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'KB yeu thich', exact: true }) }).getByRole('button', { name: 'Mark this project as favorite' }).click();

  // spec: PRJ-R29
  await expect.poll(isAboveDp1).toBe(true);
  // spec: PRJ-R29, openapi schema Project (is_favorite)
  await expect.poll(async () => (await (await owner.get(`/api/v2/projects/${id}`)).json()).is_favorite).toBe(true);
  await page.reload();
  // spec: PRJ-R29 (vẫn ở đầu sidebar sau khi tải lại)
  await expect.poll(isAboveDp1).toBe(true);
});
