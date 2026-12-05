import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

type Api = Awaited<ReturnType<typeof apiAs>>;

const MERGE = { 'Content-Type': 'application/merge-patch+json' };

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

async function createProject(api: Api, title: string): Promise<number> {
  const res = await api.post('/api/v2/projects', { data: { title } });
  if (res.status() !== 201) throw new Error(`QC_SETUP: create project -> ${res.status()} ${await res.text()}`);
  return (await res.json()).id;
}

async function createTask(api: Api, project: number, data: Record<string, unknown>) {
  const res = await api.post(`/api/v2/projects/${project}/tasks`, { data });
  if (res.status() !== 201) throw new Error(`QC_SETUP: create task -> ${res.status()} ${await res.text()}`);
  return res.json();
}

test('002-api-01 Tạo task: 201, creator là người gọi, server gán index', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);

  const first = await owner.post(`/api/v2/projects/${dp1}/tasks`, { data: { title: 'KB task' } });
  // spec: POST /projects/{project}/tasks (tasks-create) 201
  expect(first.status()).toBe(201);
  const second = await owner.post(`/api/v2/projects/${dp1}/tasks`, { data: { title: 'KB task 2' } });
  // spec: POST /projects/{project}/tasks (tasks-create) 201
  expect(second.status()).toBe(201);

  const one = await getTask(owner, (await first.json()).id);
  const two = await getTask(owner, (await second.json()).id);
  const seeded = [
    (await getTask(owner, Number(data.dt1))).index,
    (await getTask(owner, Number(data.dt2))).index,
    (await getTask(owner, Number(data.dt3))).index,
  ];

  // spec: TSK-R02
  expect(one.created_by.username).toBe('qa_owner');
  // spec: TSK-R02
  expect(two.created_by.username).toBe('qa_owner');
  // spec: TSK-R04
  expect(one.index).toBeGreaterThan(0);
  // spec: TSK-R04
  expect(two.index).toBeGreaterThan(0);
  // spec: TSK-R04
  expect(one.index).not.toBe(two.index);
  // spec: TSK-R04
  expect(seeded).not.toContain(one.index);
  // spec: TSK-R04
  expect(seeded).not.toContain(two.index);
});

test('002-api-02 Title rỗng hoặc thiếu bị từ chối, 1 ký tự được nhận', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const before = (await listTasks(owner, dp1)).total;

  const empty = await owner.post(`/api/v2/projects/${dp1}/tasks`, { data: { title: '' } });
  // spec: TSK-R01; schema Task title.minLength=1
  expect(empty.ok()).toBe(false);
  // spec: TSK-R01; schema Task title.minLength=1
  expect((await listTasks(owner, dp1)).total).toBe(before);

  const missing = await owner.post(`/api/v2/projects/${dp1}/tasks`, { data: { description: '<p>khong co title</p>' } });
  // spec: TSK-R01; AC1
  expect(missing.ok()).toBe(false);
  // spec: TSK-R01; AC1
  expect((await listTasks(owner, dp1)).total).toBe(before);

  const valid = await owner.post(`/api/v2/projects/${dp1}/tasks`, { data: { title: 'a' } });
  // spec: schema Task title.minLength=1; tasks-create 201
  expect(valid.status()).toBe(201);
  const created = await getTask(owner, (await valid.json()).id);
  // spec: schema Task title.minLength=1; tasks-create
  expect(created.title).toBe('a');
});

test('002-api-06 PUT cả object và PATCH đổi title, trường khác giữ nguyên', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const dt1 = Number(data.dt1);
  const before = await getTask(owner, dt1);

  const put = await owner.put(`/api/v2/tasks/${dt1}`, { data: { ...before, title: 'QA sua bang PUT' } });
  // spec: tasks-update 200
  expect(put.status()).toBe(200);
  const afterPut = await getTask(owner, dt1);
  // spec: tasks-update
  expect(afterPut.title).toBe('QA sua bang PUT');
  // spec: tasks-update
  expect(afterPut.due_date).toBe(before.due_date);
  // spec: tasks-update
  expect(afterPut.priority).toBe(before.priority);
  // spec: tasks-update
  expect(afterPut.description).toBe(before.description);

  const patch = await writer.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { title: 'QA writer sua' } });
  // spec: PRJ-R26; patch-tasks-read 200
  expect(patch.status()).toBe(200);
  const afterPatch = await getTask(owner, dt1);
  // spec: PRJ-R26; patch-tasks-read
  expect(afterPatch.title).toBe('QA writer sua');
  // spec: tasks-update (PATCH là sửa một phần)
  expect(afterPatch.due_date).toBe(before.due_date);
  // spec: tasks-update (PATCH là sửa một phần)
  expect(afterPatch.priority).toBe(before.priority);
  // spec: tasks-update (PATCH là sửa một phần)
  expect(afterPatch.description).toBe(before.description);
});

test('002-api-07 Owner chuyển task sang project khác', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const target = await createProject(owner, 'KB rieng');

  const res = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { project_id: target } });
  // spec: TSK-R06; patch-tasks-read 200
  expect(res.status()).toBe(200);
  // spec: TSK-R06
  expect((await getTask(owner, dt1)).project_id).toBe(target);
  const sourceIds = (await listTasks(owner, dp1)).items.map((t) => t.id);
  const targetIds = (await listTasks(owner, target)).items.map((t) => t.id);
  // spec: TSK-R06
  expect(sourceIds).not.toContain(dt1);
  // spec: TSK-R06
  expect(targetIds).toContain(dt1);
});

test('002-api-09 Task chuyển đến không trùng index với task sẵn có', async () => {
  // assumption: "số thứ tự trong project" (TSK-R04) được hiểu là không trùng trong cùng project, kể cả sau khi chuyển đến
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);
  const target = await createProject(owner, 'KB rieng');
  const existing = await createTask(owner, target, { title: 'KB co san' });

  const res = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { project_id: target } });
  // spec: TSK-R06 (bước chuyển phải thành công thì index mới so được)
  expect(res.status()).toBe(200);
  const moved = await getTask(owner, dt1);
  const stayed = await getTask(owner, existing.id);
  // spec: TSK-R04
  expect(moved.index).not.toBe(stayed.index);
});

test('002-api-10 Start/end date và các trường khác được lưu khi tạo và sửa', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);

  const create = await owner.post(`/api/v2/projects/${dp1}/tasks`, {
    data: {
      title: 'KB du',
      description: '<p>x</p>',
      start_date: '2030-02-01T09:00:00Z',
      end_date: '2030-02-05T17:00:00Z',
      due_date: '2030-02-06T09:00:00Z',
      priority: 4,
      percent_done: 0.5,
      hex_color: '1a2b3c',
    },
  });
  // spec: TSK-R13; schema Task; tasks-create 201
  expect(create.status()).toBe(201);
  const id = (await create.json()).id;
  const task = await getTask(owner, id);
  // spec: schema Task
  expect(task.title).toBe('KB du');
  // spec: schema Task
  expect(task.description).toBe('<p>x</p>');
  // spec: TSK-R13
  expect(Date.parse(task.start_date)).toBe(Date.parse('2030-02-01T09:00:00Z'));
  // spec: TSK-R13
  expect(Date.parse(task.end_date)).toBe(Date.parse('2030-02-05T17:00:00Z'));
  // spec: schema Task
  expect(Date.parse(task.due_date)).toBe(Date.parse('2030-02-06T09:00:00Z'));
  // spec: schema Task
  expect(task.priority).toBe(4);
  // spec: schema Task
  expect(task.percent_done).toBe(0.5);
  // spec: schema Task
  expect(task.hex_color).toBe('1a2b3c');

  const patch = await owner.patch(`/api/v2/tasks/${id}`, {
    headers: MERGE,
    data: { start_date: '2030-02-02T10:00:00Z', end_date: '2030-02-04T16:00:00Z' },
  });
  // spec: TSK-R13; patch-tasks-read 200
  expect(patch.status()).toBe(200);
  const after = await getTask(owner, id);
  // spec: TSK-R13
  expect(Date.parse(after.start_date)).toBe(Date.parse('2030-02-02T10:00:00Z'));
  // spec: TSK-R13
  expect(Date.parse(after.end_date)).toBe(Date.parse('2030-02-04T16:00:00Z'));
  // spec: patch-tasks-read (due_date giữ nguyên)
  expect(Date.parse(after.due_date)).toBe(Date.parse('2030-02-06T09:00:00Z'));
});

test('002-api-11 percent_done 0 và 1 được nhận', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);

  const one = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { percent_done: 1 } });
  // spec: TSK-R16
  expect(one.status()).toBe(200);
  // spec: TSK-R16
  expect((await getTask(owner, dt1)).percent_done).toBe(1);

  const zero = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { percent_done: 0 } });
  // spec: TSK-R16
  expect(zero.status()).toBe(200);
  // spec: TSK-R16
  expect((await getTask(owner, dt1)).percent_done).toBe(0);
});

test('002-api-12 percent_done -0.01 và 1.01 bị từ chối', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const base = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { percent_done: 0.5 } });
  if (base.status() !== 200) throw new Error(`QC_SETUP: set percent_done 0.5 -> ${base.status()}`);
  const prepared = await getTask(owner, dt1);
  if (prepared.percent_done !== 0.5) throw new Error(`QC_SETUP: percent_done is ${prepared.percent_done}, wanted 0.5`);
  const before = (await listTasks(owner, dp1)).total;

  const low = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { percent_done: -0.01 } });
  // spec: TSK-R16
  expect(low.ok()).toBe(false);
  // spec: TSK-R16
  expect((await getTask(owner, dt1)).percent_done).toBe(0.5);

  const high = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { percent_done: 1.01 } });
  // spec: TSK-R16
  expect(high.ok()).toBe(false);
  // spec: TSK-R16
  expect((await getTask(owner, dt1)).percent_done).toBe(0.5);

  const create = await owner.post(`/api/v2/projects/${dp1}/tasks`, { data: { title: 'KB tien do sai', percent_done: 1.01 } });
  // spec: TSK-R16
  expect(create.ok()).toBe(false);
  // spec: TSK-R16
  expect((await listTasks(owner, dp1)).total).toBe(before);
});

test('002-api-13 hex_color 7 ký tự được nhận, 8 bị từ chối', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const before = (await listTasks(owner, dp1)).total;

  const seven = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { hex_color: 'abcdef1' } });
  // spec: TSK-R17
  expect(seven.status()).toBe(200);
  // spec: TSK-R17
  expect((await getTask(owner, dt1)).hex_color).toBe('abcdef1');

  const eight = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { hex_color: 'abcdef12' } });
  // spec: TSK-R17
  expect(eight.ok()).toBe(false);
  // spec: TSK-R17
  expect((await getTask(owner, dt1)).hex_color).toBe('abcdef1');

  const create = await owner.post(`/api/v2/projects/${dp1}/tasks`, { data: { title: 'KB mau sai', hex_color: 'abcdef12' } });
  // spec: TSK-R17
  expect(create.ok()).toBe(false);
  // spec: TSK-R17
  expect((await listTasks(owner, dp1)).total).toBe(before);
});

test('002-api-14 hex_color không bao giờ lưu kèm #', async () => {
  // assumption: "không gồm #" nghĩa là giá trị đọc lại không bao giờ chứa #; từ chối hay chuẩn hóa đều chấp nhận
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);

  await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { hex_color: '#1a2b3c' } });
  const task = await getTask(owner, dt1);
  // spec: TSK-R17
  expect(task.hex_color ?? '').not.toContain('#');
});

test('002-api-19 Reminder tương đối với due date được lưu', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);

  const create = await owner.post(`/api/v2/projects/${dp1}/tasks`, {
    data: { title: 'KB nhac', due_date: '2030-02-06T09:00:00Z', reminders: [{ relative_to: 'due_date', relative_period: -3600 }] },
  });
  // spec: TSK-R23; tasks-create 201
  expect(create.status()).toBe(201);
  const task = await getTask(owner, (await create.json()).id);
  // spec: TSK-R23; schema TaskReminder
  expect(task.reminders).toHaveLength(1);
  // spec: TSK-R23; schema TaskReminder
  expect(task.reminders[0].relative_to).toBe('due_date');
  // spec: TSK-R23; schema TaskReminder
  expect(task.reminders[0].relative_period).toBe(-3600);
});

test('002-api-20 Tạo task với reminder thiếu mốc: 4022', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  const before = (await listTasks(owner, dp1)).total;

  const res = await owner.post(`/api/v2/projects/${dp1}/tasks`, {
    data: { title: 'KB nhac thieu moc', due_date: '2030-02-06T09:00:00Z', reminders: [{ relative_period: -3600 }] },
  });
  // spec: TSK-R24
  expect(res.ok()).toBe(false);
  // spec: TSK-R24
  expect((await listTasks(owner, dp1)).total).toBe(before);
  // spec: TSK-R24; schema VikunjaErrorModel
  expect((await res.json()).code).toBe(4022);
});

test('002-api-21 Sửa task với reminder thiếu mốc: 4022', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);
  const before = await getTask(owner, dt1);

  const res = await owner.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { reminders: [{ relative_period: -3600 }] } });
  // spec: TSK-R24
  expect(res.ok()).toBe(false);
  const after = await getTask(owner, dt1);
  // spec: TSK-R24
  expect(after.reminders ?? []).toEqual(before.reminders ?? []);
  // spec: TSK-R24; schema VikunjaErrorModel
  expect((await res.json()).code).toBe(4022);
});
