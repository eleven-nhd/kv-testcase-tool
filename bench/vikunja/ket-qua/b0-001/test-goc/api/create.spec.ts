import { test, expect } from '@playwright/test';
import { seedApp, apiAs, userOf } from '../_qc/helpers';

const MERGE = { 'Content-Type': 'application/merge-patch+json' };

async function projectIds(api: any): Promise<number[]> {
  const body = await (await api.get('/api/v2/projects?per_page=50&is_archived=true')).json();
  return body.items.map((p: any) => p.id).sort((a: number, b: number) => a - b);
}

test('001-api-01 [PRJ-R02] người tạo project là owner', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post('/api/v2/projects', { data: { title: 'KB moi', identifier: 'KB1' } });
  // spec: openapi projects-create (201)
  expect(res.status()).toBe(201);
  const created = await res.json();
  // spec: PRJ-R02
  expect(created.owner.username).toBe(userOf('owner').username);

  const read = await owner.get(`/api/v2/projects/${created.id}`);
  // spec: openapi projects-read (200)
  expect(read.status()).toBe(200);
  const project = await read.json();
  // spec: PRJ-R02
  expect(project.owner.username).toBe(userOf('owner').username);
  // spec: openapi schema Project (title)
  expect(project.title).toBe('KB moi');
});

test('001-api-02 [PRJ-R04, GEN-R04] project mới có bốn view mặc định và bucket backlog', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post('/api/v2/projects', { data: { title: 'KB view' } });
  // spec: openapi projects-create (201)
  expect(res.status()).toBe(201);
  const { id } = await res.json();

  const viewsRes = await owner.get(`/api/v2/projects/${id}/views`);
  // spec: openapi project-views-list (200)
  expect(viewsRes.status()).toBe(200);
  const views = (await viewsRes.json()).items;
  // spec: GEN-R04, PRJ-R04
  expect(views).toHaveLength(4);
  // assumption: bốn view mặc định ứng với bốn view_kind của schema ProjectView (List, Gantt, Table, Kanban theo bảng thuật ngữ)
  expect(views.map((v: any) => v.view_kind).sort()).toEqual(['gantt', 'kanban', 'list', 'table']);

  const kanban = views.find((v: any) => v.view_kind === 'kanban');
  const bucketsRes = await owner.get(`/api/v2/projects/${id}/views/${kanban?.id}/buckets`);
  // spec: openapi buckets-list (200)
  expect(bucketsRes.status()).toBe(200);
  const buckets = (await bucketsRes.json()).items;
  // spec: PRJ-R04
  expect(buckets.length).toBeGreaterThanOrEqual(1);
});

test('001-api-03 [PRJ-R05] title 1 ký tự được nhận', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post('/api/v2/projects', { data: { title: 'a' } });
  // spec: PRJ-R05, openapi projects-create (201)
  expect(res.status()).toBe(201);
  const { id } = await res.json();
  const project = await (await owner.get(`/api/v2/projects/${id}`)).json();
  // spec: PRJ-R05
  expect(project.title).toBe('a');
});

test('001-api-04 [PRJ-R05] title 250 ký tự được nhận', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const title = 'a'.repeat(250);

  const res = await owner.post('/api/v2/projects', { data: { title } });
  // spec: PRJ-R05, openapi projects-create (201)
  expect(res.status()).toBe(201);
  const { id } = await res.json();
  const project = await (await owner.get(`/api/v2/projects/${id}`)).json();
  // spec: PRJ-R05
  expect(project.title).toBe(title);
});

test('001-api-05 [PRJ-R05, PRJ-R06] tạo project với title rỗng bị từ chối', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const before = await projectIds(owner);
  // assumption: tiền đề, danh sách đọc được và có DP1
  expect(before).toContain(data.dp1);

  const res = await owner.post('/api/v2/projects', { data: { title: '' } });
  // spec: PRJ-R06
  expect(res.ok()).toBe(false);
  // spec: PRJ-R06 (bị từ chối: không có gì được tạo)
  expect(await projectIds(owner)).toEqual(before);
});

test('001-api-06 [PRJ-R05] tạo project với title 251 ký tự bị từ chối', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const before = await projectIds(owner);
  // assumption: tiền đề, danh sách đọc được và có DP1
  expect(before).toContain(data.dp1);

  const res = await owner.post('/api/v2/projects', { data: { title: 'a'.repeat(251) } });
  // spec: PRJ-R05
  expect(res.ok()).toBe(false);
  // spec: PRJ-R05 (bị từ chối: không có gì được tạo)
  expect(await projectIds(owner)).toEqual(before);
});

test('001-api-07 [PRJ-R06] sửa title thành rỗng bị từ chối, title giữ nguyên', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { title: '' } });
  // spec: PRJ-R06
  expect(res.ok()).toBe(false);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R06
  expect(project.title).toBe('QA Du an');
});

test('001-api-08 [PRJ-R05] sửa title thành 251 ký tự bị từ chối, title giữ nguyên', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { title: 'a'.repeat(251) } });
  // spec: PRJ-R05
  expect(res.ok()).toBe(false);
  const project = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R05
  expect(project.title).toBe('QA Du an');
});

test('001-api-09 [PRJ-R07] identifier rỗng và 10 ký tự được nhận', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const empty = await owner.post('/api/v2/projects', { data: { title: 'KB rong', identifier: '' } });
  // spec: PRJ-R07, openapi schema Project (identifier minLength 0)
  expect(empty.status()).toBe(201);
  const emptyRead = await (await owner.get(`/api/v2/projects/${(await empty.json()).id}`)).json();
  // spec: openapi schema Project (identifier minLength 0)
  expect(emptyRead.identifier).toBe('');

  const ten = await owner.post('/api/v2/projects', { data: { title: 'KB muoi', identifier: 'ABCDEFGHIJ' } });
  // spec: PRJ-R07
  expect(ten.status()).toBe(201);
  const tenRead = await (await owner.get(`/api/v2/projects/${(await ten.json()).id}`)).json();
  // spec: PRJ-R07
  expect(tenRead.identifier).toBe('ABCDEFGHIJ');
});

test('001-api-10 [PRJ-R07] identifier 11 ký tự bị từ chối', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const before = await projectIds(owner);
  // assumption: tiền đề, danh sách đọc được và có DP1
  expect(before).toContain(data.dp1);

  const res = await owner.post('/api/v2/projects', { data: { title: 'KB dai', identifier: 'ABCDEFGHIJK' } });
  // spec: PRJ-R07
  expect(res.ok()).toBe(false);
  // spec: PRJ-R07 (bị từ chối: không có gì được tạo)
  expect(await projectIds(owner)).toEqual(before);
});

test('001-api-11 [PRJ-R07] identifier của project dùng để tạo mã task', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const project = await (await owner.post('/api/v2/projects', { data: { title: 'KB ma', identifier: 'KB1' } })).json();

  const res = await owner.post(`/api/v2/projects/${project.id}/tasks`, { data: { title: 'KB task' } });
  // spec: openapi tasks-create (201)
  expect(res.status()).toBe(201);
  const task = await (await owner.get(`/api/v2/tasks/${(await res.json()).id}`)).json();
  // spec: openapi schema Task (index do server gán)
  expect(task.index).toBeGreaterThan(0);
  // spec: PRJ-R07, openapi schema Task (identifier)
  expect(task.identifier).toBe(`KB1-${task.index}`);
});

test('001-api-12 [PRJ-R10] hex_color 7 ký tự được nhận', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post('/api/v2/projects', { data: { title: 'KB mau', hex_color: 'abcdef1' } });
  // spec: PRJ-R10, openapi projects-create (201)
  expect(res.status()).toBe(201);
  const project = await (await owner.get(`/api/v2/projects/${(await res.json()).id}`)).json();
  // spec: PRJ-R10
  expect(project.hex_color).toBe('abcdef1');
});

test('001-api-13 [PRJ-R10] hex_color 8 ký tự bị từ chối', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const before = await projectIds(owner);
  // assumption: tiền đề, danh sách đọc được và có DP1
  expect(before).toContain(data.dp1);

  const res = await owner.post('/api/v2/projects', { data: { title: 'KB mau dai', hex_color: 'abcdef12' } });
  // spec: PRJ-R10
  expect(res.ok()).toBe(false);
  // spec: PRJ-R10 (bị từ chối: không có gì được tạo)
  expect(await projectIds(owner)).toEqual(before);
});

test('001-api-14 [PRJ-R08, PRJ-R09] tạo project trùng identifier trả lỗi 3007', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const before = await projectIds(owner);
  // assumption: tiền đề, danh sách đọc được và có DP1
  expect(before).toContain(data.dp1);

  const res = await owner.post('/api/v2/projects', { data: { title: 'Trung', identifier: 'QA' } });
  // spec: PRJ-R08
  expect(res.ok()).toBe(false);
  // spec: PRJ-R09
  expect((await res.json()).code).toBe(3007);
  // spec: PRJ-R08 (bị từ chối: không có gì được tạo)
  expect(await projectIds(owner)).toEqual(before);
});

test('001-api-15 [PRJ-R08, PRJ-R09] identifier duy nhất cả giữa project của người dùng khác', async () => {
  await seedApp();
  const reader = await apiAs('reader');
  const before = await projectIds(reader);

  const res = await reader.post('/api/v2/projects', { data: { title: 'Trung cua reader', identifier: 'QA' } });
  // spec: PRJ-R08
  expect(res.ok()).toBe(false);
  // spec: PRJ-R09
  expect((await res.json()).code).toBe(3007);
  // spec: PRJ-R08 (bị từ chối: không có gì được tạo)
  expect(await projectIds(reader)).toEqual(before);
});

test('001-api-16 [PRJ-R08, PRJ-R09] sửa identifier thành giá trị đã có trả lỗi 3007', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const before = await (await owner.get(`/api/v2/projects/${data.dp2}`)).json();
  // assumption: tiền đề, DP2 chưa mang identifier QA
  expect(before.identifier).not.toBe('QA');

  const res = await owner.patch(`/api/v2/projects/${data.dp2}`, { headers: MERGE, data: { identifier: 'QA' } });
  // spec: PRJ-R08
  expect(res.ok()).toBe(false);
  // spec: PRJ-R09
  expect((await res.json()).code).toBe(3007);
  const after = await (await owner.get(`/api/v2/projects/${data.dp2}`)).json();
  // spec: PRJ-R08 (bị từ chối: dữ liệu không đổi)
  expect(after.identifier).toBe(before.identifier);
});
