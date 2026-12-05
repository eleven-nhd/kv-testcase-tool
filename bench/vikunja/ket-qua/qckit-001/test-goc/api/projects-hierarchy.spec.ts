import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const API = '/api/v2';
const MERGE = { 'Content-Type': 'application/merge-patch+json' };

async function errorCode(res: any) {
  const text = await res.text();
  return text.startsWith('{') ? JSON.parse(text).code : undefined;
}

test('001-api-12 Phân cấp ba tầng và project con chứa task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const project = await owner.post(`${API}/projects`, { data: { title: 'KB chau', parent_project_id: data.dp2 } });
  // spec: projects-create
  expect(project.status()).toBe(201);
  const grandchild = (await project.json()).id;

  const created = await owner.post(`${API}/projects/${grandchild}/tasks`, { data: { title: 'KB viec chau' } });
  // spec: tasks-create
  expect(created.status()).toBe(201);
  const taskId = (await created.json()).id;

  const tasks = await owner.get(`${API}/projects/${grandchild}/tasks`);
  expect(tasks.status()).toBe(200);
  // spec: PRJ-R01
  expect((await tasks.json()).items.map((t: any) => t.id)).toContain(taskId);

  const list = await owner.get(`${API}/projects`);
  expect(list.status()).toBe(200);
  const items = (await list.json()).items;
  // spec: PRJ-R01, projects-list
  expect(items.map((p: any) => p.id)).toEqual(expect.arrayContaining([data.dp1, data.dp2, grandchild]));
  // spec: PRJ-R01
  expect(items.find((p: any) => p.id === grandchild)?.parent_project_id).toBe(data.dp2);
});

test('001-api-13 Reader không tạo được project con', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const created = await reader.post(`${API}/projects`, { data: { title: 'KB reader con', parent_project_id: data.dp1 } });
  // spec: PRJ-R03
  await expect(created).not.toBeOK();

  const ownerList = await owner.get(`${API}/projects`);
  expect(ownerList.status()).toBe(200);
  // spec: PRJ-R03
  expect((await ownerList.json()).items.map((p: any) => p.title)).not.toContain('KB reader con');

  const readerList = await reader.get(`${API}/projects`);
  expect(readerList.status()).toBe(200);
  // spec: PRJ-R03
  expect(((await readerList.json()).items ?? []).map((p: any) => p.title)).not.toContain('KB reader con');
});

test('001-api-14 Writer tạo được project con', async () => {
  const data = await seedApp();
  const writer = await apiAs('writer');

  const created = await writer.post(`${API}/projects`, { data: { title: 'KB writer con', parent_project_id: data.dp1 } });
  // spec: PRJ-R03, projects-create
  expect(created.status()).toBe(201);

  const read = await writer.get(`${API}/projects/${(await created.json()).id}`);
  expect(read.status()).toBe(200);
  // spec: PRJ-R03
  expect((await read.json()).parent_project_id).toBe(data.dp1);
});

test('001-api-15 Project không thể là con của chính nó', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const patched = await owner.patch(url, { headers: MERGE, data: { parent_project_id: data.dp1 } });
  // spec: PRJ-R14
  await expect(patched).not.toBeOK();
  // spec: PRJ-R14
  expect(await errorCode(patched)).toBe(3010);

  const read = await owner.get(url);
  expect(read.status()).toBe(200);
  // spec: PRJ-R14, schema Project.parent_project_id
  expect((await read.json()).parent_project_id).toBe(0);
});

test('001-api-16 Không đặt được project con làm cha', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const patched = await owner.patch(url, { headers: MERGE, data: { parent_project_id: data.dp2 } });
  // spec: PRJ-R15
  await expect(patched).not.toBeOK();
  // spec: PRJ-R15
  expect(await errorCode(patched)).toBe(3011);

  const read = await owner.get(url);
  expect(read.status()).toBe(200);
  // spec: PRJ-R15
  expect((await read.json()).parent_project_id).toBe(0);
});

test('001-api-17 Không tạo được vòng gián tiếp qua project cháu', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const child = await owner.post(`${API}/projects`, { data: { title: 'KB chau', parent_project_id: data.dp2 } });
  expect(child.status()).toBe(201);
  const grandchild = (await child.json()).id;

  const patched = await owner.patch(url, { headers: MERGE, data: { parent_project_id: grandchild } });
  // spec: PRJ-R15
  await expect(patched).not.toBeOK();
  // spec: PRJ-R15
  expect(await errorCode(patched)).toBe(3011);

  const read = await owner.get(url);
  expect(read.status()).toBe(200);
  // spec: PRJ-R15
  expect((await read.json()).parent_project_id).toBe(0);
});

test('001-api-18 Đọc project không tồn tại', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const read = await owner.get(`${API}/projects/999999999`);
  // spec: PRJ-R16
  expect(read.status()).toBe(404);
  // spec: PRJ-R16
  expect(await errorCode(read)).toBe(3001);
});
