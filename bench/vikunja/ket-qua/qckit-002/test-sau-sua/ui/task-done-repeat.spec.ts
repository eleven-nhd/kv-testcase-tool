import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

type Api = Awaited<ReturnType<typeof apiAs>>;

const FIVE_MINUTES = 5 * 60 * 1000;

async function getTask(api: Api, id: number) {
  const res = await api.get(`/api/v2/tasks/${id}`);
  if (res.status() !== 200) throw new Error(`GET task ${id} -> ${res.status()} ${await res.text()}`);
  return res.json();
}

async function countTasks(api: Api, project: number): Promise<number> {
  const res = await api.get(`/api/v2/projects/${project}/tasks`);
  if (res.status() !== 200) throw new Error(`GET tasks of project ${project} -> ${res.status()} ${await res.text()}`);
  return (await res.json()).total;
}

async function createTask(api: Api, project: number, data: Record<string, unknown>) {
  const res = await api.post(`/api/v2/projects/${project}/tasks`, { data });
  if (res.status() !== 201) throw new Error(`QC_SETUP: create task -> ${res.status()} ${await res.text()}`);
  return res.json();
}

async function readView(api: Api, project: number, view: number) {
  const res = await api.get(`/api/v2/projects/${project}/views/${view}`);
  if (res.status() !== 200) throw new Error(`QC_SETUP: read view -> ${res.status()} ${await res.text()}`);
  return res.json();
}

async function listBuckets(api: Api, project: number, view: number): Promise<any[]> {
  const res = await api.get(`/api/v2/projects/${project}/views/${view}/buckets`);
  if (res.status() !== 200) throw new Error(`QC_SETUP: list buckets -> ${res.status()} ${await res.text()}`);
  return (await res.json()).items ?? [];
}

test('002-ui-07 Nút Done đánh dấu xong rồi mở lại', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);
  await loginUi(page, 'owner');
  await page.goto(`/tasks/${dt1}`);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Delete', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');

  const clickedAt = Date.now();
  await main.getByRole('button', { name: 'Mark task done!' }).click();
  // spec: TSK-R09 (trang thể hiện task đã xong)
  await expect(main.getByRole('button', { name: 'Mark as undone' })).toBeVisible();
  // spec: TSK-R09
  await expect.poll(async () => (await getTask(owner, dt1)).done).toBe(true);
  const closed = await getTask(owner, dt1);
  // spec: TSK-R10
  expect(Math.abs(Date.parse(closed.done_at) - clickedAt)).toBeLessThanOrEqual(FIVE_MINUTES);

  await main.getByRole('button', { name: 'Mark as undone' }).click();
  // spec: TSK-R09 (task mở lại)
  await expect(main.getByRole('button', { name: 'Mark task done!' })).toBeVisible();
  // spec: TSK-R09
  await expect.poll(async () => (await getTask(owner, dt1)).done).toBe(false);
});

test('002-ui-08 Kanban: xong sang Done, bỏ đánh dấu về default bucket', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const view = Number(data.dp1KanbanView);
  const config = await readView(owner, dp1, view);
  const buckets = await listBuckets(owner, dp1, view);
  const defaultBucket = buckets.find((b) => b.id === (config.default_bucket_id || buckets[0]?.id));
  const doneBucket = buckets.find((b) => b.id === config.done_bucket_id);
  if (!defaultBucket || !doneBucket) throw new Error('QC_SETUP: kanban view lacks default or done bucket');
  const other = buckets.find((b) => b.id !== defaultBucket.id && b.id !== doneBucket.id);
  if (!other) throw new Error('QC_SETUP: no bucket besides default and done');
  const place = await owner.put(`/api/v2/projects/${dp1}/views/${view}/buckets/${other.id}/tasks`, { data: { task_id: dt1 } });
  if (place.status() !== 200) throw new Error(`QC_SETUP: move DT1 to bucket -> ${place.status()} ${await place.text()}`);

  await loginUi(page, 'owner');
  await page.goto(`/projects/${dp1}/${data.dp1ListView}`);
  const main = page.getByRole('main');
  const checkbox = main.getByRole('checkbox', { name: "Mark 'QA viec co han' as done" });
  await checkbox.waitFor({ state: 'attached' });
  await page.waitForLoadState('networkidle');
  // Checkbox bị ẩn nên đánh dấu bằng bàn phím.
  await checkbox.focus();
  await page.keyboard.press('Space');
  // spec: TSK-R09 (chờ lưu xong trước khi mở Kanban)
  await expect.poll(async () => (await getTask(owner, dt1)).done).toBe(true);

  const column = (title: string) =>
    main.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) });

  await page.goto(`/projects/${dp1}/${view}`);
  // spec: TSK-R11
  await expect(column(doneBucket.title).getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();

  await page.goto(`/tasks/${dt1}`);
  await main.getByRole('button', { name: 'Delete', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');
  await main.getByRole('button', { name: 'Mark as undone' }).click();
  // spec: TSK-R09 (chờ lưu xong trước khi mở Kanban)
  await expect.poll(async () => (await getTask(owner, dt1)).done).toBe(false);

  await page.goto(`/projects/${dp1}/${view}`);
  // spec: TSK-R51
  await expect(column(defaultBucket.title).getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible();
});

test('002-ui-09 Đặt lặp hằng tuần rồi hoàn thành', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const created = await createTask(owner, dp1, { title: 'UI lap tuan', due_date: '2030-01-10T10:00:00Z' });
  const before = await countTasks(owner, dp1);
  await loginUi(page, 'owner');
  await page.goto(`/tasks/${created.id}`);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Delete', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');

  await main.getByRole('button', { name: 'Set Repeating Interval' }).click();
  await main.getByRole('button', { name: 'Every Week' }).click();
  // spec: TSK-R19 (chờ lưu: một tuần = 604800 giây)
  await expect.poll(async () => (await getTask(owner, created.id)).repeat_after).toBe(604800);

  await main.getByRole('button', { name: 'Mark task done!' }).click();
  // spec: TSK-R20; TSK-R19
  await expect
    .poll(async () => Date.parse((await getTask(owner, created.id)).due_date))
    .toBe(Date.parse('2030-01-17T10:00:00Z'));
  const after = await getTask(owner, created.id);
  // spec: TSK-R18
  expect(after.done).toBe(false);
  // spec: TSK-R18
  expect(await countTasks(owner, dp1)).toBe(before);
});

test('002-ui-10 Đặt lặp From completion date rồi hoàn thành', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const created = await createTask(owner, dp1, { title: 'UI lap tu luc xong', due_date: '2030-01-10T10:00:00Z' });
  await loginUi(page, 'owner');
  await page.goto(`/tasks/${created.id}`);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Delete', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');

  await main.getByRole('button', { name: 'Set Repeating Interval' }).click();
  await main.getByRole('combobox', { name: 'Repeat mode:' }).selectOption({ label: 'From completion date' });
  const amount = main.getByRole('spinbutton', { name: 'Specify an amount…' });
  await amount.fill('1');
  await main
    .getByRole('combobox')
    .filter({ has: page.locator('option', { hasText: 'Weeks' }) })
    .selectOption({ label: 'Days' });
  await amount.press('Tab');
  // spec: TSK-R19; schema Task repeat_mode (chờ lưu: 1 ngày = 86400 giây, mode 2)
  await expect
    .poll(async () => {
      const task = await getTask(owner, created.id);
      return [task.repeat_after, task.repeat_mode];
    })
    .toEqual([86400, 2]);

  const clickedAt = Date.now();
  await main.getByRole('button', { name: 'Mark task done!' }).click();
  // spec: TSK-R22
  await expect
    .poll(async () => Math.abs(Date.parse((await getTask(owner, created.id)).due_date) - (clickedAt + 86400 * 1000)))
    .toBeLessThanOrEqual(FIVE_MINUTES);
  // spec: TSK-R18
  expect((await getTask(owner, created.id)).done).toBe(false);
});
