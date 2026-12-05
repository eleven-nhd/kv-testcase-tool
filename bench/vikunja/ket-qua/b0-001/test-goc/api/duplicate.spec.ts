import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const MERGE = { 'Content-Type': 'application/merge-patch+json' };
const SEED_TITLES = ['QA viec co han', 'QA viec da xong', 'QA viec qua han'];

async function listProjects(api: any): Promise<any[]> {
  const body = await (await api.get('/api/v2/projects?per_page=50')).json();
  return body.items;
}

async function taskTitles(api: any, projectId: number): Promise<string[]> {
  const body = await (await api.get(`/api/v2/projects/${projectId}/tasks?per_page=50`)).json();
  return body.items.map((t: any) => t.title).sort();
}

async function shares(api: any, projectId: number): Promise<string[]> {
  const body = await (await api.get(`/api/v2/projects/${projectId}/users?per_page=50`)).json();
  return (body.items ?? []).map((u: any) => `${u.username}:${u.permission}`).sort();
}

test('001-api-57 [PRJ-R28] nhân bản tạo project mới thuộc người gọi, bản gốc không đổi', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post(`/api/v2/projects/${data.dp1}/duplicate`, { data: {} });
  // spec: openapi projects-duplicate (201)
  expect(res.status()).toBe(201);
  const copy = (await res.json()).duplicated_project;
  // spec: PRJ-R28
  expect(copy.id).not.toBe(data.dp1);
  const read = await (await owner.get(`/api/v2/projects/${copy.id}`)).json();
  // spec: openapi projects-duplicate (project mới thuộc người đang đăng nhập)
  expect(read.owner.username).toBe('qa_owner');
  // spec: openapi projects-duplicate (bỏ parent_project_id thì bản sao ở cấp gốc)
  expect(read.parent_project_id).toBe(0);

  const source = await (await owner.get(`/api/v2/projects/${data.dp1}`)).json();
  // spec: PRJ-R28 (bản sao là project mới, bản gốc giữ nguyên)
  expect(source.title).toBe('QA Du an');
  // spec: PRJ-R28 (bản gốc giữ nguyên task)
  expect(await taskTitles(owner, data.dp1)).toEqual(SEED_TITLES);
});

test('001-api-58 [PRJ-R28] bản sao có bản sao của các task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post(`/api/v2/projects/${data.dp1}/duplicate`, { data: {} });
  // spec: openapi projects-duplicate (201)
  expect(res.status()).toBe(201);
  const copy = (await res.json()).duplicated_project;
  // spec: PRJ-R28
  expect(await taskTitles(owner, copy.id)).toEqual(SEED_TITLES);
  const tasks = (await (await owner.get(`/api/v2/projects/${copy.id}/tasks?per_page=50`)).json()).items;
  // spec: PRJ-R28 (bản sao, không phải chính task gốc)
  expect(tasks.map((t: any) => t.id)).not.toContain(data.dt1);
});

test('001-api-59 [PRJ-R28] bản sao có bản sao của các view', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post(`/api/v2/projects/${data.dp1}/duplicate`, { data: {} });
  // spec: openapi projects-duplicate (201)
  expect(res.status()).toBe(201);
  const copy = (await res.json()).duplicated_project;
  const views = (await (await owner.get(`/api/v2/projects/${copy.id}/views`)).json()).items;
  // spec: PRJ-R28, GEN-R04
  expect(views.map((v: any) => v.view_kind).sort()).toEqual(['gantt', 'kanban', 'list', 'table']);
  // spec: PRJ-R28 (view của bản sao thuộc project mới)
  expect(views.map((v: any) => v.project_id)).toEqual([copy.id, copy.id, copy.id, copy.id]);
});

test('001-api-60 [PRJ-R28] bản sao có bản sao của project con', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post(`/api/v2/projects/${data.dp1}/duplicate`, { data: {} });
  // spec: openapi projects-duplicate (201)
  expect(res.status()).toBe(201);
  const copy = (await res.json()).duplicated_project;
  const children = (await listProjects(owner)).filter((p: any) => p.parent_project_id === copy.id);
  // spec: PRJ-R28
  expect(children).toHaveLength(1);
  // spec: PRJ-R28 (bản sao, không phải chính DP2)
  expect(children[0].id).not.toBe(data.dp2);
  const original = await (await owner.get(`/api/v2/projects/${data.dp2}`)).json();
  // spec: PRJ-R28 (project con gốc vẫn ở dưới DP1)
  expect(original.parent_project_id).toBe(data.dp1);
});

test('001-api-61 [PRJ-R28] bản sao giữ cài đặt mô tả và màu', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const setup = await owner.patch(`/api/v2/projects/${data.dp1}`, { headers: MERGE, data: { hex_color: '1a2b3c' } });
  // assumption: tiền đề, đặt màu cho DP1
  expect(setup.status()).toBe(200);

  const res = await owner.post(`/api/v2/projects/${data.dp1}/duplicate`, { data: {} });
  // spec: openapi projects-duplicate (201)
  expect(res.status()).toBe(201);
  const copy = await (await owner.get(`/api/v2/projects/${(await res.json()).duplicated_project.id}`)).json();
  // assumption: "cài đặt" trong PRJ-R28 gồm mô tả của project
  expect(copy.description).toContain('Du an mau');
  // assumption: "cài đặt" trong PRJ-R28 gồm màu của project
  expect(copy.hex_color).toBe('1a2b3c');
});

test('001-api-62 [PRJ-R28] mặc định không chép chia sẻ sang bản sao', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post(`/api/v2/projects/${data.dp1}/duplicate`, { data: {} });
  // spec: openapi projects-duplicate (201)
  expect(res.status()).toBe(201);
  const copy = (await res.json()).duplicated_project;
  const users = await owner.get(`/api/v2/projects/${copy.id}/users`);
  // spec: openapi project-users-list (200)
  expect(users.status()).toBe(200);
  // spec: openapi projects-duplicate, schema ProjectDuplicate (duplicate_shares mặc định false)
  expect(await shares(owner, copy.id)).toEqual([]);
});

test('001-api-63 [PRJ-R28] duplicate_shares=true chép chia sẻ sang bản sao', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');

  const res = await owner.post(`/api/v2/projects/${data.dp1}/duplicate`, { data: { duplicate_shares: true } });
  // spec: openapi projects-duplicate (201)
  expect(res.status()).toBe(201);
  const copy = (await res.json()).duplicated_project;
  // spec: openapi projects-duplicate (chép chia sẻ khi duplicate_shares=true)
  expect(await shares(owner, copy.id)).toEqual(['qa_reader:0', 'qa_writer:1']);
});

test('001-api-64 [PRJ-R28] reader nhân bản được ra cấp gốc và là owner bản sao', async () => {
  const data = await seedApp();
  const reader = await apiAs('reader');

  const res = await reader.post(`/api/v2/projects/${data.dp1}/duplicate`, { data: {} });
  // spec: openapi projects-duplicate (chỉ cần quyền đọc project nguồn, 201)
  expect(res.status()).toBe(201);
  const copy = (await res.json()).duplicated_project;
  const read = await (await reader.get(`/api/v2/projects/${copy.id}`)).json();
  // spec: openapi projects-duplicate (project mới thuộc người đang đăng nhập)
  expect(read.owner.username).toBe('qa_reader');
});

test('001-api-65 [PRJ-R28] nhân bản vào project cha không có quyền ghi bị từ chối', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const before = (await listProjects(owner)).map((p: any) => p.id).sort();
  // assumption: tiền đề, danh sách đọc được và có DP1
  expect(before).toContain(data.dp1);

  const res = await reader.post(`/api/v2/projects/${data.dp1}/duplicate`, { data: { parent_project_id: data.dp1 } });
  // spec: openapi projects-duplicate (cần quyền ghi trên project cha)
  expect(res.ok()).toBe(false);
  // spec: openapi projects-duplicate (bị từ chối: không có gì được tạo)
  expect((await listProjects(owner)).map((p: any) => p.id).sort()).toEqual(before);
});
