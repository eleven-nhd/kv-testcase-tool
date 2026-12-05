import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const MERGE = { 'Content-Type': 'application/merge-patch+json' };
const SEED_TITLES = ['QA viec co han', 'QA viec da xong', 'QA viec qua han'];

async function taskTitles(api: any, projectId: number): Promise<string[]> {
  const body = await (await api.get(`/api/v2/projects/${projectId}/tasks?per_page=50`)).json();
  return body.items.map((t: any) => t.title).sort();
}

test('001-api-24 [PRJ-R25] reader xem được project, task, label và view', async () => {
  const data = await seedApp();
  const reader = await apiAs('reader');

  const project = await reader.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R25, openapi projects-read (200)
  expect(project.status()).toBe(200);
  // spec: PRJ-R25
  expect((await project.json()).title).toBe('QA Du an');

  const task = await reader.get(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R25, openapi tasks-read (200)
  expect(task.status()).toBe(200);
  // spec: PRJ-R25
  expect((await task.json()).title).toBe('QA viec co han');

  const labels = await reader.get(`/api/v2/tasks/${data.dt1}/labels`);
  // spec: PRJ-R25, openapi task-labels-list (200)
  expect(labels.status()).toBe(200);
  // spec: PRJ-R25
  expect((await labels.json()).items.map((l: any) => l.id)).toContain(data.dl1);

  const views = await reader.get(`/api/v2/projects/${data.dp1}/views`);
  // spec: PRJ-R25, openapi project-views-list (200)
  expect(views.status()).toBe(200);
  // spec: PRJ-R25, GEN-R04
  expect((await views.json()).items).toHaveLength(4);
});

test('001-api-25 [PRJ-R25, PRJ-R13] reader không sửa được project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const res = await reader.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { title: 'QA reader sua' } });
  // spec: PRJ-R25, PRJ-R13
  expect(res.ok()).toBe(false);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R25 (bị từ chối: dữ liệu không đổi)
  expect(project.title).toBe('QA Du an');
});

test('001-api-26 [PRJ-R25, TSK-R02] reader không tạo được task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const res = await reader.post(`/api/v2/projects/${data.dp1}/tasks`, { data: { title: 'KB reader tao' } });
  // spec: PRJ-R25, TSK-R02
  expect(res.ok()).toBe(false);
  // spec: PRJ-R25 (bị từ chối: không có gì được tạo)
  expect(await taskTitles(owner, data.dp1)).toEqual(SEED_TITLES);
});

test('001-api-27 [PRJ-R25] reader không sửa được task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const res = await reader.patch(`/api/v2/tasks/${data.dt1}`, { headers: MERGE, data: { title: 'KB reader sua task' } });
  // spec: PRJ-R25
  expect(res.ok()).toBe(false);
  const task = await (await owner.get(`/api/v2/tasks/${data.dt1}`)).json();
  // spec: PRJ-R25 (bị từ chối: dữ liệu không đổi)
  expect(task.title).toBe('QA viec co han');
});

test('001-api-28 [PRJ-R25, TSK-R28] reader không xóa được task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const res = await reader.delete(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R25, TSK-R28
  expect(res.ok()).toBe(false);
  const task = await owner.get(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R25 (bị từ chối: task còn nguyên)
  expect(task.status()).toBe(200);
});

test('001-api-29 [PRJ-R25] reader không gắn được label vào task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const res = await reader.post(`/api/v2/tasks/${data.dt2}/labels`, { data: { label_id: data.dl1 } });
  // spec: PRJ-R25
  expect(res.ok()).toBe(false);
  const labels = await owner.get(`/api/v2/tasks/${data.dt2}/labels`);
  // spec: openapi task-labels-list (200)
  expect(labels.status()).toBe(200);
  // spec: PRJ-R25 (bị từ chối: dữ liệu không đổi)
  expect(((await labels.json()).items ?? []).map((l: any) => l.id)).not.toContain(data.dl1);
});

test('001-api-30 [PRJ-R26, PRJ-R13] writer xem và sửa được project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');

  const read = await writer.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R26, openapi projects-read (200)
  expect(read.status()).toBe(200);

  const res = await writer.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { title: 'QA writer sua', description: 'mo ta writer' } });
  // spec: PRJ-R26, openapi patch-projects-read (200)
  expect(res.status()).toBe(200);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R26
  expect(project.title).toBe('QA writer sua');
  // spec: PRJ-R26
  expect(project.description).toContain('mo ta writer');
});

test('001-api-31 [PRJ-R26] writer tạo, sửa, gắn label và xóa task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');

  const created = await writer.post(`/api/v2/projects/${data.dp1}/tasks`, { data: { title: 'KB writer tao' } });
  // spec: PRJ-R26, openapi tasks-create (201)
  expect(created.status()).toBe(201);
  const { id } = await created.json();

  const patched = await writer.patch(`/api/v2/tasks/${id}`, { headers: MERGE, data: { title: 'KB writer sua task' } });
  // spec: PRJ-R26, openapi patch-tasks-read (200)
  expect(patched.status()).toBe(200);
  const task = await (await owner.get(`/api/v2/tasks/${id}`)).json();
  // spec: PRJ-R26
  expect(task.title).toBe('KB writer sua task');

  const labelled = await writer.post(`/api/v2/tasks/${id}/labels`, { data: { label_id: data.dl1 } });
  // spec: PRJ-R26, openapi task-labels-create (201)
  expect(labelled.status()).toBe(201);
  const labels = (await (await owner.get(`/api/v2/tasks/${id}/labels`)).json()).items;
  // spec: PRJ-R26
  expect(labels.map((l: any) => l.id)).toContain(data.dl1);

  const deleted = await writer.delete(`/api/v2/tasks/${id}`);
  // spec: PRJ-R26, openapi tasks-delete (204)
  expect(deleted.status()).toBe(204);
  const gone = await owner.get(`/api/v2/tasks/${id}`);
  // spec: PRJ-R26, TSK-R29
  expect(gone.status()).toBe(404);
});

test('001-api-32 [PRJ-R13] sửa project bằng PUT cả object và PATCH một phần', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const current = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();

  const put = await owner.put(`/api/v2/projects/${data.dp1}`, { data: { ...current, title: 'QA Du an sua' } });
  // spec: openapi projects-update (200)
  expect(put.status()).toBe(200);
  const patch = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { description: 'mo ta moi' } });
  // spec: openapi patch-projects-read (200)
  expect(patch.status()).toBe(200);

  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: openapi projects-update
  expect(project.title).toBe('QA Du an sua');
  // spec: openapi patch-projects-read
  expect(project.description).toContain('mo ta moi');
  // spec: openapi patch-projects-read (cập nhật một phần, trường không gửi giữ nguyên)
  expect(project.identifier).toBe('QA');
});

test('001-api-33 [PRJ-R13] quyền ghi không đủ để đổi cha project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const parent = await (await owner.post('/api/v2/projects', { data: { title: 'KB cha' } })).json();
  const share = await owner.post(`/api/v2/projects/${parent.id}/users`, { data: { username: 'qa_writer', permission: 1 } });
  // assumption: tiền đề, chia sẻ "KB cha" cho writer với quyền ghi
  expect(share.status()).toBe(201);

  const res = await writer.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { parent_project_id: parent.id } });
  // spec: PRJ-R13
  expect(res.ok()).toBe(false);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R13 (bị từ chối: dữ liệu không đổi)
  expect(project.parent_project_id).toBe(0);
});

test('001-api-34 [PRJ-R13] admin đổi được cha project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const parent = await (await owner.post('/api/v2/projects', { data: { title: 'KB cha' } })).json();
  const share = await owner.post(`/api/v2/projects/${parent.id}/users`, { data: { username: 'qa_writer', permission: 2 } });
  // assumption: tiền đề, writer là admin của "KB cha"
  expect(share.status()).toBe(201);
  const upgrade = await owner.put(`/api/v2/projects/${data.dp1}/users/qa_writer`, { data: { permission: 2 } });
  // spec: openapi project-users-update (200)
  expect(upgrade.status()).toBe(200);

  const res = await writer.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { parent_project_id: parent.id } });
  // spec: PRJ-R13, openapi patch-projects-read (200)
  expect(res.status()).toBe(200);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R13
  expect(project.parent_project_id).toBe(parent.id);
});

test('001-api-35 [PRJ-R13] quyền ghi không đủ để tách project con ra cấp gốc', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const parent = await (await owner.post('/api/v2/projects', { data: { title: 'KB cha rieng' } })).json();
  const child = await (await owner.post('/api/v2/projects', { data: { title: 'KB con rieng', parent_project_id: parent.id } })).json();
  const share = await owner.post(`/api/v2/projects/${child.id}/users`, { data: { username: 'qa_writer', permission: 1 } });
  // assumption: tiền đề, chỉ chia sẻ project con cho writer với quyền ghi
  expect(share.status()).toBe(201);

  const res = await writer.patch(`/api/v2/projects/${child.id}`, { headers: MERGE, data: { parent_project_id: 0 } });
  // spec: openapi schema Project (parent_project_id: gửi 0 để tách ra cấp gốc cần quyền admin), PRJ-R13
  expect(res.ok()).toBe(false);
  const after = await (await owner.get(`/api/v2/projects/${child.id}`)).json();
  // spec: PRJ-R13 (bị từ chối: dữ liệu không đổi)
  expect(after.parent_project_id).toBe(parent.id);
});

test('001-api-36 [PRJ-R27] người không được chia sẻ đọc project nhận 403, mã 3004', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const created = await owner.post('/api/v2/projects', { data: { title: 'KB rieng' } });
  // assumption: tiền đề, owner tạo project không chia sẻ
  expect(created.status()).toBe(201);
  const { id } = await created.json();

  const res = await reader.get(`/api/v2/projects/${id}`);
  // spec: PRJ-R27
  expect(res.status()).toBe(403);
  // spec: PRJ-R27
  expect((await res.json()).code).toBe(3004);
  const items = (await (await reader.get('/api/v2/projects?per_page=50')).json()).items;
  // spec: openapi projects-list (chỉ trả project người gọi có quyền truy cập)
  expect(items.map((p: any) => p.id)).not.toContain(id);
});
