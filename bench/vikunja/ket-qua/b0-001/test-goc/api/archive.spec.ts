import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const MERGE = { 'Content-Type': 'application/merge-patch+json' };
const SEED_TITLES = ['QA viec co han', 'QA viec da xong', 'QA viec qua han'];

async function archive(api: any, projectId: number) {
  return api.patch(`/api/v2/projects/${projectId}`, { headers: MERGE, data: { is_archived: true } });
}

async function listedIds(api: any, query: string): Promise<number[]> {
  const body = await (await api.get(`/api/v2/projects?per_page=50${query}`)).json();
  return (body.items ?? []).map((p: any) => p.id);
}

test('001-api-37 [PRJ-R17, PRJ-R20] danh sách chỉ gồm project đã lưu trữ khi is_archived=true', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // assumption: tiền đề, trước khi lưu trữ DP1 có trong danh sách mặc định
  expect(await listedIds(owner, '')).toContain(data.dp1);

  const res = await archive(owner, data.dp1);
  // spec: openapi patch-projects-read (200)
  expect(res.status()).toBe(200);
  // spec: PRJ-R17, PRJ-R20
  expect(await listedIds(owner, '')).not.toContain(data.dp1);
  // spec: PRJ-R20
  expect(await listedIds(owner, '&is_archived=true')).toContain(data.dp1);
});

test('001-api-38 [PRJ-R17] project đã lưu trữ và task của nó vẫn đọc được', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect((await archive(owner, data.dp1)).status()).toBe(200);

  const project = await owner.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R17 (chỉ đọc), openapi projects-read (200)
  expect(project.status()).toBe(200);
  // spec: openapi schema Project (is_archived)
  expect((await project.json()).is_archived).toBe(true);
  const task = await owner.get(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R17, openapi tasks-read (200)
  expect(task.status()).toBe(200);
  // spec: PRJ-R17
  expect((await task.json()).title).toBe('QA viec co han');
});

test('001-api-39 [PRJ-R19] không tạo được task trong project đã lưu trữ (3008)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect((await archive(owner, data.dp1)).status()).toBe(200);

  const res = await owner.post(`/api/v2/projects/${data.dp1}/tasks`, { data: { title: 'KB sau luu tru' } });
  // spec: PRJ-R19
  expect(res.ok()).toBe(false);
  // spec: PRJ-R19
  expect((await res.json()).code).toBe(3008);
  const body = await (await owner.get(`/api/v2/projects/${data.dp1}/tasks?per_page=50`)).json();
  // spec: PRJ-R19 (bị từ chối: không có gì được tạo)
  expect(body.items.map((t: any) => t.title).sort()).toEqual(SEED_TITLES);
});

test('001-api-40 [PRJ-R19] không sửa được title task của project đã lưu trữ (3008)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect((await archive(owner, data.dp1)).status()).toBe(200);

  const res = await owner.patch(`/api/v2/tasks/${data.dt1}`, { headers: MERGE, data: { title: 'KB sua sau luu tru' } });
  // spec: PRJ-R19
  expect(res.ok()).toBe(false);
  // spec: PRJ-R19
  expect((await res.json()).code).toBe(3008);
  const task = await (await owner.get(`/api/v2/tasks/${data.dt1}`)).json();
  // spec: PRJ-R19 (bị từ chối: dữ liệu không đổi)
  expect(task.title).toBe('QA viec co han');
});

test('001-api-41 [PRJ-R19] không mở lại được task đã xong của project đã lưu trữ (3008)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect((await archive(owner, data.dp1)).status()).toBe(200);

  const res = await owner.patch(`/api/v2/tasks/${data.dt3}`, { headers: MERGE, data: { done: false } });
  // spec: PRJ-R19
  expect(res.ok()).toBe(false);
  // spec: PRJ-R19
  expect((await res.json()).code).toBe(3008);
  const task = await (await owner.get(`/api/v2/tasks/${data.dt3}`)).json();
  // spec: PRJ-R19 (bị từ chối: dữ liệu không đổi)
  expect(task.done).toBe(true);
});

test('001-api-42 [PRJ-R19] không xóa được task của project đã lưu trữ (3008)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect((await archive(owner, data.dp1)).status()).toBe(200);

  const res = await owner.delete(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R19
  expect(res.ok()).toBe(false);
  // spec: PRJ-R19
  expect((await res.json()).code).toBe(3008);
  const task = await owner.get(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R19 (bị từ chối: task còn nguyên)
  expect(task.status()).toBe(200);
});

test('001-api-43 [PRJ-R19] không gắn được label vào task của project đã lưu trữ (3008)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect((await archive(owner, data.dp1)).status()).toBe(200);

  const res = await owner.post(`/api/v2/tasks/${data.dt2}/labels`, { data: { label_id: data.dl1 } });
  // spec: PRJ-R19
  expect(res.ok()).toBe(false);
  // spec: PRJ-R19
  expect((await res.json()).code).toBe(3008);
  const labels = await owner.get(`/api/v2/tasks/${data.dt2}/labels`);
  // spec: openapi task-labels-list (200)
  expect(labels.status()).toBe(200);
  // spec: PRJ-R19 (bị từ chối: dữ liệu không đổi)
  expect(((await labels.json()).items ?? []).map((l: any) => l.id)).not.toContain(data.dl1);
});

test('001-api-44 [PRJ-R17, PRJ-R19] không sửa được project đã lưu trữ (3008)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect((await archive(owner, data.dp1)).status()).toBe(200);

  const res = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { title: 'KB sua project luu tru' } });
  // spec: PRJ-R19, PRJ-R17
  expect(res.ok()).toBe(false);
  // spec: PRJ-R19
  expect((await res.json()).code).toBe(3008);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R19 (bị từ chối: dữ liệu không đổi)
  expect(project.title).toBe('QA Du an');
});

test('001-api-45 [PRJ-R18] bỏ lưu trữ thì project trở lại danh sách và ghi được', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  // assumption: tiền đề, lưu trữ DP1 thành công
  expect((await archive(owner, data.dp1)).status()).toBe(200);

  const res = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { is_archived: false } });
  // spec: PRJ-R18, openapi patch-projects-read (200)
  expect(res.status()).toBe(200);
  // spec: PRJ-R18, PRJ-R20
  expect(await listedIds(owner, '')).toContain(data.dp1);
  const created = await owner.post(`/api/v2/projects/${data.dp1}/tasks`, { data: { title: 'KB sau bo luu tru' } });
  // spec: PRJ-R18, openapi tasks-create (201)
  expect(created.status()).toBe(201);
  const patched = await owner.patch(`/api/v2/tasks/${data.dt1}`, { headers: MERGE, data: { title: 'KB sua sau bo luu tru' } });
  // spec: PRJ-R18, openapi patch-tasks-read (200)
  expect(patched.status()).toBe(200);
  const task = await (await owner.get(`/api/v2/tasks/${data.dt1}`)).json();
  // spec: PRJ-R18
  expect(task.title).toBe('KB sua sau bo luu tru');
});

test('001-api-46 [PRJ-R25] reader không lưu trữ được project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const res = await archive(reader, data.dp1);
  // spec: PRJ-R25
  expect(res.ok()).toBe(false);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R25 (bị từ chối: dữ liệu không đổi)
  expect(project.is_archived).toBe(false);
});

test('001-api-47 [PRJ-R21] không lưu trữ được project mặc định của owner (3013)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const setting = await owner.patch('/api/v2/user/settings/general', { headers: MERGE, data: { default_project_id: data.dp1 } });
  // spec: openapi patch-user-settings-read (200)
  expect(setting.status()).toBe(200);

  const res = await archive(owner, data.dp1);
  // spec: PRJ-R21
  expect(res.ok()).toBe(false);
  // spec: PRJ-R21
  expect((await res.json()).code).toBe(3013);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R21
  expect(project.is_archived).toBe(false);
});

test('001-api-48 [PRJ-R21] không lưu trữ được project mặc định của người dùng khác (3013)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const setting = await writer.patch('/api/v2/user/settings/general', { headers: MERGE, data: { default_project_id: data.dp1 } });
  // spec: openapi patch-user-settings-read (200)
  expect(setting.status()).toBe(200);

  const res = await archive(owner, data.dp1);
  // spec: PRJ-R21
  expect(res.ok()).toBe(false);
  // spec: PRJ-R21
  expect((await res.json()).code).toBe(3013);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R21
  expect(project.is_archived).toBe(false);
});
