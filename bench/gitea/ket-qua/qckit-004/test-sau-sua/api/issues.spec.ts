import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const REPO = '/api/v1/repos/qa_owner/qa-repo';

async function setup(res, status) {
  if (res.status() !== status) throw new Error(`Dựng dữ liệu thất bại: ${res.url()} trả ${res.status()}, cần ${status}`);
  return res;
}

async function getIssue(api, number) {
  const res = await setup(await api.get(`${REPO}/issues/${number}`), 200);
  return res.json();
}

async function listIssues(api) {
  const res = await setup(await api.get(`${REPO}/issues?state=all`), 200);
  return res.json();
}

async function createIssue(api, data, repo = REPO) {
  const res = await setup(await api.post(`${repo}/issues`, { data }), 201);
  return res.json();
}

async function pinnedNumbers(api) {
  const res = await setup(await api.get(`${REPO}/issues/pinned`), 200);
  return ((await res.json()) ?? []).map((i) => i.number).sort((a, b) => a - b);
}

test('004-api-11 Tạo issue thiếu title bị từ chối', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const count = (await listIssues(owner)).length;

  const missing = await owner.post(`${REPO}/issues`, { data: { body: 'khong co title' } });
  // spec: GIT-R13
  expect(missing.ok(), `tạo issue thiếu title, trả ${missing.status()}`).toBe(false);
  // spec: GIT-R13
  expect((await listIssues(owner)).length).toBe(count);

  const created = await owner.post(`${REPO}/issues`, { data: { title: 'KB G08' } });
  // spec: GIT-R13; issueCreateIssue
  expect(created.status()).toBe(201);
  const issue = await created.json();
  // spec: GIT-R13; issueCreateIssue
  expect({ state: issue.state, title: issue.title }).toEqual({ state: 'open', title: 'KB G08' });
});

test('004-api-12 content_version không khớp bị từ chối 409', async () => {
  // assumption: 409 lấy theo GIT-R14, danh sách responses của issueEditIssue không liệt kê (Q-03)
  await seedApp();
  const owner = await apiAs('owner');
  const created = await createIssue(owner, { title: 'KB lock', body: 'goc' });
  const issuePath = `${REPO}/issues/${created.number}`;
  const version = (await getIssue(owner, created.number)).content_version;
  if (typeof version !== 'number') throw new Error('Dựng dữ liệu thất bại: issue không có content_version');

  const first = await owner.patch(issuePath, { data: { body: 'lan 1', content_version: version } });
  // spec: issueEditIssue
  expect(first.status()).toBe(201);

  const stale = await owner.patch(issuePath, { data: { body: 'lan 2', content_version: version } });
  // spec: GIT-R14
  expect(stale.status()).toBe(409);
  const afterStale = await getIssue(owner, created.number);
  // spec: GIT-R14
  expect(afterStale.body).toBe('lan 1');

  const current = afterStale.content_version;
  if (typeof current !== 'number') throw new Error('Dựng dữ liệu thất bại: issue không có content_version');
  const future = await owner.patch(issuePath, { data: { body: 'tuong lai', content_version: current + 5 } });
  // spec: GIT-R14
  expect(future.status()).toBe(409);
  // spec: GIT-R14
  expect((await getIssue(owner, created.number)).body).toBe('lan 1');

  const last = await owner.patch(issuePath, { data: { body: 'lan 3', content_version: current } });
  // spec: GIT-R14; issueEditIssue
  expect(last.status()).toBe(201);
  // spec: GIT-R14; issueEditIssue
  expect((await getIssue(owner, created.number)).body).toBe('lan 3');
});

test('004-api-13 Hạn issue chỉ tính ngày và xóa được bằng null', async () => {
  // assumption: 01:00Z và 10:00Z rơi cùng một ngày theo múi giờ server dùng để cắt ngày (Q-14)
  const data = await seedApp();
  const owner = await apiAs('owner');
  const deadline = `${REPO}/issues/${data.issueOpenNumber}/deadline`;

  const early = await owner.post(deadline, { data: { due_date: '2027-03-15T01:00:00Z' } });
  // spec: issueEditIssueDeadline
  expect(early.status()).toBe(201);
  const d1 = (await getIssue(owner, data.issueOpenNumber)).due_date;

  const late = await owner.post(deadline, { data: { due_date: '2027-03-15T10:00:00Z' } });
  // spec: issueEditIssueDeadline
  expect(late.status()).toBe(201);
  const d2 = (await getIssue(owner, data.issueOpenNumber)).due_date;

  // spec: GIT-R15
  expect(String(d1).slice(0, 10)).toBe('2027-03-15');
  // spec: GIT-R15
  expect(String(d2).slice(0, 10)).toBe('2027-03-15');
  // spec: GIT-R15
  expect(d2).toBe(d1);

  await owner.post(deadline, { data: { due_date: null } });
  const cleared = await getIssue(owner, data.issueOpenNumber);
  // spec: GIT-R15
  expect(cleared.due_date ?? null).toBeNull();
});

test('004-api-34 Ghim tối đa 3 issue mỗi repository', async () => {
  // assumption: môi trường đo giữ giới hạn ghim mặc định 3 (Q-20)
  await seedApp();
  const owner = await apiAs('owner');
  const p1 = (await createIssue(owner, { title: 'KB p1' })).number;
  const p2 = (await createIssue(owner, { title: 'KB p2' })).number;
  const p3 = (await createIssue(owner, { title: 'KB p3' })).number;
  const p4 = (await createIssue(owner, { title: 'KB p4' })).number;
  await setup(await owner.post('/api/v1/user/repos', { data: { name: 'kb-repo2', private: true } }), 201);
  const repo2 = '/api/v1/repos/qa_owner/kb-repo2';
  const other = (await createIssue(owner, { title: 'KB repo2 issue' }, repo2)).number;
  const pin = (number) => owner.post(`${REPO}/issues/${number}/pin`);

  const firstThree = [(await pin(p1)).status(), (await pin(p2)).status(), (await pin(p3)).status()];
  // spec: GIT-R24; pinIssue
  expect(firstThree).toEqual([204, 204, 204]);

  const fourth = await pin(p4);
  // spec: GIT-R24
  expect(fourth.ok(), `ghim issue thứ tư, trả ${fourth.status()}`).toBe(false);
  // spec: GIT-R24; repoListPinnedIssues
  expect(await pinnedNumbers(owner)).toEqual([p1, p2, p3]);

  const elsewhere = await owner.post(`${repo2}/issues/${other}/pin`);
  // spec: GIT-R24; pinIssue
  expect(elsewhere.status()).toBe(204);

  const unpin = await owner.delete(`${REPO}/issues/${p1}/pin`);
  // spec: GIT-R24; unpinIssue
  expect(unpin.status()).toBe(204);
  const repin = await pin(p4);
  // spec: GIT-R24; pinIssue
  expect(repin.status()).toBe(204);
  // spec: GIT-R24; repoListPinnedIssues
  expect(await pinnedNumbers(owner)).toEqual([p2, p3, p4]);
});
