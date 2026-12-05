import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const MERGE = { 'Content-Type': 'application/merge-patch+json' };

test('001-api-17 [PRJ-R01] xếp phân cấp ba cấp và tạo task trong project cháu', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post('/api/v2/projects', { data: { title: 'KB chau', parent_project_id: data.dp2 } });
  // spec: openapi projects-create (201)
  expect(res.status()).toBe(201);
  const grandchild = await res.json();
  // spec: PRJ-R01
  expect(grandchild.parent_project_id).toBe(data.dp2);

  const taskRes = await owner.post(`/api/v2/projects/${grandchild.id}/tasks`, { data: { title: 'KB viec chau' } });
  // spec: PRJ-R01, openapi tasks-create (201)
  expect(taskRes.status()).toBe(201);
  const task = await (await owner.get(`/api/v2/tasks/${(await taskRes.json()).id}`)).json();
  // spec: PRJ-R01
  expect(task.project_id).toBe(grandchild.id);

  const listRes = await owner.get('/api/v2/projects?per_page=50');
  // spec: openapi projects-list (200)
  expect(listRes.status()).toBe(200);
  const items = (await listRes.json()).items;
  // spec: PRJ-R01, openapi projects-list
  expect(items.find((p: any) => p.id === data.dp1)?.parent_project_id).toBe(0);
  // spec: PRJ-R01, openapi projects-list
  expect(items.find((p: any) => p.id === data.dp2)?.parent_project_id).toBe(data.dp1);
  // spec: PRJ-R01, openapi projects-list
  expect(items.find((p: any) => p.id === grandchild.id)?.parent_project_id).toBe(data.dp2);
});

test('001-api-18 [PRJ-R03] reader không tạo được project con', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const res = await reader.post('/api/v2/projects', { data: { title: 'KB con cua reader', parent_project_id: data.dp1 } });
  // spec: PRJ-R03
  expect(res.ok()).toBe(false);
  const items = (await (await owner.get('/api/v2/projects?per_page=50')).json()).items;
  // spec: PRJ-R03 (bị từ chối: không có gì được tạo)
  expect(items.map((p: any) => p.title)).not.toContain('KB con cua reader');
  const readerItems = (await (await reader.get('/api/v2/projects?per_page=50')).json()).items;
  // spec: PRJ-R03 (bị từ chối: không có gì được tạo)
  expect(readerItems.map((p: any) => p.title)).not.toContain('KB con cua reader');
});

test('001-api-19 [PRJ-R03] writer tạo được project con', async () => {
  const data = await seedApp();
  const writer = await apiAs('writer');

  const res = await writer.post('/api/v2/projects', { data: { title: 'KB con cua writer', parent_project_id: data.dp1 } });
  // spec: PRJ-R03, openapi projects-create (201)
  expect(res.status()).toBe(201);
  const child = await (await writer.get(`/api/v2/projects/${(await res.json()).id}`)).json();
  // spec: PRJ-R03
  expect(child.parent_project_id).toBe(data.dp1);
  // spec: PRJ-R02
  expect(child.owner.username).toBe('qa_writer');
});

test('001-api-20 [PRJ-R14] project không thể là con của chính nó (3010)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { parent_project_id: data.dp1 } });
  // spec: PRJ-R14
  expect(res.ok()).toBe(false);
  // spec: PRJ-R14
  expect((await res.json()).code).toBe(3010);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R14 (bị từ chối: dữ liệu không đổi)
  expect(project.parent_project_id).toBe(0);
});

test('001-api-21 [PRJ-R15] không đặt project con trực tiếp làm cha (3011)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { parent_project_id: data.dp2 } });
  // spec: PRJ-R15
  expect(res.ok()).toBe(false);
  // spec: PRJ-R15
  expect((await res.json()).code).toBe(3011);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R15 (bị từ chối: dữ liệu không đổi)
  expect(project.parent_project_id).toBe(0);
});

test('001-api-22 [PRJ-R15] không tạo vòng qua project cháu (3011)', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const created = await owner.post('/api/v2/projects', { data: { title: 'KB chau', parent_project_id: data.dp2 } });
  // assumption: tiền đề, tạo được project cháu
  expect(created.status()).toBe(201);
  const grandchild = await created.json();

  const res = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { parent_project_id: grandchild.id } });
  // spec: PRJ-R15
  expect(res.ok()).toBe(false);
  // spec: PRJ-R15
  expect((await res.json()).code).toBe(3011);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R15 (bị từ chối: dữ liệu không đổi)
  expect(project.parent_project_id).toBe(0);
});

test('001-api-23 [PRJ-R16] đọc project không tồn tại trả 404, mã 3001', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.get('/api/v2/projects/999999999');
  // spec: PRJ-R16
  expect(res.status()).toBe(404);
  // spec: PRJ-R16
  expect((await res.json()).code).toBe(3001);
});
