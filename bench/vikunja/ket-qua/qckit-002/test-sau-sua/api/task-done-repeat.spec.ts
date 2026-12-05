import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

type Api = Awaited<ReturnType<typeof apiAs>>;

const MERGE = { 'Content-Type': 'application/merge-patch+json' };
const FIVE_MINUTES = 5 * 60 * 1000;

async function getTask(api: Api, id: number, query = '') {
  const res = await api.get(`/api/v2/tasks/${id}${query}`);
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

function bucketIn(task: any, view: number): number | undefined {
  return (task.buckets ?? []).find((b: any) => b.project_view_id === view)?.id;
}

test('002-api-15 Đánh dấu xong và mở lại; done_at client gửi bị bỏ qua', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);

  const startedAt = Date.now();
  const done = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { done: true, done_at: '2000-01-01T00:00:00Z' } });
  // spec: TSK-R09; patch-tasks-read 200
  expect(done.status()).toBe(200);
  const closed = await getTask(owner, dt1);
  // spec: TSK-R09
  expect(closed.done).toBe(true);
  // spec: TSK-R10
  expect(Date.parse(closed.done_at)).not.toBe(Date.parse('2000-01-01T00:00:00Z'));
  // spec: TSK-R10
  expect(Math.abs(Date.parse(closed.done_at) - startedAt)).toBeLessThanOrEqual(FIVE_MINUTES);

  const reopen = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { done: false } });
  // spec: TSK-R09; patch-tasks-read 200
  expect(reopen.status()).toBe(200);
  // spec: TSK-R09
  expect((await getTask(owner, dt1)).done).toBe(false);
});

test('002-api-16 Chỉ gửi done_at không đặt được giá trị', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);

  await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { done_at: '2000-01-01T00:00:00Z' } });
  const task = await getTask(owner, dt1);
  // spec: TSK-R10
  expect(task.done).toBe(false);
  // spec: TSK-R10
  expect(Date.parse(task.done_at)).not.toBe(Date.parse('2000-01-01T00:00:00Z'));

  const create = await owner.post(`/api/v2/projects/${dp1}/tasks`, {
    data: { title: 'KB done_at', done: true, done_at: '2000-01-01T00:00:00Z' },
  });
  // spec: TSK-R10; tasks-create 201
  expect(create.status()).toBe(201);
  const created = await getTask(owner, (await create.json()).id);
  // spec: TSK-R10
  expect(Date.parse(created.done_at)).not.toBe(Date.parse('2000-01-01T00:00:00Z'));
});

test('002-api-17 Đánh dấu xong thì task sang done bucket', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const view = Number(data.dp1KanbanView);
  const doneBucket: number = (await readView(owner, dp1, view)).done_bucket_id;
  if (!doneBucket) throw new Error('QC_SETUP: kanban view has no done_bucket_id');
  const initial = bucketIn(await getTask(owner, dt1, '?expand=buckets'), view);
  if (initial === doneBucket) throw new Error('QC_SETUP: DT1 is already in the done bucket');

  const done = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R09; patch-tasks-read 200
  expect(done.status()).toBe(200);
  const after = await getTask(owner, dt1, '?expand=buckets');
  // spec: TSK-R11; schema ProjectView done_bucket_id
  expect(bucketIn(after, view)).toBe(doneBucket);
});

test('002-api-18 Bỏ đánh dấu thì về default bucket, không về bucket cũ', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const view = Number(data.dp1KanbanView);
  const config = await readView(owner, dp1, view);
  const buckets = await listBuckets(owner, dp1, view);
  const defaultBucket: number = config.default_bucket_id || buckets[0]?.id;
  const doneBucket: number = config.done_bucket_id;
  if (!defaultBucket || !doneBucket) throw new Error('QC_SETUP: kanban view lacks default or done bucket');
  const other = buckets.find((b) => b.id !== defaultBucket && b.id !== doneBucket);
  if (!other) throw new Error('QC_SETUP: no bucket besides default and done');
  const place = await owner.put(`/api/v2/projects/${dp1}/views/${view}/buckets/${other.id}/tasks`, { data: { task_id: dt1 } });
  if (place.status() !== 200) throw new Error(`QC_SETUP: move DT1 to bucket -> ${place.status()} ${await place.text()}`);

  const done = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R09; patch-tasks-read 200
  expect(done.status()).toBe(200);
  // spec: TSK-R11
  expect(bucketIn(await getTask(owner, dt1, '?expand=buckets'), view)).toBe(doneBucket);

  const reopen = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { done: false } });
  // spec: TSK-R09; patch-tasks-read 200
  expect(reopen.status()).toBe(200);
  // spec: TSK-R51; schema ProjectView default_bucket_id
  expect(bucketIn(await getTask(owner, dt1, '?expand=buckets'), view)).toBe(defaultBucket);
});

test('002-api-22 Lặp Default: cùng task vẫn mở, ngày và reminder dời một chu kỳ', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const created = await createTask(owner, dp1, {
    title: 'KB lap mac dinh',
    due_date: '2030-01-10T10:00:00Z',
    start_date: '2030-01-08T10:00:00Z',
    end_date: '2030-01-09T10:00:00Z',
    repeat_after: 604800,
    repeat_mode: 0,
    reminders: [{ reminder: '2030-01-09T08:00:00Z' }],
  });
  const before = await countTasks(owner, dp1);

  const done = await owner.patch(`/api/v2/tasks/${created.id}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R18; patch-tasks-read 200
  expect(done.status()).toBe(200);
  const task = await getTask(owner, created.id);
  // spec: TSK-R18
  expect(await countTasks(owner, dp1)).toBeLessThanOrEqual(before);
  // spec: TSK-R18
  expect(task.done).toBe(false);
  // spec: TSK-R18; TSK-R19; TSK-R20
  expect(Date.parse(task.due_date)).toBe(Date.parse('2030-01-17T10:00:00Z'));
  // spec: TSK-R18; TSK-R20
  expect(Date.parse(task.start_date)).toBe(Date.parse('2030-01-15T10:00:00Z'));
  // spec: TSK-R18; TSK-R20
  expect(Date.parse(task.end_date)).toBe(Date.parse('2030-01-16T10:00:00Z'));
  // spec: TSK-R18; TSK-R20
  expect(task.reminders).toHaveLength(1);
  // spec: TSK-R18; TSK-R20
  expect(Date.parse(task.reminders[0].reminder)).toBe(Date.parse('2030-01-16T08:00:00Z'));
});

test('002-api-23 Monthly: tháng ngắn hơn lấy ngày cuối tháng', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const feb = await createTask(owner, dp1, { title: 'KB thang 2030-01-31', due_date: '2030-01-31T10:00:00Z', repeat_mode: 1 });
  const leap = await createTask(owner, dp1, { title: 'KB thang 2028-01-31', due_date: '2028-01-31T10:00:00Z', repeat_mode: 1 });
  const april = await createTask(owner, dp1, { title: 'KB thang 2030-03-31', due_date: '2030-03-31T10:00:00Z', repeat_mode: 1 });

  const doneFeb = await owner.patch(`/api/v2/tasks/${feb.id}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R18; patch-tasks-read 200
  expect(doneFeb.status()).toBe(200);
  const doneLeap = await owner.patch(`/api/v2/tasks/${leap.id}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R18; patch-tasks-read 200
  expect(doneLeap.status()).toBe(200);
  const doneApril = await owner.patch(`/api/v2/tasks/${april.id}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R18; patch-tasks-read 200
  expect(doneApril.status()).toBe(200);

  const afterFeb = await getTask(owner, feb.id);
  const afterLeap = await getTask(owner, leap.id);
  const afterApril = await getTask(owner, april.id);
  // spec: TSK-R21
  expect(Date.parse(afterFeb.due_date)).toBe(Date.parse('2030-02-28T10:00:00Z'));
  // spec: TSK-R21
  expect(Date.parse(afterLeap.due_date)).toBe(Date.parse('2028-02-29T10:00:00Z'));
  // spec: TSK-R21
  expect(Date.parse(afterApril.due_date)).toBe(Date.parse('2030-04-30T10:00:00Z'));
  // spec: TSK-R18
  expect(afterFeb.done).toBe(false);
  // spec: TSK-R18
  expect(afterLeap.done).toBe(false);
  // spec: TSK-R18
  expect(afterApril.done).toBe(false);
});

test('002-api-24 Monthly: giữ cùng ngày, qua năm, không dùng repeat_after', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const a = await createTask(owner, dp1, { title: 'KB thang A', due_date: '2030-03-15T10:00:00Z', repeat_mode: 1, repeat_after: 60 });
  const b = await createTask(owner, dp1, { title: 'KB thang B', due_date: '2030-12-15T10:00:00Z', repeat_mode: 1 });

  const doneA = await owner.patch(`/api/v2/tasks/${a.id}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R18; patch-tasks-read 200
  expect(doneA.status()).toBe(200);
  const doneB = await owner.patch(`/api/v2/tasks/${b.id}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R18; patch-tasks-read 200
  expect(doneB.status()).toBe(200);

  const afterA = await getTask(owner, a.id);
  const afterB = await getTask(owner, b.id);
  // spec: TSK-R21; schema Task repeat_mode (1 = monthly, ignores repeat_after)
  expect(Date.parse(afterA.due_date)).toBe(Date.parse('2030-04-15T10:00:00Z'));
  // spec: TSK-R21
  expect(Date.parse(afterB.due_date)).toBe(Date.parse('2031-01-15T10:00:00Z'));
  // spec: TSK-R18
  expect(afterA.done).toBe(false);
  // spec: TSK-R18
  expect(afterB.done).toBe(false);
});

test('002-api-25 Monthly: start, end, reminder cũng dời', async () => {
  // assumption: ở chế độ Monthly, start, end và reminder cũng dời theo quy tắc "cùng ngày tháng sau"
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const created = await createTask(owner, dp1, {
    title: 'KB thang du ngay',
    due_date: '2030-03-15T10:00:00Z',
    start_date: '2030-03-10T10:00:00Z',
    end_date: '2030-03-12T10:00:00Z',
    repeat_mode: 1,
    reminders: [{ reminder: '2030-03-14T08:00:00Z' }],
  });

  const done = await owner.patch(`/api/v2/tasks/${created.id}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R18; patch-tasks-read 200
  expect(done.status()).toBe(200);
  const task = await getTask(owner, created.id);
  // spec: TSK-R18; TSK-R21
  expect(Date.parse(task.start_date)).toBe(Date.parse('2030-04-10T10:00:00Z'));
  // spec: TSK-R18; TSK-R21
  expect(Date.parse(task.end_date)).toBe(Date.parse('2030-04-12T10:00:00Z'));
  // spec: TSK-R18; TSK-R21
  expect(task.reminders).toHaveLength(1);
  // spec: TSK-R18; TSK-R21
  expect(Date.parse(task.reminders[0].reminder)).toBe(Date.parse('2030-04-14T08:00:00Z'));
});

test('002-api-26 From completion date: due mới tính từ lúc đánh dấu xong', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const created = await createTask(owner, dp1, {
    title: 'KB lap tu luc xong',
    due_date: '2030-01-10T10:00:00Z',
    repeat_after: 86400,
    repeat_mode: 2,
  });
  const before = await countTasks(owner, dp1);

  const completedAt = Date.now();
  const done = await owner.patch(`/api/v2/tasks/${created.id}`, { headers: MERGE, data: { done: true } });
  // spec: TSK-R18; patch-tasks-read 200
  expect(done.status()).toBe(200);
  const task = await getTask(owner, created.id);
  // spec: TSK-R18
  expect(task.done).toBe(false);
  // spec: TSK-R18
  expect(await countTasks(owner, dp1)).toBeLessThanOrEqual(before);
  // spec: TSK-R22; TSK-R19
  expect(Math.abs(Date.parse(task.due_date) - (completedAt + 86400 * 1000))).toBeLessThanOrEqual(FIVE_MINUTES);
});
