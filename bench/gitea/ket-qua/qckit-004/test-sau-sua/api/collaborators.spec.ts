import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const REPO = '/api/v1/repos/qa_owner/qa-repo';

async function setup(res, status) {
  if (res.status() !== status) throw new Error(`Dựng dữ liệu thất bại: ${res.url()} trả ${res.status()}, cần ${status}`);
  return res;
}

async function getJson(api, path) {
  const res = await setup(await api.get(path), 200);
  return res.json();
}

async function permissionOf(api, user, repo = REPO) {
  return (await getJson(api, `${repo}/collaborators/${user}/permission`)).permission;
}

const labelNames = (issue) => (issue.labels ?? []).map((l) => l.name).sort();

test('004-api-07 Kiểm cộng tác viên và đọc đúng mức quyền', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const writerCheck = await owner.get(`${REPO}/collaborators/qa_writer`);
  // spec: GIT-R08; repoCheckCollaborator
  expect(writerCheck.status()).toBe(204);
  const readerCheck = await owner.get(`${REPO}/collaborators/qa_reader`);
  // spec: GIT-R08; repoCheckCollaborator
  expect(readerCheck.status()).toBe(204);

  const permissions = [
    await permissionOf(owner, 'qa_writer'),
    await permissionOf(owner, 'qa_reader'),
    await permissionOf(owner, 'qa_owner'),
  ];
  // spec: GIT-R08
  expect(permissions).toEqual(['write', 'read', 'owner']);
});

test('004-api-08 Owner nâng, hạ, gỡ cộng tác viên và quyền thao tác đổi theo', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const created = await (await setup(await owner.post(`${REPO}/issues`, { data: { title: 'KB G02' } }), 201)).json();
  const extra = await (await setup(await owner.post(`${REPO}/labels`, { data: { name: 'kb-y', color: '#00aabb' } }), 201)).json();
  const issuePath = `${REPO}/issues/${created.number}`;

  const denied = await reader.post(`${issuePath}/labels`, { data: { labels: [Number(data.labelId)] } });
  // spec: GIT-R03; GIT-R04
  expect(denied.ok(), `reader (read) gắn nhãn, trả ${denied.status()}`).toBe(false);
  // spec: GIT-R03; GIT-R04
  expect(labelNames(await getJson(owner, issuePath))).toEqual([]);

  const toWrite = await owner.put(`${REPO}/collaborators/qa_reader`, { data: { permission: 'write' } });
  // spec: GIT-R07
  expect(toWrite.status()).toBe(204);
  // spec: GIT-R07; GIT-R08
  expect(await permissionOf(owner, 'qa_reader')).toBe('write');

  const allowed = await reader.post(`${issuePath}/labels`, { data: { labels: [Number(data.labelId)] } });
  // spec: GIT-R04; GIT-R27; GIT-R28
  expect(allowed.status()).toBe(200);
  // spec: GIT-R04; GIT-R27; GIT-R28
  expect(labelNames(await getJson(owner, issuePath))).toContain('qa-bug');

  const toAdmin = await owner.put(`${REPO}/collaborators/qa_reader`, { data: { permission: 'admin' } });
  // spec: GIT-R07
  expect(toAdmin.status()).toBe(204);
  // spec: GIT-R07; GIT-R08
  expect(await permissionOf(owner, 'qa_reader')).toBe('admin');

  const toRead = await owner.put(`${REPO}/collaborators/qa_reader`, { data: { permission: 'read' } });
  // spec: GIT-R07
  expect(toRead.status()).toBe(204);
  // spec: GIT-R07; GIT-R08
  expect(await permissionOf(owner, 'qa_reader')).toBe('read');

  const deniedAgain = await reader.post(`${issuePath}/labels`, { data: { labels: [extra.id] } });
  // spec: GIT-R07; GIT-R03; GIT-R04
  expect(deniedAgain.ok(), `reader (hạ về read) gắn kb-y, trả ${deniedAgain.status()}`).toBe(false);
  // spec: GIT-R07; GIT-R03; GIT-R04
  expect(labelNames(await getJson(owner, issuePath))).toEqual(['qa-bug']);

  const removed = await owner.delete(`${REPO}/collaborators/qa_reader`);
  // spec: GIT-R09
  expect(removed.status()).toBe(204);
  const check = await owner.get(`${REPO}/collaborators/qa_reader`);
  // spec: GIT-R08
  expect(check.status()).toBe(404);
});

test('004-api-09 Admin sửa được cài đặt; người không phải owner không xóa được repository', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const reader = await apiAs('reader');

  const writerDelete = await writer.delete(REPO);
  // spec: GIT-R06
  expect(writerDelete.ok(), `writer xóa repository, trả ${writerDelete.status()}`).toBe(false);
  // spec: GIT-R06
  expect((await owner.get(REPO)).status()).toBe(200);

  await setup(await owner.put(`${REPO}/collaborators/qa_reader`, { data: { permission: 'admin' } }), 204);

  const edit = await reader.patch(REPO, { data: { description: 'KB G03' } });
  // spec: GIT-R06; repoEdit
  expect(edit.status()).toBe(200);
  // spec: GIT-R06; repoEdit
  expect((await getJson(owner, REPO)).description).toBe('KB G03');

  const adminDelete = await reader.delete(REPO);
  // spec: GIT-R06
  expect(adminDelete.ok(), `admin không phải owner xóa repository, trả ${adminDelete.status()}`).toBe(false);
  // spec: GIT-R06
  expect((await owner.get(REPO)).status()).toBe(200);

  const ownerDelete = await owner.delete(REPO);
  // spec: GIT-R01; repoDelete
  expect(ownerDelete.status()).toBe(204);
});

test('004-api-10 Người không phải owner không chuyển được repository', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const reader = await apiAs('reader');

  const raise = await owner.put(`${REPO}/collaborators/qa_reader`, { data: { permission: 'admin' } });
  // spec: GIT-R07
  expect(raise.status()).toBe(204);
  // spec: GIT-R08
  expect(await permissionOf(owner, 'qa_reader')).toBe('admin');

  const byAdmin = await reader.post(`${REPO}/transfer`, { data: { new_owner: 'qa_writer' } });
  // spec: GIT-R06; repoTransfer
  expect(byAdmin.ok(), `admin chuyển repository, trả ${byAdmin.status()}`).toBe(false);
  const byWriter = await writer.post(`${REPO}/transfer`, { data: { new_owner: 'qa_writer' } });
  // spec: GIT-R06; repoTransfer
  expect(byWriter.ok(), `writer chuyển repository, trả ${byWriter.status()}`).toBe(false);

  const repo = await owner.get(REPO);
  // spec: GIT-R06
  expect(repo.status()).toBe(200);
  // spec: GIT-R06
  expect((await repo.json()).owner.login).toBe('qa_owner');
});

test('004-api-35 Owner thêm cộng tác viên mới với quyền read, write, admin', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  await setup(await owner.post('/api/v1/user/repos', { data: { name: 'kb-add', private: true } }), 201);
  await setup(await owner.post('/api/v1/user/repos', { data: { name: 'kb-add2', private: true } }), 201);
  const add = '/api/v1/repos/qa_owner/kb-add';
  const add2 = '/api/v1/repos/qa_owner/kb-add2';

  const before = [
    (await owner.get(`${add}/collaborators/qa_reader`)).status(),
    (await owner.get(`${add}/collaborators/qa_writer`)).status(),
    (await owner.get(`${add2}/collaborators/qa_reader`)).status(),
  ];
  // spec: GIT-R08
  expect(before).toEqual([404, 404, 404]);

  const puts = [
    (await owner.put(`${add}/collaborators/qa_reader`, { data: { permission: 'read' } })).status(),
    (await owner.put(`${add}/collaborators/qa_writer`, { data: { permission: 'admin' } })).status(),
    (await owner.put(`${add2}/collaborators/qa_reader`, { data: { permission: 'write' } })).status(),
  ];
  // spec: GIT-R02; GIT-R07
  expect(puts).toEqual([204, 204, 204]);

  const after = [
    (await owner.get(`${add}/collaborators/qa_reader`)).status(),
    (await owner.get(`${add}/collaborators/qa_writer`)).status(),
    (await owner.get(`${add2}/collaborators/qa_reader`)).status(),
  ];
  // spec: GIT-R02; GIT-R07; GIT-R08
  expect(after).toEqual([204, 204, 204]);
  const permissions = [
    await permissionOf(owner, 'qa_reader', add),
    await permissionOf(owner, 'qa_writer', add),
    await permissionOf(owner, 'qa_reader', add2),
  ];
  // spec: GIT-R02; GIT-R07; GIT-R08
  expect(permissions).toEqual(['read', 'admin', 'write']);
});
