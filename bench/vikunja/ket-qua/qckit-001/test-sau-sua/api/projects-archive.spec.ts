import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const API = '/api/v2';
const MERGE = { 'Content-Type': 'application/merge-patch+json' };

async function errorCode(res: any) {
  const text = await res.text();
  return text.startsWith('{') ? JSON.parse(text).code : undefined;
}

test('001-api-25 Lưu trữ ẩn project khỏi danh sách mặc định nhưng vẫn đọc được', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const archived = await owner.patch(url, { headers: MERGE, data: { is_archived: true } });
  // spec: patch-projects-read
  expect(archived.status()).toBe(200);

  const list = await owner.get(`${API}/projects`);
  expect(list.status()).toBe(200);
  // spec: PRJ-R20, PRJ-R17
  expect(((await list.json()).items ?? []).map((p: any) => p.id)).not.toContain(data.dp1);

  const withArchived = await owner.get(`${API}/projects?is_archived=true`);
  expect(withArchived.status()).toBe(200);
  // spec: PRJ-R20
  expect((await withArchived.json()).items.map((p: any) => p.id)).toContain(data.dp1);

  const project = await owner.get(url);
  // spec: PRJ-R17
  expect(project.status()).toBe(200);
  const task = await owner.get(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R17
  expect(task.status()).toBe(200);
});

test('001-api-26 Không ghi được lên task của project đã lưu trữ', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const projectUrl = `${API}/projects/${data.dp1}`;

  const archived = await owner.patch(projectUrl, { headers: MERGE, data: { is_archived: true } });
  expect(archived.status()).toBe(200);

  const tasksBefore = await owner.get(`${projectUrl}/tasks`);
  expect(tasksBefore.status()).toBe(200);
  const taskIdsBefore = (await tasksBefore.json()).items.map((t: any) => t.id).sort();
  const labelsBefore = await owner.get(`${API}/tasks/${data.dt2}/labels`);
  expect(labelsBefore.status()).toBe(200);
  const labelIdsBefore = ((await labelsBefore.json()).items ?? []).map((l: any) => l.id).sort();

  const createTask = await owner.post(`${projectUrl}/tasks`, { data: { title: 'KB sau luu tru' } });
  // spec: PRJ-R19
  await expect.soft(createTask).not.toBeOK();
  // spec: PRJ-R19
  expect.soft(await errorCode(createTask)).toBe(3008);

  const patchDt1 = await owner.patch(`${API}/tasks/${data.dt1}`, { headers: MERGE, data: { title: 'sua' } });
  // spec: PRJ-R19
  await expect.soft(patchDt1).not.toBeOK();
  // spec: PRJ-R19
  expect.soft(await errorCode(patchDt1)).toBe(3008);

  const patchDt3 = await owner.patch(`${API}/tasks/${data.dt3}`, { headers: MERGE, data: { done: false } });
  // spec: PRJ-R19
  await expect.soft(patchDt3).not.toBeOK();
  // spec: PRJ-R19
  expect.soft(await errorCode(patchDt3)).toBe(3008);

  const deleteDt1 = await owner.delete(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R19
  await expect.soft(deleteDt1).not.toBeOK();
  // spec: PRJ-R19
  expect.soft(await errorCode(deleteDt1)).toBe(3008);

  const attach = await owner.post(`${API}/tasks/${data.dt2}/labels`, { data: { label_id: data.dl1 } });
  // spec: PRJ-R19
  await expect.soft(attach).not.toBeOK();
  // spec: PRJ-R19
  expect.soft(await errorCode(attach)).toBe(3008);

  const tasksAfter = await owner.get(`${projectUrl}/tasks`);
  expect.soft(tasksAfter.status()).toBe(200);
  // spec: PRJ-R19, PRJ-R17
  expect.soft(((await tasksAfter.json()).items ?? []).map((t: any) => t.id).sort()).toEqual(taskIdsBefore);

  const dt1 = await owner.get(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R19, PRJ-R17
  expect.soft(dt1.status()).toBe(200);
  // spec: PRJ-R19
  expect.soft((await dt1.json()).title).toBe('QA viec co han');

  const dt3 = await owner.get(`${API}/tasks/${data.dt3}`);
  expect.soft(dt3.status()).toBe(200);
  // spec: PRJ-R19
  expect.soft((await dt3.json()).done).toBe(true);

  const labelsAfter = await owner.get(`${API}/tasks/${data.dt2}/labels`);
  expect.soft(labelsAfter.status()).toBe(200);
  // spec: PRJ-R19
  expect.soft(((await labelsAfter.json()).items ?? []).map((l: any) => l.id).sort()).toEqual(labelIdsBefore);
});

test('001-api-27 Không sửa được project đã lưu trữ', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const archived = await owner.patch(url, { headers: MERGE, data: { is_archived: true } });
  expect(archived.status()).toBe(200);

  const patched = await owner.patch(url, { headers: MERGE, data: { title: 'sua khi luu tru' } });
  // spec: PRJ-R19
  await expect(patched).not.toBeOK();
  // spec: PRJ-R19
  expect(await errorCode(patched)).toBe(3008);

  const read = await owner.get(url);
  expect(read.status()).toBe(200);
  // spec: PRJ-R19
  expect((await read.json()).title).toBe('QA Du an');
});

test('001-api-28 Bỏ lưu trữ đưa project trở lại và cho ghi', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const archived = await owner.patch(url, { headers: MERGE, data: { is_archived: true } });
  expect(archived.status()).toBe(200);

  const unarchived = await owner.patch(url, { headers: MERGE, data: { is_archived: false } });
  // spec: PRJ-R18, patch-projects-read
  expect(unarchived.status()).toBe(200);

  const list = await owner.get(`${API}/projects`);
  expect(list.status()).toBe(200);
  // spec: PRJ-R18, PRJ-R20
  expect((await list.json()).items.map((p: any) => p.id)).toContain(data.dp1);

  const created = await owner.post(`${url}/tasks`, { data: { title: 'KB sau bo' } });
  // spec: PRJ-R18, tasks-create
  expect(created.status()).toBe(201);
  const patched = await owner.patch(`${API}/tasks/${data.dt1}`, { headers: MERGE, data: { title: 'KB t1 sua' } });
  // spec: PRJ-R18, patch-tasks-read
  expect(patched.status()).toBe(200);
});

test('001-api-29 Không lưu trữ được project mặc định của owner', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const settings = await owner.patch(`${API}/user/settings/general`, { headers: MERGE, data: { default_project_id: data.dp1 } });
  expect(settings.status()).toBe(200);
  const check = await owner.get(`${API}/user/settings/general`);
  expect(check.status()).toBe(200);
  expect((await check.json()).default_project_id, 'tiền điều kiện: dp1 là project mặc định').toBe(data.dp1);

  const patched = await owner.patch(url, { headers: MERGE, data: { is_archived: true } });
  // spec: PRJ-R21, AC9
  await expect(patched).not.toBeOK();
  // spec: PRJ-R21, AC9
  expect(await errorCode(patched)).toBe(3013);

  const read = await owner.get(url);
  expect(read.status()).toBe(200);
  // spec: PRJ-R21
  expect((await read.json()).is_archived).toBe(false);
});

test('001-api-30 Không lưu trữ được project mặc định của người dùng khác', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const url = `${API}/projects/${data.dp1}`;

  const settings = await writer.patch(`${API}/user/settings/general`, { headers: MERGE, data: { default_project_id: data.dp1 } });
  expect(settings.status()).toBe(200);
  const check = await writer.get(`${API}/user/settings/general`);
  expect(check.status()).toBe(200);
  expect((await check.json()).default_project_id, 'tiền điều kiện: dp1 là project mặc định').toBe(data.dp1);

  const patched = await owner.patch(url, { headers: MERGE, data: { is_archived: true } });
  // spec: PRJ-R21
  await expect(patched).not.toBeOK();
  // spec: PRJ-R21
  expect(await errorCode(patched)).toBe(3013);

  const read = await owner.get(url);
  expect(read.status()).toBe(200);
  // spec: PRJ-R21
  expect((await read.json()).is_archived).toBe(false);
});
