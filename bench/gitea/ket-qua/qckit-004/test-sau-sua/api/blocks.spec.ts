import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const REPO = '/api/v1/repos/qa_owner/qa-repo';

async function setup(res, status) {
  if (res.status() !== status) throw new Error(`Dựng dữ liệu thất bại: ${res.url()} trả ${res.status()}, cần ${status}`);
  return res;
}

async function issueTitles(api) {
  const res = await setup(await api.get(`${REPO}/issues?state=all`), 200);
  return ((await res.json()) ?? []).map((i) => i.title);
}

async function commentBodies(api, number) {
  const res = await setup(await api.get(`${REPO}/issues/${number}/comments`), 200);
  return ((await res.json()) ?? []).map((c) => c.body);
}

test('004-api-32 Chặn người dùng gỡ họ khỏi cộng tác viên ở mọi repository của người chặn và chặn tạo issue, bình luận', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  await setup(await owner.post('/api/v1/user/repos', { data: { name: 'kb-repo2', private: true, auto_init: true } }), 201);
  const repo2 = '/api/v1/repos/qa_owner/kb-repo2';
  await setup(await owner.put(`${repo2}/collaborators/qa_reader`, { data: { permission: 'read' } }), 204);

  const before = [
    (await owner.get(`${REPO}/collaborators/qa_reader`)).status(),
    (await owner.get(`${repo2}/collaborators/qa_reader`)).status(),
  ];
  // spec: GIT-R08
  expect(before).toEqual([204, 204]);

  const block = await owner.put('/api/v1/user/blocks/qa_reader');
  // spec: userBlockUser
  expect(block.status()).toBe(204);

  const after = [
    (await owner.get(`${REPO}/collaborators/qa_reader`)).status(),
    (await owner.get(`${repo2}/collaborators/qa_reader`)).status(),
  ];
  // spec: GIT-R12; GIT-R08
  expect(after).toEqual([404, 404]);

  const issue = await reader.post(`${REPO}/issues`, { data: { title: 'KB blocked' } });
  // spec: GIT-R11
  expect(issue.ok(), `người bị chặn tạo issue, trả ${issue.status()}`).toBe(false);
  const comment = await reader.post(`${REPO}/issues/${data.issueOpenNumber}/comments`, { data: { body: 'KB blocked' } });
  // spec: GIT-R11
  expect(comment.ok(), `người bị chặn bình luận, trả ${comment.status()}`).toBe(false);
  // spec: GIT-R11
  expect(await issueTitles(owner)).not.toContain('KB blocked');
  // spec: GIT-R11
  expect(await commentBodies(owner, data.issueOpenNumber)).not.toContain('KB blocked');
});

test('004-api-33 Trên repository công khai, người bị chặn vẫn không mở issue và không bình luận được', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const writer = await apiAs('writer');
  await setup(await owner.patch(REPO, { data: { private: false } }), 200);
  const own = (await (await setup(await reader.post(`${REPO}/issues`, { data: { title: 'KB cua reader' } }), 201)).json()).number;
  await setup(await owner.put('/api/v1/user/blocks/qa_reader'), 204);

  const issue = await reader.post(`${REPO}/issues`, { data: { title: 'KB sau chan' } });
  // spec: GIT-R11
  expect(issue.ok(), `người bị chặn tạo issue, trả ${issue.status()}`).toBe(false);
  const onOpen = await reader.post(`${REPO}/issues/${data.issueOpenNumber}/comments`, { data: { body: 'KB sau chan' } });
  // spec: GIT-R11
  expect(onOpen.ok(), `người bị chặn bình luận issue của owner, trả ${onOpen.status()}`).toBe(false);
  const onOwn = await reader.post(`${REPO}/issues/${own}/comments`, { data: { body: 'KB sau chan' } });
  // spec: GIT-R11
  expect(onOwn.ok(), `người bị chặn bình luận issue của mình, trả ${onOwn.status()}`).toBe(false);
  // spec: GIT-R11
  expect(await issueTitles(owner)).not.toContain('KB sau chan');
  // spec: GIT-R11
  expect(await commentBodies(owner, data.issueOpenNumber)).not.toContain('KB sau chan');
  // spec: GIT-R11
  expect(await commentBodies(owner, own)).not.toContain('KB sau chan');

  const control = await writer.post(`${REPO}/issues`, { data: { title: 'KB doi chung' } });
  // spec: GIT-R05; GIT-R13
  expect(control.status()).toBe(201);
});
