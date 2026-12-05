import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const API = '/api/v2';
const MERGE = { 'Content-Type': 'application/merge-patch+json' };

async function errorCode(res: any) {
  const text = await res.text();
  return text.startsWith('{') ? JSON.parse(text).code : undefined;
}

test('001-api-01 Người tạo project là owner', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const created = await owner.post(`${API}/projects`, { data: { title: 'KB moi', identifier: 'KB1' } });
  // spec: projects-create
  expect(created.status()).toBe(201);
  const { id } = await created.json();

  const read = await owner.get(`${API}/projects/${id}`);
  // spec: projects-read
  expect(read.status()).toBe(200);
  const project = await read.json();
  // spec: PRJ-R02
  expect(project.owner.username).toBe('qa_owner');
  // spec: projects-read
  expect(project.title).toBe('KB moi');
});

test('001-api-02 Project mới có bốn view mặc định', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const created = await owner.post(`${API}/projects`, { data: { title: 'KB view' } });
  expect(created.status()).toBe(201);
  const { id } = await created.json();

  const views = await owner.get(`${API}/projects/${id}/views`);
  // spec: project-views-list
  expect(views.status()).toBe(200);
  // spec: GEN-R04, PRJ-R04
  expect((await views.json()).items).toHaveLength(4);
});

test('001-api-03 Project mới có bucket ở view kanban', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const created = await owner.post(`${API}/projects`, { data: { title: 'KB bucket' } });
  expect(created.status()).toBe(201);
  const { id } = await created.json();

  const views = await owner.get(`${API}/projects/${id}/views`);
  expect(views.status()).toBe(200);
  const kanban = (await views.json()).items.find((v: any) => v.view_kind === 'kanban');
  expect(kanban, 'tiền điều kiện: có view kanban').toBeDefined();

  const buckets = await owner.get(`${API}/projects/${id}/views/${kanban.id}/buckets`);
  // spec: buckets-list
  expect(buckets.status()).toBe(200);
  // spec: PRJ-R04
  expect(((await buckets.json()).items ?? []).length).toBeGreaterThanOrEqual(1);
});

test('001-api-04 Title 1 và 250 ký tự được nhận', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const titleMin = 'a';
  const titleMax = 'a'.repeat(250);

  const createdMin = await owner.post(`${API}/projects`, { data: { title: titleMin } });
  // spec: PRJ-R05, projects-create
  expect(createdMin.status()).toBe(201);
  const createdMax = await owner.post(`${API}/projects`, { data: { title: titleMax } });
  // spec: PRJ-R05, projects-create
  expect(createdMax.status()).toBe(201);

  const readMin = await owner.get(`${API}/projects/${(await createdMin.json()).id}`);
  expect(readMin.status()).toBe(200);
  const min = await readMin.json();
  // spec: PRJ-R05
  expect(min.title).toBe(titleMin);
  // spec: PRJ-R05
  expect(min.title).toHaveLength(1);

  const readMax = await owner.get(`${API}/projects/${(await createdMax.json()).id}`);
  expect(readMax.status()).toBe(200);
  const max = await readMax.json();
  // spec: PRJ-R05
  expect(max.title).toBe(titleMax);
  // spec: PRJ-R05
  expect(max.title).toHaveLength(250);
});

test('001-api-05 Tạo với title rỗng hoặc 251 ký tự bị từ chối', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const before = await owner.get(`${API}/projects`);
  expect(before.status()).toBe(200);
  const idsBefore = (await before.json()).items.map((p: any) => p.id).sort();

  const empty = await owner.post(`${API}/projects`, { data: { title: '' } });
  // spec: PRJ-R05, PRJ-R06
  await expect(empty).not.toBeOK();
  const tooLong = await owner.post(`${API}/projects`, { data: { title: 'a'.repeat(251) } });
  // spec: PRJ-R05
  await expect(tooLong).not.toBeOK();

  const after = await owner.get(`${API}/projects`);
  expect(after.status()).toBe(200);
  // spec: PRJ-R05, PRJ-R06
  expect((await after.json()).items.map((p: any) => p.id).sort()).toEqual(idsBefore);
});

test('001-api-06 Sửa title thành rỗng hoặc 251 ký tự bị từ chối', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const empty = await owner.patch(url, { headers: MERGE, data: { title: '' } });
  // spec: PRJ-R05, PRJ-R06
  await expect(empty).not.toBeOK();
  const readAfterEmpty = await owner.get(url);
  expect(readAfterEmpty.status()).toBe(200);
  // spec: PRJ-R05, PRJ-R06
  expect((await readAfterEmpty.json()).title).toBe('QA Du an');

  const tooLong = await owner.patch(url, { headers: MERGE, data: { title: 'a'.repeat(251) } });
  // spec: PRJ-R05
  await expect(tooLong).not.toBeOK();
  const readAfterLong = await owner.get(url);
  expect(readAfterLong.status()).toBe(200);
  // spec: PRJ-R05
  expect((await readAfterLong.json()).title).toBe('QA Du an');
});

test('001-api-07 Identifier rỗng và 10 ký tự được nhận, 11 ký tự bị từ chối', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const empty = await owner.post(`${API}/projects`, { data: { title: 'KB id rong', identifier: '' } });
  // spec: PRJ-R07, projects-create
  expect(empty.status()).toBe(201);
  const readEmpty = await owner.get(`${API}/projects/${(await empty.json()).id}`);
  expect(readEmpty.status()).toBe(200);
  // spec: PRJ-R07
  expect((await readEmpty.json()).identifier).toBe('');

  const ten = await owner.post(`${API}/projects`, { data: { title: 'KB id 10', identifier: 'ABCDEFGHIJ' } });
  // spec: PRJ-R07, projects-create
  expect(ten.status()).toBe(201);
  const readTen = await owner.get(`${API}/projects/${(await ten.json()).id}`);
  expect(readTen.status()).toBe(200);
  // spec: PRJ-R07
  expect((await readTen.json()).identifier).toBe('ABCDEFGHIJ');

  const eleven = await owner.post(`${API}/projects`, { data: { title: 'KB id 11', identifier: 'ABCDEFGHIJK' } });
  // spec: PRJ-R07
  await expect(eleven).not.toBeOK();
  const list = await owner.get(`${API}/projects`);
  expect(list.status()).toBe(200);
  // spec: PRJ-R07
  expect((await list.json()).items.map((p: any) => p.title)).not.toContain('KB id 11');
});

test('001-api-08 Mã task ghép từ identifier và index', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const project = await owner.post(`${API}/projects`, { data: { title: 'KB ma task', identifier: 'KB1' } });
  expect(project.status()).toBe(201);
  const { id } = await project.json();

  const created = await owner.post(`${API}/projects/${id}/tasks`, { data: { title: 'KB task' } });
  // spec: tasks-create
  expect(created.status()).toBe(201);

  const read = await owner.get(`${API}/tasks/${(await created.json()).id}`);
  expect(read.status()).toBe(200);
  const task = await read.json();
  // spec: schema Task.index
  expect(typeof task.index).toBe('number');
  // spec: PRJ-R07, schema Task.identifier
  expect(task.identifier).toBe(`KB1-${task.index}`);
});

test('001-api-09 Người dùng khác tạo project trùng identifier bị lỗi 3007', async () => {
  await seedApp();
  const reader = await apiAs('reader');

  const duplicated = await reader.post(`${API}/projects`, { data: { title: 'Trung', identifier: 'QA' } });
  // spec: PRJ-R08
  await expect(duplicated).not.toBeOK();
  // spec: PRJ-R09
  expect(await errorCode(duplicated)).toBe(3007);

  const list = await reader.get(`${API}/projects`);
  expect(list.status()).toBe(200);
  // spec: PRJ-R08
  expect(((await list.json()).items ?? []).map((p: any) => p.title)).not.toContain('Trung');
});

test('001-api-10 Sửa identifier thành giá trị đã dùng bị lỗi 3007', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp2}`;

  const before = await owner.get(url);
  expect(before.status()).toBe(200);
  const identifierBefore = (await before.json()).identifier;

  const patched = await owner.patch(url, { headers: MERGE, data: { identifier: 'QA' } });
  // spec: PRJ-R08
  await expect(patched).not.toBeOK();
  // spec: PRJ-R09
  expect(await errorCode(patched)).toBe(3007);

  const after = await owner.get(url);
  expect(after.status()).toBe(200);
  // spec: PRJ-R08
  expect((await after.json()).identifier).toBe(identifierBefore);
});

test('001-api-11 hex_color 7 ký tự được nhận, 8 ký tự bị từ chối', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const seven = await owner.post(`${API}/projects`, { data: { title: 'KB mau 7', hex_color: 'abcdef1' } });
  // spec: PRJ-R10, projects-create
  expect(seven.status()).toBe(201);
  const read = await owner.get(`${API}/projects/${(await seven.json()).id}`);
  expect(read.status()).toBe(200);
  // spec: PRJ-R10
  expect((await read.json()).hex_color).toBe('abcdef1');

  const eight = await owner.post(`${API}/projects`, { data: { title: 'KB mau 8', hex_color: 'abcdef12' } });
  // spec: PRJ-R10
  await expect(eight).not.toBeOK();
  const list = await owner.get(`${API}/projects`);
  expect(list.status()).toBe(200);
  // spec: PRJ-R10
  expect((await list.json()).items.map((p: any) => p.title)).not.toContain('KB mau 8');
});
