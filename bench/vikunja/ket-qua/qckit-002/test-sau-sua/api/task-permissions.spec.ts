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

async function share(api: Api, project: number, username: string, permission: number) {
  const res = await api.post(`/api/v2/projects/${project}/users`, { data: { username, permission } });
  if (res.status() !== 201) throw new Error(`QC_SETUP: share project -> ${res.status()} ${await res.text()}`);
}

test('002-api-03 Quyền tạo task: reader, writer, project không được chia sẻ', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const reader = await apiAs('reader');
  const dp1 = Number(data.dp1);
  const secret = await createProject(owner, 'KB rieng');
  const beforeDp1 = (await listTasks(owner, dp1)).total;
  const beforeSecret = (await listTasks(owner, secret)).total;

  const byReader = await reader.post(`/api/v2/projects/${dp1}/tasks`, { data: { title: 'KB reader tao' } });
  // spec: TSK-R02; PRJ-R25
  expect(byReader.ok()).toBe(false);
  const afterReader = await listTasks(owner, dp1);
  // spec: TSK-R02; PRJ-R25
  expect(afterReader.total).toBe(beforeDp1);
  // spec: TSK-R02; PRJ-R25
  expect(afterReader.items.map((t) => t.title)).not.toContain('KB reader tao');

  const byWriter = await writer.post(`/api/v2/projects/${dp1}/tasks`, { data: { title: 'KB writer tao' } });
  // spec: TSK-R02; PRJ-R26; tasks-create 201
  expect(byWriter.status()).toBe(201);
  const created = await getTask(owner, (await byWriter.json()).id);
  // spec: TSK-R02; tasks-create
  expect(created.created_by.username).toBe('qa_writer');

  const intoSecret = await writer.post(`/api/v2/projects/${secret}/tasks`, { data: { title: 'KB writer tao rieng' } });
  // spec: TSK-R02
  expect(intoSecret.ok()).toBe(false);
  const afterSecret = await listTasks(owner, secret);
  // spec: TSK-R02
  expect(afterSecret.total).toBe(beforeSecret);
  // spec: TSK-R02
  expect(afterSecret.items.map((t) => t.title)).not.toContain('KB writer tao rieng');
});

test('002-api-04 Reader đọc được nhưng không sửa, đánh dấu xong, chuyển được task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const own = await createProject(reader, 'KB cua reader');
  const before = await getTask(owner, dt1);

  const read = await reader.get(`/api/v2/tasks/${dt1}`);
  // spec: PRJ-R25; tasks-read 200
  expect(read.status()).toBe(200);
  const seenByReader = await read.json();

  const patchTitle = await reader.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { title: 'reader doi' } });
  // spec: PRJ-R25
  expect(patchTitle.ok()).toBe(false);
  // spec: PRJ-R25
  expect((await getTask(owner, dt1)).title).toBe(before.title);

  const put = await reader.put(`/api/v2/tasks/${dt1}`, { data: { ...seenByReader, title: 'reader doi' } });
  // spec: PRJ-R25; tasks-update
  expect(put.ok()).toBe(false);
  const afterPut = await getTask(owner, dt1);
  // spec: PRJ-R25; tasks-update
  expect(afterPut.title).toBe(before.title);
  // spec: PRJ-R25; tasks-update
  expect(afterPut.description).toBe(before.description);
  // spec: PRJ-R25; tasks-update
  expect(afterPut.due_date).toBe(before.due_date);
  // spec: PRJ-R25; tasks-update
  expect(afterPut.priority).toBe(before.priority);
  // spec: PRJ-R25; tasks-update
  expect(afterPut.done).toBe(before.done);
  // spec: PRJ-R25; tasks-update
  expect(afterPut.project_id).toBe(dp1);

  const done = await reader.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { done: true } });
  // spec: PRJ-R25
  expect(done.ok()).toBe(false);
  // spec: PRJ-R25
  expect((await getTask(owner, dt1)).done).toBe(false);

  const move = await reader.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { project_id: own } });
  // spec: PRJ-R25; tasks-update
  expect(move.ok()).toBe(false);
  // spec: PRJ-R25; tasks-update
  expect((await getTask(owner, dt1)).project_id).toBe(dp1);
});

test('002-api-05 Writer tạo, sửa, xóa task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const dp1 = Number(data.dp1);

  const create = await writer.post(`/api/v2/projects/${dp1}/tasks`, { data: { title: 'KB writer crud' } });
  // spec: PRJ-R26; tasks-create 201
  expect(create.status()).toBe(201);
  const id = (await create.json()).id;

  const patch = await writer.patch(`/api/v2/tasks/${id}`, { headers: MERGE, data: { title: 'KB writer crud sua' } });
  // spec: PRJ-R26; patch-tasks-read 200
  expect(patch.status()).toBe(200);
  // spec: PRJ-R26; patch-tasks-read
  expect((await getTask(writer, id)).title).toBe('KB writer crud sua');

  const remove = await writer.delete(`/api/v2/tasks/${id}`);
  // spec: PRJ-R26; TSK-R28; tasks-delete 204
  expect(remove.status()).toBe(204);
  const gone = await owner.get(`/api/v2/tasks/${id}`);
  // spec: PRJ-R26; TSK-R28; tasks-delete
  expect(gone.ok()).toBe(false);
});

test('002-api-08 Chuyển task cần quyền ghi ở project đích', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const hidden = await createProject(owner, 'KB khong chia se');
  const readOnly = await createProject(owner, 'KB chi doc');
  const writable = await createProject(owner, 'KB ghi');
  await share(owner, readOnly, 'qa_writer', 0);
  await share(owner, writable, 'qa_writer', 1);

  const patchHidden = await writer.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { project_id: hidden } });
  // spec: TSK-R06
  expect(patchHidden.ok()).toBe(false);
  // spec: TSK-R06
  expect((await getTask(owner, dt1)).project_id).toBe(dp1);

  const current = await getTask(writer, dt1);
  const putHidden = await writer.put(`/api/v2/tasks/${dt1}`, { data: { ...current, project_id: hidden } });
  // spec: TSK-R06; tasks-update
  expect(putHidden.ok()).toBe(false);
  // spec: TSK-R06; tasks-update
  expect((await getTask(owner, dt1)).project_id).toBe(dp1);

  const patchReadOnly = await writer.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { project_id: readOnly } });
  // spec: TSK-R06; PRJ-R25
  expect(patchReadOnly.ok()).toBe(false);
  // spec: TSK-R06; PRJ-R25
  expect((await getTask(owner, dt1)).project_id).toBe(dp1);

  const patchWritable = await writer.patch(`/api/v2/tasks/${dt1}`, { headers: MERGE, data: { project_id: writable } });
  // spec: TSK-R06; PRJ-R26
  expect(patchWritable.status()).toBe(200);
  // spec: TSK-R06; PRJ-R26
  expect((await getTask(owner, dt1)).project_id).toBe(writable);
});

test('002-api-30 Quyền nhân bản: reader bị từ chối, writer được', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const reader = await apiAs('reader');
  const dp1 = Number(data.dp1);
  const dt1 = Number(data.dt1);
  const before = (await listTasks(owner, dp1)).total;

  const byReader = await reader.post(`/api/v2/tasks/${dt1}/duplicate`);
  // spec: tasks-duplicate; PRJ-R25
  expect(byReader.ok()).toBe(false);
  // spec: tasks-duplicate; PRJ-R25
  expect((await listTasks(owner, dp1)).total).toBe(before);

  const byWriter = await writer.post(`/api/v2/tasks/${dt1}/duplicate`);
  // spec: tasks-duplicate 201; PRJ-R26
  expect(byWriter.status()).toBe(201);
});

test('002-api-31 Reader không xóa được, writer xóa được, sau đó 404/4002', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const reader = await apiAs('reader');
  const dp1 = Number(data.dp1);
  const dt2 = Number(data.dt2);

  const byReader = await reader.delete(`/api/v2/tasks/${dt2}`);
  // spec: TSK-R28; PRJ-R25
  expect(byReader.ok()).toBe(false);
  const still = await owner.get(`/api/v2/tasks/${dt2}`);
  // spec: TSK-R28; PRJ-R25
  expect(still.status()).toBe(200);

  const byWriter = await writer.delete(`/api/v2/tasks/${dt2}`);
  // spec: TSK-R28; PRJ-R26; tasks-delete 204
  expect(byWriter.status()).toBe(204);

  const gone = await owner.get(`/api/v2/tasks/${dt2}`);
  // spec: TSK-R29
  expect(gone.status()).toBe(404);
  // spec: TSK-R29
  expect((await gone.json()).code).toBe(4002);

  const again = await writer.delete(`/api/v2/tasks/${dt2}`);
  // spec: TSK-R29
  expect(again.status()).toBe(404);
  // spec: TSK-R29
  expect((await again.json()).code).toBe(4002);

  const ids = (await listTasks(owner, dp1)).items.map((t) => t.id);
  // spec: TSK-R28; tasks-delete
  expect(ids).not.toContain(dt2);
});

test('002-api-32 Id task không tồn tại: 404/4002', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const read = await owner.get('/api/v2/tasks/999999999');
  // spec: TSK-R29
  expect(read.status()).toBe(404);
  // spec: TSK-R29
  expect((await read.json()).code).toBe(4002);

  const patch = await owner.patch('/api/v2/tasks/999999999', { headers: MERGE, data: { title: 'KB khong co' } });
  // spec: TSK-R29
  expect(patch.status()).toBe(404);
  // spec: TSK-R29
  expect((await patch.json()).code).toBe(4002);

  const remove = await owner.delete('/api/v2/tasks/999999999');
  // spec: TSK-R29
  expect(remove.status()).toBe(404);
  // spec: TSK-R29
  expect((await remove.json()).code).toBe(4002);
});

test('002-api-33 Không xóa được task ở project không được chia sẻ', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const secret = await createProject(owner, 'KB rieng');
  const task = await createTask(owner, secret, { title: 'KB task rieng' });

  const remove = await writer.delete(`/api/v2/tasks/${task.id}`);
  // spec: TSK-R28
  expect(remove.ok()).toBe(false);
  const still = await owner.get(`/api/v2/tasks/${task.id}`);
  // spec: TSK-R28
  expect(still.status()).toBe(200);
});
