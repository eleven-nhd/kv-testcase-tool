import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

type Api = Awaited<ReturnType<typeof apiAs>>;

async function getTask(api: Api, id: number) {
  const res = await api.get(`/api/v2/tasks/${id}`);
  if (res.status() !== 200) throw new Error(`GET task ${id} -> ${res.status()} ${await res.text()}`);
  return res.json();
}

async function listTasks(api: Api, project: number) {
  const res = await api.get(`/api/v2/projects/${project}/tasks`);
  if (res.status() !== 200) throw new Error(`GET tasks of project ${project} -> ${res.status()} ${await res.text()}`);
  const body = await res.json();
  return { total: body.total as number, items: (body.items ?? []) as any[] };
}

test('002-ui-01 Writer tạo task trên list và sửa title', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'writer');
  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  await page.waitForLoadState('networkidle');
  const main = page.getByRole('main');

  await main.getByRole('textbox', { name: 'Add a task…' }).fill('UI writer tao');
  await main.getByRole('button', { name: 'Add', exact: true }).click();
  const link = main.getByRole('link', { name: 'UI writer tao', exact: true });
  // spec: PRJ-R26
  await expect(link).toBeVisible();

  await link.click();
  await page.waitForURL(/\/tasks\/\d+/);
  const id = Number(new URL(page.url()).pathname.split('/').pop());
  await main.getByRole('button', { name: 'Delete', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');
  const heading = main.getByRole('heading', { name: 'Title', level: 1 });
  await heading.fill('UI writer sua');
  await heading.press('Enter');
  // spec: PRJ-R26 (GET bằng owner trả title mới)
  await expect.poll(async () => (await getTask(owner, id)).title).toBe('UI writer sua');

  await page.reload();
  // spec: PRJ-R26
  await expect(heading).toHaveText('UI writer sua');
});

test('002-ui-02 Reader không lưu được thay đổi nào', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const before = await getTask(owner, dt1);
  const countBefore = (await listTasks(owner, dp1)).total;
  await loginUi(page, 'reader');

  // Theo dõi request đang chạy để chờ giao diện yên sau mỗi thao tác thử.
  const pending = new Set<unknown>();
  let lastActivity = Date.now();
  page.on('request', (r) => { pending.add(r); lastActivity = Date.now(); });
  page.on('requestfinished', (r) => { pending.delete(r); lastActivity = Date.now(); });
  page.on('requestfailed', (r) => { pending.delete(r); lastActivity = Date.now(); });
  const settle = async () => {
    lastActivity = Date.now();
    // spec: PRJ-R25 (chờ các request kết thúc trước khi kiểm dữ liệu)
    await expect.poll(() => pending.size === 0 && Date.now() - lastActivity > 1500, { timeout: 15000 }).toBe(true);
  };

  await page.goto(`/projects/${dp1}/${data.dp1ListView}`);
  const main = page.getByRole('main');
  // spec: PRJ-R25
  await expect(main.getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
  // spec: PRJ-R25
  await expect(main.getByRole('link', { name: 'QA viec qua han', exact: true })).toBeVisible();
  await settle();

  const addBox = main.getByRole('textbox', { name: 'Add a task…' });
  if ((await addBox.isVisible()) && (await addBox.isEditable())) {
    await addBox.fill('UI reader tao');
    await addBox.press('Enter');
  }
  await settle();

  await page.goto(`/tasks/${dt1}`);
  const heading = main.getByRole('heading', { name: 'Title', level: 1 });
  await heading.waitFor();
  await settle();
  const editable = await heading.getAttribute('contenteditable');
  if (editable !== null && editable !== 'false') {
    await heading.fill('UI reader sua');
    await heading.press('Enter');
  }
  await settle();

  const markDone = main.getByRole('button', { name: 'Mark task done!' });
  if ((await markDone.isVisible()) && (await markDone.isEnabled())) await markDone.click();
  await settle();

  const remove = main.getByRole('button', { name: 'Delete', exact: true });
  if ((await remove.isVisible()) && (await remove.isEnabled())) await remove.click();
  await settle();
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'Do it!' });
  if (await confirm.isVisible()) await confirm.click();
  await settle();

  const afterList = await listTasks(owner, dp1);
  // spec: PRJ-R25
  expect(afterList.total).toBe(countBefore);
  // spec: PRJ-R25
  expect(afterList.items.map((t) => t.title)).not.toContain('UI reader tao');
  const still = await owner.get(`/api/v2/tasks/${dt1}`);
  // spec: PRJ-R25
  expect(still.status()).toBe(200);
  const after = await still.json();
  // spec: PRJ-R25
  expect(after.title).toBe(before.title);
  // spec: PRJ-R25
  expect(after.done).toBe(before.done);
});

test('002-ui-03 Sửa title tại chỗ, còn sau khi tải lại', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);
  await loginUi(page, 'owner');
  await page.goto(`/tasks/${dt1}`);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Delete', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');

  const heading = main.getByRole('heading', { name: 'Title', level: 1 });
  await heading.click();
  await heading.fill('UI title moi');
  await heading.press('Enter');
  // spec: TSK-R07
  await expect(heading).toHaveText('UI title moi');
  // spec: TSK-R07 (GET DT1 trả title mới)
  await expect.poll(async () => (await getTask(owner, dt1)).title).toBe('UI title moi');

  await page.reload();
  // spec: TSK-R07
  await expect(heading).toHaveText('UI title moi');
});

test('002-ui-04 Chuyển task sang project khác từ trang chi tiết', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);
  const dp2 = Number(data.dp2);
  await loginUi(page, 'owner');
  await page.goto(`/tasks/${dt1}`);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Delete', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');

  await main.getByRole('button', { name: 'Move', exact: true }).click();
  await page.getByRole('combobox', { name: 'Type to search for a project…' }).pressSequentially('QA Con', { delay: 80 });
  await page.getByRole('option', { name: /^QA Con/ }).click();
  // spec: TSK-R08; TSK-R06
  await expect.poll(async () => (await getTask(owner, dt1)).project_id).toBe(dp2);

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  // Task còn lại của DP1 hiện ra thì list đã tải xong.
  await main.getByRole('link', { name: 'QA viec qua han', exact: true }).waitFor();
  // spec: TSK-R06
  await expect(main.getByRole('link', { name: 'QA viec co han', exact: true })).toHaveCount(0);
});

test('002-ui-12 Writer xóa task', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt2 = Number(data.dt2);
  await loginUi(page, 'writer');
  await page.goto(`/tasks/${dt2}`);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Delete', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');

  await main.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Do it!' }).click();
  // spec: TSK-R29
  await expect.poll(async () => (await owner.get(`/api/v2/tasks/${dt2}`)).status()).toBe(404);

  await page.goto(`/projects/${data.dp1}/${data.dp1ListView}`);
  // Task còn lại của DP1 hiện ra thì list đã tải xong.
  await main.getByRole('link', { name: 'QA viec co han', exact: true }).waitFor();
  // spec: PRJ-R26; TSK-R28
  await expect(main.getByRole('link', { name: 'QA viec qua han', exact: true })).toHaveCount(0);

  const gone = await owner.get(`/api/v2/tasks/${dt2}`);
  // spec: TSK-R29
  expect((await gone.json()).code).toBe(4002);
});
