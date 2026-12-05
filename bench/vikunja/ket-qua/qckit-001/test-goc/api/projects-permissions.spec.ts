import { test, expect } from '@playwright/test';
import { seedApp, apiAs, userOf } from '../_qc/helpers';

const API = '/api/v2';
const MERGE = { 'Content-Type': 'application/merge-patch+json' };

async function errorCode(res: any) {
  const text = await res.text();
  return text.startsWith('{') ? JSON.parse(text).code : undefined;
}

test('001-api-19 Reader đọc được nội dung project', async () => {
  const data = await seedApp();
  const reader = await apiAs('reader');

  const project = await reader.get(`${API}/projects/${data.dp1}`);
  // spec: PRJ-R25, projects-read
  expect(project.status()).toBe(200);

  const tasks = await reader.get(`${API}/projects/${data.dp1}/tasks`);
  // spec: PRJ-R25, project-tasks-list
  expect(tasks.status()).toBe(200);
  // spec: PRJ-R25
  expect((await tasks.json()).items.map((t: any) => t.id)).toEqual(expect.arrayContaining([data.dt1, data.dt2, data.dt3]));

  const task = await reader.get(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R25, tasks-read
  expect(task.status()).toBe(200);

  const labels = await reader.get(`${API}/tasks/${data.dt1}/labels`);
  // spec: PRJ-R25, task-labels-list
  expect(labels.status()).toBe(200);
  // spec: PRJ-R25
  expect((await labels.json()).items.map((l: any) => l.title)).toContain('qa-nhan');

  const views = await reader.get(`${API}/projects/${data.dp1}/views`);
  // spec: PRJ-R25, project-views-list
  expect(views.status()).toBe(200);
});

test('001-api-20 Reader không thay đổi được project và task', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const projectUrl = `${API}/projects/${data.dp1}`;

  const label = await reader.post(`${API}/labels`, { data: { title: 'kb-nhan-reader' } });
  expect(label.status()).toBe(201);
  const labelId = (await label.json()).id;

  const projectBefore = await owner.get(projectUrl);
  expect(projectBefore.status()).toBe(200);
  const titleBefore = (await projectBefore.json()).title;
  const taskBefore = await owner.get(`${API}/tasks/${data.dt1}`);
  expect(taskBefore.status()).toBe(200);
  const taskTitleBefore = (await taskBefore.json()).title;
  const labelsBefore = await owner.get(`${API}/tasks/${data.dt2}/labels`);
  expect(labelsBefore.status()).toBe(200);
  const labelIdsBefore = ((await labelsBefore.json()).items ?? []).map((l: any) => l.id).sort();
  const tasksBefore = await owner.get(`${projectUrl}/tasks`);
  expect(tasksBefore.status()).toBe(200);
  const taskIdsBefore = (await tasksBefore.json()).items.map((t: any) => t.id).sort();

  const patchProject = await reader.patch(projectUrl, { headers: MERGE, data: { title: 'reader patch' } });
  // spec: PRJ-R25, PRJ-R13
  await expect.soft(patchProject).not.toBeOK();

  const readByReader = await reader.get(projectUrl);
  expect(readByReader.status()).toBe(200);
  const putProject = await reader.put(projectUrl, { data: { ...(await readByReader.json()), title: 'reader put' } });
  // spec: PRJ-R25, PRJ-R13
  await expect.soft(putProject).not.toBeOK();

  const createTask = await reader.post(`${projectUrl}/tasks`, { data: { title: 'reader task' } });
  // spec: PRJ-R25, TSK-R02
  await expect.soft(createTask).not.toBeOK();

  const patchTask = await reader.patch(`${API}/tasks/${data.dt1}`, { headers: MERGE, data: { title: 'reader sua' } });
  // spec: PRJ-R25
  await expect.soft(patchTask).not.toBeOK();

  const deleteTask = await reader.delete(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R25, TSK-R28
  await expect.soft(deleteTask).not.toBeOK();

  const attach = await reader.post(`${API}/tasks/${data.dt2}/labels`, { data: { label_id: labelId } });
  // spec: PRJ-R25
  await expect.soft(attach).not.toBeOK();

  const projectAfter = await owner.get(projectUrl);
  expect.soft(projectAfter.status()).toBe(200);
  // spec: PRJ-R25
  expect.soft((await projectAfter.json()).title).toBe(titleBefore);

  const taskAfter = await owner.get(`${API}/tasks/${data.dt1}`);
  // spec: PRJ-R25
  expect.soft(taskAfter.status()).toBe(200);
  // spec: PRJ-R25
  expect.soft((await taskAfter.json()).title).toBe(taskTitleBefore);

  const tasksAfter = await owner.get(`${projectUrl}/tasks`);
  expect.soft(tasksAfter.status()).toBe(200);
  // spec: PRJ-R25
  expect.soft(((await tasksAfter.json()).items ?? []).map((t: any) => t.id).sort()).toEqual(taskIdsBefore);

  const labelsAfter = await owner.get(`${API}/tasks/${data.dt2}/labels`);
  expect.soft(labelsAfter.status()).toBe(200);
  // spec: PRJ-R25
  expect.soft(((await labelsAfter.json()).items ?? []).map((l: any) => l.id).sort()).toEqual(labelIdsBefore);
});

test('001-api-21 Writer sửa project và tạo, sửa, gắn nhãn, xóa task', async () => {
  const data = await seedApp();
  const writer = await apiAs('writer');
  const projectUrl = `${API}/projects/${data.dp1}`;

  const label = await writer.post(`${API}/labels`, { data: { title: 'kb-nhan-writer' } });
  expect(label.status()).toBe(201);
  const labelId = (await label.json()).id;

  const patchProject = await writer.patch(projectUrl, { headers: MERGE, data: { description: 'writer sua' } });
  // spec: PRJ-R26, patch-projects-read
  expect(patchProject.status()).toBe(200);

  const project = await writer.get(projectUrl);
  expect(project.status()).toBe(200);
  // spec: PRJ-R26
  expect((await project.json()).description).toBe('writer sua');

  const created = await writer.post(`${projectUrl}/tasks`, { data: { title: 'KB writer' } });
  // spec: PRJ-R26, tasks-create
  expect(created.status()).toBe(201);
  const taskUrl = `${API}/tasks/${(await created.json()).id}`;

  const patchTask = await writer.patch(taskUrl, { headers: MERGE, data: { title: 'KB writer 2' } });
  // spec: PRJ-R26, patch-tasks-read
  expect(patchTask.status()).toBe(200);

  const attach = await writer.post(`${taskUrl}/labels`, { data: { label_id: labelId } });
  // spec: PRJ-R26, task-labels-create
  expect(attach.status()).toBe(201);

  const task = await writer.get(taskUrl);
  expect(task.status()).toBe(200);
  // spec: PRJ-R26
  expect((await task.json()).title).toBe('KB writer 2');
  const labels = await writer.get(`${taskUrl}/labels`);
  expect(labels.status()).toBe(200);
  // spec: PRJ-R26
  expect((await labels.json()).items.map((l: any) => l.title)).toContain('kb-nhan-writer');

  const deleted = await writer.delete(taskUrl);
  // spec: PRJ-R26, tasks-delete
  expect(deleted.status()).toBe(204);

  const gone = await writer.get(taskUrl);
  // spec: TSK-R29
  expect(gone.status()).toBe(404);
  // spec: TSK-R29
  expect(await errorCode(gone)).toBe(4002);
});

test('001-api-22 Đổi cha cần quyền admin', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const username = userOf('writer').username;
  const url = `${API}/projects/${data.dp1}`;

  const parent = await owner.post(`${API}/projects`, { data: { title: 'KB cha' } });
  expect(parent.status()).toBe(201);
  const parentId = (await parent.json()).id;
  const share = await owner.post(`${API}/projects/${parentId}/users`, { data: { username, permission: 1 } });
  expect(share.status()).toBe(201);

  const first = await writer.patch(url, { headers: MERGE, data: { parent_project_id: parentId } });
  // spec: PRJ-R13
  await expect(first).not.toBeOK();
  const unchanged = await owner.get(url);
  expect(unchanged.status()).toBe(200);
  // spec: PRJ-R13
  expect((await unchanged.json()).parent_project_id).toBe(0);

  const upgradeProject = await owner.put(`${url}/users/${username}`, { data: { permission: 2 } });
  expect(upgradeProject.status()).toBe(200);
  const upgradeParent = await owner.put(`${API}/projects/${parentId}/users/${username}`, { data: { permission: 2 } });
  expect(upgradeParent.status()).toBe(200);

  const second = await writer.patch(url, { headers: MERGE, data: { parent_project_id: parentId } });
  // spec: PRJ-R13, patch-projects-read
  expect(second.status()).toBe(200);
  const moved = await owner.get(url);
  expect(moved.status()).toBe(200);
  // spec: PRJ-R13
  expect((await moved.json()).parent_project_id).toBe(parentId);
});

test('001-api-23 Writer không tách được project con ra cấp gốc', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const url = `${API}/projects/${data.dp2}`;

  const share = await owner.post(`${url}/users`, { data: { username: userOf('writer').username, permission: 1 } });
  expect(share.status()).toBe(201);

  const patched = await writer.patch(url, { headers: MERGE, data: { parent_project_id: 0 } });
  // spec: schema Project.parent_project_id, PRJ-R13
  await expect(patched).not.toBeOK();

  const read = await owner.get(url);
  expect(read.status()).toBe(200);
  // spec: schema Project.parent_project_id, PRJ-R13
  expect((await read.json()).parent_project_id).toBe(data.dp1);
});

test('001-api-24 Người không được chia sẻ không đọc được project', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const created = await owner.post(`${API}/projects`, { data: { title: 'KB rieng' } });
  expect(created.status()).toBe(201);

  const read = await reader.get(`${API}/projects/${(await created.json()).id}`);
  // spec: PRJ-R27, AC6
  expect(read.status()).toBe(403);
  // spec: PRJ-R27, AC6
  expect(await errorCode(read)).toBe(3004);
});

test('001-api-42 Đánh dấu yêu thích tính theo từng người dùng', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const url = `${API}/projects/${data.dp1}`;

  const patched = await owner.patch(url, { headers: MERGE, data: { is_favorite: true } });
  // spec: patch-projects-read
  expect(patched.status()).toBe(200);

  const byOwner = await owner.get(url);
  expect(byOwner.status()).toBe(200);
  // spec: schema Project.is_favorite
  expect((await byOwner.json()).is_favorite).toBe(true);

  const byWriter = await writer.get(url);
  expect(byWriter.status()).toBe(200);
  // spec: schema Project.is_favorite
  expect((await byWriter.json()).is_favorite).toBe(false);
});

test('001-api-44 Sửa project bằng PUT cả object rồi PATCH từng phần', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp1}`;

  const before = await owner.get(url);
  expect(before.status()).toBe(200);

  const put = await owner.put(url, { data: { ...(await before.json()), title: 'QA Du an sua' } });
  // spec: projects-update
  expect(put.status()).toBe(200);
  const patched = await owner.patch(url, { headers: MERGE, data: { description: 'mo ta moi' } });
  // spec: patch-projects-read
  expect(patched.status()).toBe(200);

  const read = await owner.get(url);
  expect(read.status()).toBe(200);
  const project = await read.json();
  // spec: projects-update
  expect(project.title).toBe('QA Du an sua');
  // spec: patch-projects-read
  expect(project.description).toBe('mo ta moi');
  // spec: patch-projects-read (cập nhật từng phần)
  expect(project.identifier).toBe('QA');
});

test('001-api-45 Bỏ trống parent_project_id giữ nguyên cha, admin gửi 0 thì tách ra gốc', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const url = `${API}/projects/${data.dp2}`;

  const rename = await owner.patch(url, { headers: MERGE, data: { title: 'QA Con sua' } });
  // spec: patch-projects-read
  expect(rename.status()).toBe(200);
  const renamed = await owner.get(url);
  expect(renamed.status()).toBe(200);
  // spec: schema Project.parent_project_id
  expect((await renamed.json()).parent_project_id).toBe(data.dp1);

  const detach = await owner.patch(url, { headers: MERGE, data: { parent_project_id: 0 } });
  // spec: PRJ-R13, patch-projects-read
  expect(detach.status()).toBe(200);
  const detached = await owner.get(url);
  expect(detached.status()).toBe(200);
  // spec: schema Project.parent_project_id
  expect((await detached.json()).parent_project_id).toBe(0);
});
