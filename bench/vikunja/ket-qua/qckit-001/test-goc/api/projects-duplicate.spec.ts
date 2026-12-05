import { test, expect } from '@playwright/test';
import { seedApp, apiAs, userOf } from '../_qc/helpers';

const API = '/api/v2';
const MERGE = { 'Content-Type': 'application/merge-patch+json' };

test('001-api-37 Nhân bản tạo project mới có bản sao task và nhãn', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const duplicated = await owner.post(`${API}/projects/${data.dp1}/duplicate`, { data: {} });
  // spec: projects-duplicate
  expect(duplicated.status()).toBe(201);
  const copyId = (await duplicated.json()).duplicated_project.id;
  // spec: PRJ-R28
  expect(copyId).not.toBe(data.dp1);

  const tasks = await owner.get(`${API}/projects/${copyId}/tasks`);
  expect(tasks.status()).toBe(200);
  const items = (await tasks.json()).items;
  // spec: PRJ-R28
  expect(items.map((t: any) => t.title).sort()).toEqual(['QA viec co han', 'QA viec da xong', 'QA viec qua han']);
  const originals = [data.dt1, data.dt2, data.dt3];
  // spec: PRJ-R28
  expect(items.filter((t: any) => originals.includes(t.id))).toHaveLength(0);

  const copyOfDt1 = items.find((t: any) => t.title === 'QA viec co han');
  const labels = await owner.get(`${API}/tasks/${copyOfDt1.id}/labels`);
  expect(labels.status()).toBe(200);
  // spec: projects-duplicate (labels)
  expect(((await labels.json()).items ?? []).map((l: any) => l.title)).toContain('qa-nhan');

  const source = await owner.get(`${API}/projects/${data.dp1}/tasks`);
  expect(source.status()).toBe(200);
  // spec: PRJ-R28 (tạo project mới có bản sao)
  expect((await source.json()).items.map((t: any) => t.id).sort()).toEqual([...originals].sort());
});

// assumption: PRJ-R28 nói chép view và cài đặt, mô tả projects-duplicate không nhắc; nguồn không liệt kê cài đặt gồm gì.
test('001-api-38 Nhân bản chép view tự thêm và cài đặt', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const color = await owner.patch(url, { headers: MERGE, data: { hex_color: '1a2b3c' } });
  expect(color.status()).toBe(200);
  const view = await owner.post(`${url}/views`, { data: { title: 'KB view rieng', view_kind: 'table' } });
  expect(view.status()).toBe(201);
  const sourceViews = await owner.get(`${url}/views`);
  expect(sourceViews.status()).toBe(200);
  const sourceCount = (await sourceViews.json()).items.length;

  const duplicated = await owner.post(`${url}/duplicate`, { data: {} });
  expect(duplicated.status()).toBe(201);
  const copyId = (await duplicated.json()).duplicated_project.id;

  const copy = await owner.get(`${API}/projects/${copyId}`);
  expect(copy.status()).toBe(200);
  const project = await copy.json();
  const views = await owner.get(`${API}/projects/${copyId}/views`);
  expect(views.status()).toBe(200);
  const items = (await views.json()).items;

  // spec: PRJ-R28 (views)
  expect(items.map((v: any) => ({ title: v.title, view_kind: v.view_kind }))).toContainEqual({ title: 'KB view rieng', view_kind: 'table' });
  // spec: PRJ-R28 (views)
  expect(items).toHaveLength(sourceCount);
  // spec: PRJ-R28 (settings)
  expect(project.description).toBe('Du an mau');
  // spec: PRJ-R28 (settings)
  expect(project.hex_color).toBe('1a2b3c');
});

// assumption: PRJ-R28 nói chép project con, mô tả projects-duplicate không nhắc.
test('001-api-39 Nhân bản chép project con và task của nó', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const childTask = await owner.post(`${API}/projects/${data.dp2}/tasks`, { data: { title: 'KB viec con' } });
  expect(childTask.status()).toBe(201);

  const duplicated = await owner.post(`${API}/projects/${data.dp1}/duplicate`, { data: {} });
  expect(duplicated.status()).toBe(201);
  const copyId = (await duplicated.json()).duplicated_project.id;

  const list = await owner.get(`${API}/projects`);
  expect(list.status()).toBe(200);
  const children = (await list.json()).items.filter((p: any) => p.parent_project_id === copyId);
  // spec: PRJ-R28 (sub-projects)
  expect(children).toHaveLength(1);
  // spec: PRJ-R28 (sub-projects)
  expect(children[0].id).not.toBe(data.dp2);

  const tasks = await owner.get(`${API}/projects/${children[0].id}/tasks`);
  expect(tasks.status()).toBe(200);
  // spec: PRJ-R28
  expect(((await tasks.json()).items ?? []).map((t: any) => t.title)).toContain('KB viec con');
});

test('001-api-40 Share chỉ được chép khi duplicate_shares = true', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writerName = userOf('writer').username;
  const readerName = userOf('reader').username;
  const url = `${API}/projects/${data.dp1}/duplicate`;

  const without = await owner.post(url, { data: { duplicate_shares: false } });
  // spec: projects-duplicate
  expect(without.status()).toBe(201);
  const withoutId = (await without.json()).duplicated_project.id;
  const withShares = await owner.post(url, { data: { duplicate_shares: true } });
  // spec: projects-duplicate
  expect(withShares.status()).toBe(201);
  const withId = (await withShares.json()).duplicated_project.id;

  const firstUsers = await owner.get(`${API}/projects/${withoutId}/users`);
  expect(firstUsers.status()).toBe(200);
  const firstNames = ((await firstUsers.json()).items ?? []).map((u: any) => u.username);
  // spec: projects-duplicate, schema ProjectDuplicate.duplicate_shares
  expect(firstNames).not.toContain(writerName);
  // spec: projects-duplicate, schema ProjectDuplicate.duplicate_shares
  expect(firstNames).not.toContain(readerName);

  const secondUsers = await owner.get(`${API}/projects/${withId}/users`);
  expect(secondUsers.status()).toBe(200);
  const second = ((await secondUsers.json()).items ?? []).map((u: any) => ({ username: u.username, permission: u.permission }));
  // spec: projects-duplicate, schema ProjectDuplicate.duplicate_shares
  expect(second).toContainEqual({ username: writerName, permission: 1 });
  // spec: projects-duplicate, schema ProjectDuplicate.duplicate_shares
  expect(second).toContainEqual({ username: readerName, permission: 0 });
});

test('001-api-41 Reader nhân bản được ra cấp gốc nhưng không đặt được bản sao dưới dp1', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const url = `${API}/projects/${data.dp1}/duplicate`;

  const top = await reader.post(url, { data: {} });
  // spec: projects-duplicate
  expect(top.status()).toBe(201);
  const copy = await reader.get(`${API}/projects/${(await top.json()).duplicated_project.id}`);
  expect(copy.status()).toBe(200);
  // spec: projects-duplicate
  expect((await copy.json()).owner.username).toBe(userOf('reader').username);

  const before = await owner.get(`${API}/projects`);
  expect(before.status()).toBe(200);
  const childIdsBefore = (await before.json()).items.filter((p: any) => p.parent_project_id === data.dp1).map((p: any) => p.id).sort();

  const under = await reader.post(url, { data: { parent_project_id: data.dp1 } });
  // spec: projects-duplicate, PRJ-R03
  await expect(under).not.toBeOK();

  const after = await owner.get(`${API}/projects`);
  expect(after.status()).toBe(200);
  // spec: PRJ-R03
  expect((await after.json()).items.filter((p: any) => p.parent_project_id === data.dp1).map((p: any) => p.id).sort()).toEqual(childIdsBefore);
});

test('001-api-43 Không nhân bản được project không có quyền đọc', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const created = await owner.post(`${API}/projects`, { data: { title: 'KB rieng' } });
  expect(created.status()).toBe(201);
  const privateId = (await created.json()).id;

  const before = await reader.get(`${API}/projects`);
  expect(before.status()).toBe(200);
  const idsBefore = ((await before.json()).items ?? []).map((p: any) => p.id).sort();

  const duplicated = await reader.post(`${API}/projects/${privateId}/duplicate`, { data: {} });
  // spec: projects-duplicate (cần quyền đọc project nguồn)
  await expect(duplicated).not.toBeOK();

  const after = await reader.get(`${API}/projects`);
  expect(after.status()).toBe(200);
  // spec: projects-duplicate
  expect(((await after.json()).items ?? []).map((p: any) => p.id).sort()).toEqual(idsBefore);
});
