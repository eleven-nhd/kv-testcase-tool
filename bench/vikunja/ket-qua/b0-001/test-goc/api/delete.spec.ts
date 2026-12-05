import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const MERGE = { 'Content-Type': 'application/merge-patch+json' };

test('001-api-49 [PRJ-R23] xóa project xóa luôn project con', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.delete(`/api/v2/projects/${data.dp1}`);
  // spec: openapi projects-delete (204)
  expect(res.status()).toBe(204);
  const parent = await owner.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R23, PRJ-R16
  expect(parent.status()).toBe(404);
  // spec: PRJ-R16
  expect((await parent.json()).code).toBe(3001);
  const child = await owner.get(`/api/v2/projects/${data.dp2}`);
  // spec: PRJ-R23, PRJ-R16
  expect(child.status()).toBe(404);
  // spec: PRJ-R16
  expect((await child.json()).code).toBe(3001);
});

test('001-api-50 [PRJ-R23] xóa project xóa luôn task của nó và của project con', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const created = await owner.post(`/api/v2/projects/${data.dp2}/tasks`, { data: { title: 'KB viec con' } });
  // assumption: tiền đề, tạo được task trong DP2
  expect(created.status()).toBe(201);
  const childTask = await created.json();

  const res = await owner.delete(`/api/v2/projects/${data.dp1}`);
  // spec: openapi projects-delete (204)
  expect(res.status()).toBe(204);
  const t1 = await owner.get(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R23, TSK-R29
  expect(t1.status()).toBe(404);
  // spec: TSK-R29
  expect((await t1.json()).code).toBe(4002);
  const t2 = await owner.get(`/api/v2/tasks/${data.dt2}`);
  // spec: PRJ-R23, TSK-R29
  expect(t2.status()).toBe(404);
  const t3 = await owner.get(`/api/v2/tasks/${data.dt3}`);
  // spec: PRJ-R23, TSK-R29
  expect(t3.status()).toBe(404);
  const sub = await owner.get(`/api/v2/tasks/${childTask.id}`);
  // spec: PRJ-R23, TSK-R29
  expect(sub.status()).toBe(404);
  // spec: TSK-R29
  expect((await sub.json()).code).toBe(4002);
});

test('001-api-51 [PRJ-R23] xóa project xóa luôn view và bucket', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const bucketsPath = `/api/v2/projects/${data.dp1}/views/${data.dp1KanbanView}/buckets`;
  // assumption: tiền đề, trước khi xóa đọc được bucket của view Kanban
  expect((await owner.get(bucketsPath)).status()).toBe(200);

  const res = await owner.delete(`/api/v2/projects/${data.dp1}`);
  // spec: openapi projects-delete (204)
  expect(res.status()).toBe(204);
  const views = await owner.get(`/api/v2/projects/${data.dp1}/views`);
  // spec: PRJ-R23
  expect(views.ok()).toBe(false);
  const buckets = await owner.get(bucketsPath);
  // spec: PRJ-R23
  expect(buckets.ok()).toBe(false);
});

test('001-api-52 [PRJ-R22] reader không xóa được project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const res = await reader.delete(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R22, PRJ-R25
  expect(res.ok()).toBe(false);
  const project = await owner.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R22 (bị từ chối: project còn nguyên)
  expect(project.status()).toBe(200);
});

test('001-api-53 [PRJ-R22, PRJ-R13] writer không xóa được project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');

  const res = await writer.delete(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R22, PRJ-R13
  expect(res.ok()).toBe(false);
  const project = await owner.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R22 (bị từ chối: project còn nguyên)
  expect(project.status()).toBe(200);
  const task = await owner.get(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R22 (bị từ chối: task còn nguyên)
  expect(task.status()).toBe(200);
});

test('001-api-54 [PRJ-R22] người được nâng lên admin xóa được project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const upgrade = await owner.put(`/api/v2/projects/${data.dp1}/users/qa_writer`, { data: { permission: 2 } });
  // spec: openapi project-users-update (200)
  expect(upgrade.status()).toBe(200);

  const res = await writer.delete(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R22, openapi projects-delete (204)
  expect(res.status()).toBe(204);
  const project = await owner.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R16
  expect(project.status()).toBe(404);
});

test('001-api-55 [PRJ-R24] không xóa được project mặc định của owner (3012)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const setting = await owner.patch('/api/v2/user/settings/general', { headers: MERGE, data: { default_project_id: data.dp1 } });
  // spec: openapi patch-user-settings-read (200)
  expect(setting.status()).toBe(200);

  const res = await owner.delete(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R24
  expect(res.ok()).toBe(false);
  // spec: PRJ-R24
  expect((await res.json()).code).toBe(3012);
  const project = await owner.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R24
  expect(project.status()).toBe(200);
  const task = await owner.get(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R24
  expect(task.status()).toBe(200);
});

test('001-api-56 [PRJ-R24] không xóa được project mặc định của người dùng khác (3012)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const setting = await writer.patch('/api/v2/user/settings/general', { headers: MERGE, data: { default_project_id: data.dp1 } });
  // spec: openapi patch-user-settings-read (200)
  expect(setting.status()).toBe(200);

  const res = await owner.delete(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R24
  expect(res.ok()).toBe(false);
  // spec: PRJ-R24
  expect((await res.json()).code).toBe(3012);
  const project = await owner.get(`/api/v2/projects/${data.dp1}`);
  // spec: PRJ-R24
  expect(project.status()).toBe(200);
  const task = await owner.get(`/api/v2/tasks/${data.dt1}`);
  // spec: PRJ-R24
  expect(task.status()).toBe(200);
});
