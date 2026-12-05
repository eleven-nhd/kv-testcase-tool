import { test, expect } from '@playwright/test';
import { seedApp, apiAs, userOf } from '../_qc/helpers';

const API = '/api/v2';
const MERGE = { 'Content-Type': 'application/merge-patch+json' };

async function errorCode(res: any) {
  const text = await res.text();
  return text.startsWith('{') ? JSON.parse(text).code : undefined;
}

test('001-api-31 Không xóa được project mặc định của owner', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const settings = await owner.patch(`${API}/user/settings/general`, { headers: MERGE, data: { default_project_id: data.dp1 } });
  expect(settings.status()).toBe(200);
  const check = await owner.get(`${API}/user/settings/general`);
  expect(check.status()).toBe(200);
  expect((await check.json()).default_project_id, 'tiền điều kiện: dp1 là project mặc định').toBe(data.dp1);

  const deleted = await owner.delete(url);
  // spec: PRJ-R24, AC9
  await expect(deleted).not.toBeOK();
  // spec: PRJ-R24, AC9
  expect(await errorCode(deleted)).toBe(3012);

  const project = await owner.get(url);
  // spec: PRJ-R24
  expect(project.status()).toBe(200);
  const task = await owner.get(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R24
  expect(task.status()).toBe(200);
});

test('001-api-32 Không xóa được project mặc định của người dùng khác', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const url = `${API}/projects/${data.dp1}`;

  const settings = await writer.patch(`${API}/user/settings/general`, { headers: MERGE, data: { default_project_id: data.dp1 } });
  expect(settings.status()).toBe(200);
  const check = await writer.get(`${API}/user/settings/general`);
  expect(check.status()).toBe(200);
  expect((await check.json()).default_project_id, 'tiền điều kiện: dp1 là project mặc định').toBe(data.dp1);

  const deleted = await owner.delete(url);
  // spec: PRJ-R24
  await expect(deleted).not.toBeOK();
  // spec: PRJ-R24
  expect(await errorCode(deleted)).toBe(3012);

  const project = await owner.get(url);
  // spec: PRJ-R24
  expect(project.status()).toBe(200);
  const task = await owner.get(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R24
  expect(task.status()).toBe(200);
});

test('001-api-33 Reader và writer không xóa được project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const writer = await apiAs('writer');
  const url = `${API}/projects/${data.dp1}`;

  const byReader = await reader.delete(url);
  // spec: PRJ-R22, PRJ-R13
  await expect(byReader).not.toBeOK();
  const byWriter = await writer.delete(url);
  // spec: PRJ-R22, PRJ-R13
  await expect(byWriter).not.toBeOK();

  const dp1 = await owner.get(url);
  // spec: PRJ-R22
  expect(dp1.status()).toBe(200);
  const dp2 = await owner.get(`${API}/projects/${data.dp2}`);
  // spec: PRJ-R22
  expect(dp2.status()).toBe(200);
  const dt1 = await owner.get(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R22
  expect(dt1.status()).toBe(200);
});

test('001-api-34 Người được cấp quyền admin xóa được project', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const url = `${API}/projects/${data.dp1}`;

  const upgrade = await owner.put(`${url}/users/${userOf('writer').username}`, { data: { permission: 2 } });
  expect(upgrade.status()).toBe(200);

  const deleted = await writer.delete(url);
  // spec: PRJ-R22, projects-delete
  expect(deleted.status()).toBe(204);

  const read = await owner.get(url);
  // spec: PRJ-R16, PRJ-R23
  expect(read.status()).toBe(404);
  // spec: PRJ-R16
  expect(await errorCode(read)).toBe(3001);
});

test('001-api-35 Xóa project xóa luôn project con, cháu, view và bucket', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const viewsUrl = `${API}/projects/${data.dp1}/views`;
  const bucketsUrl = `${viewsUrl}/${data.dp1KanbanView}/buckets`;

  const child = await owner.post(`${API}/projects`, { data: { title: 'KB chau', parent_project_id: data.dp2 } });
  expect(child.status()).toBe(201);
  const grandchild = (await child.json()).id;
  const viewsBefore = await owner.get(viewsUrl);
  expect(viewsBefore.status()).toBe(200);
  const bucketsBefore = await owner.get(bucketsUrl);
  expect(bucketsBefore.status()).toBe(200);

  const deleted = await owner.delete(`${API}/projects/${data.dp1}`);
  // spec: projects-delete
  expect(deleted.status()).toBe(204);

  const dp1 = await owner.get(`${API}/projects/${data.dp1}`);
  // spec: PRJ-R23, PRJ-R16
  expect(dp1.status()).toBe(404);
  // spec: PRJ-R16
  expect(await errorCode(dp1)).toBe(3001);
  const dp2 = await owner.get(`${API}/projects/${data.dp2}`);
  // spec: PRJ-R23, PRJ-R16
  expect(dp2.status()).toBe(404);
  // spec: PRJ-R16
  expect(await errorCode(dp2)).toBe(3001);
  const gc = await owner.get(`${API}/projects/${grandchild}`);
  // spec: PRJ-R23, PRJ-R16
  expect(gc.status()).toBe(404);
  // spec: PRJ-R16
  expect(await errorCode(gc)).toBe(3001);

  const views = await owner.get(viewsUrl);
  // spec: PRJ-R23
  await expect(views).not.toBeOK();
  const buckets = await owner.get(bucketsUrl);
  // spec: PRJ-R23
  await expect(buckets).not.toBeOK();
  const childViews = await owner.get(`${API}/projects/${data.dp2}/views`);
  // spec: PRJ-R23
  await expect(childViews).not.toBeOK();
});

test('001-api-36 Xóa project xóa luôn task, kể cả task của project con', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const childTask = await owner.post(`${API}/projects/${data.dp2}/tasks`, { data: { title: 'KB viec con' } });
  expect(childTask.status()).toBe(201);
  const childTaskId = (await childTask.json()).id;

  const deleted = await owner.delete(`${API}/projects/${data.dp1}`);
  // spec: projects-delete
  expect(deleted.status()).toBe(204);

  const dt1 = await owner.get(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R23, TSK-R29
  expect(dt1.status()).toBe(404);
  // spec: TSK-R29
  expect(await errorCode(dt1)).toBe(4002);
  const dt2 = await owner.get(`${API}/tasks/${data.dt2}`);
  // spec: PRJ-R23, TSK-R29
  expect(dt2.status()).toBe(404);
  // spec: TSK-R29
  expect(await errorCode(dt2)).toBe(4002);
  const dt3 = await owner.get(`${API}/tasks/${data.dt3}`);
  // spec: PRJ-R23, TSK-R29
  expect(dt3.status()).toBe(404);
  // spec: TSK-R29
  expect(await errorCode(dt3)).toBe(4002);
  const inChild = await owner.get(`${API}/tasks/${childTaskId}`);
  // spec: PRJ-R23, TSK-R29
  expect(inChild.status()).toBe(404);
  // spec: TSK-R29
  expect(await errorCode(inChild)).toBe(4002);
});
