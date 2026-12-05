import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const REPO = '/api/v1/repos/qa_owner/qa-repo';

async function setup(res, status) {
  if (res.status() !== status) throw new Error(`Dựng dữ liệu thất bại: ${res.url()} trả ${res.status()}, cần ${status}`);
  return res;
}

async function createMilestone(api, title) {
  const res = await setup(await api.post(`${REPO}/milestones`, { data: { title } }), 201);
  return res.json();
}

async function createIssue(api, data) {
  const res = await setup(await api.post(`${REPO}/issues`, { data }), 201);
  return res.json();
}

async function patchIssue(api, number, data) {
  await setup(await api.patch(`${REPO}/issues/${number}`, { data }), 201);
}

async function counts(api, id) {
  const res = await setup(await api.get(`${REPO}/milestones/${id}`), 200);
  const milestone = await res.json();
  return { open: milestone.open_issues, closed: milestone.closed_issues };
}

async function listMilestones(api, query = '') {
  const res = await setup(await api.get(`${REPO}/milestones${query}`), 200);
  return (await res.json()) ?? [];
}

async function titles(api, query = '') {
  return (await listMilestones(api, query)).map((m) => m.title).sort();
}

test('004-api-24 Milestone đếm đúng issue mở và đóng khi đóng, mở lại, chuyển milestone', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const m2 = await createMilestone(owner, 'KB m2');
  const m3 = await createMilestone(owner, 'KB m3');
  const i1 = (await createIssue(owner, { title: 'KB i1', milestone: m2.id })).number;
  const i2 = (await createIssue(owner, { title: 'KB i2', milestone: m2.id })).number;
  const i3 = (await createIssue(owner, { title: 'KB i3', milestone: m2.id })).number;

  // spec: GIT-R34
  expect(await counts(owner, m2.id)).toEqual({ open: 3, closed: 0 });
  await patchIssue(owner, i1, { state: 'closed' });
  // spec: GIT-R34
  expect(await counts(owner, m2.id)).toEqual({ open: 2, closed: 1 });
  await patchIssue(owner, i1, { state: 'open' });
  // spec: GIT-R34
  expect(await counts(owner, m2.id)).toEqual({ open: 3, closed: 0 });
  await patchIssue(owner, i1, { state: 'closed' });
  await patchIssue(owner, i2, { state: 'closed' });
  // spec: GIT-R34
  expect(await counts(owner, m2.id)).toEqual({ open: 1, closed: 2 });
  await patchIssue(owner, i3, { milestone: m3.id });
  // spec: GIT-R34
  expect(await counts(owner, m2.id)).toEqual({ open: 0, closed: 2 });
  // spec: GIT-R34
  expect(await counts(owner, m3.id)).toEqual({ open: 1, closed: 0 });
});

test('004-api-25 Danh sách milestone mặc định chỉ gồm milestone mở', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const m2 = await createMilestone(owner, 'KB m2');

  const close = await owner.patch(`${REPO}/milestones/${m2.id}`, { data: { state: 'closed' } });
  // spec: GIT-R33; issueEditMilestone
  expect(close.status()).toBe(200);
  // spec: GIT-R33; issueEditMilestone
  expect((await close.json()).state).toBe('closed');

  // spec: GIT-R33
  expect(await titles(owner)).toEqual(['qa-m1']);
  // spec: GIT-R33
  expect(await titles(owner, '?state=open')).toEqual(['qa-m1']);
  // spec: GIT-R33
  expect(await titles(owner, '?state=closed')).toEqual(['KB m2']);
  // spec: GIT-R33
  expect(await titles(owner, '?state=all')).toEqual(['KB m2', 'qa-m1']);

  await setup(await owner.patch(`${REPO}/milestones/${m2.id}`, { data: { state: 'open' } }), 200);
  // spec: GIT-R33
  expect(await titles(owner)).toEqual(['KB m2', 'qa-m1']);
});

test('004-api-26 Đọc milestone theo id trước, không có thì theo tên', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const m2 = await createMilestone(owner, 'KB m2');
  await createMilestone(owner, String(data.milestoneId));
  const u = await createMilestone(owner, '987654');

  const byId = await owner.get(`${REPO}/milestones/${m2.id}`);
  // spec: GIT-R35
  expect(byId.status()).toBe(200);
  // spec: GIT-R35
  expect((await byId.json()).id).toBe(m2.id);
  const byName = await owner.get(`${REPO}/milestones/KB%20m2`);
  // spec: GIT-R35
  expect(byName.status()).toBe(200);
  // spec: GIT-R35
  expect((await byName.json()).id).toBe(m2.id);

  const idFirst = await (await setup(await owner.get(`${REPO}/milestones/${data.milestoneId}`), 200)).json();
  // spec: GIT-R35
  expect(idFirst.title).toBe('qa-m1');
  const fallback = await owner.get(`${REPO}/milestones/987654`);
  // spec: GIT-R35
  expect(fallback.status()).toBe(200);
  // spec: GIT-R35
  expect((await fallback.json()).id).toBe(u.id);
  const missing = await owner.get(`${REPO}/milestones/kb-khong-co`);
  // spec: GIT-R35; issueGetMilestone
  expect(missing.status()).toBe(404);
});

test('004-api-27 Xóa milestone theo tên và theo id, id được tìm trước', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const m2 = await createMilestone(owner, 'KB m2');
  const m4 = await createMilestone(owner, 'KB m4');
  const numeric = await createMilestone(owner, String(data.milestoneId));

  const byName = await owner.delete(`${REPO}/milestones/KB%20m2`);
  // spec: GIT-R35; issueDeleteMilestone
  expect(byName.status()).toBe(204);
  const gone = await owner.get(`${REPO}/milestones/${m2.id}`);
  // spec: GIT-R35; issueGetMilestone
  expect(gone.status()).toBe(404);
  const byId = await owner.delete(`${REPO}/milestones/${m4.id}`);
  // spec: GIT-R35; issueDeleteMilestone
  expect(byId.status()).toBe(204);
  const idFirst = await owner.delete(`${REPO}/milestones/${data.milestoneId}`);
  // spec: GIT-R35; issueDeleteMilestone
  expect(idFirst.status()).toBe(204);

  const remaining = await listMilestones(owner, '?state=all');
  // spec: GIT-R35
  expect(remaining.map((m) => m.id)).toEqual([numeric.id]);
});
