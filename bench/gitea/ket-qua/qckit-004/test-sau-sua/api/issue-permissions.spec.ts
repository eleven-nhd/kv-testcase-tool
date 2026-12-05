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

async function createIssue(api, data) {
  const res = await setup(await api.post(`${REPO}/issues`, { data }), 201);
  return res.json();
}

async function createLabel(api, name) {
  const res = await setup(await api.post(`${REPO}/labels`, { data: { name, color: '#00aabb' } }), 201);
  return res.json();
}

const labelNames = (issue) => (issue.labels ?? []).map((l) => l.name).sort();
const logins = (users) => (users ?? []).map((u) => u.login);

test('004-api-01 Reader không gắn, thay, gỡ nhãn và không đóng issue của người khác', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const extra = await createLabel(owner, 'kb-x');
  const reader = await apiAs('reader');
  const issuePath = `${REPO}/issues/${data.issueOpenNumber}`;

  const attempts = [
    ['POST labels theo id', await reader.post(`${issuePath}/labels`, { data: { labels: [extra.id] } })],
    ['POST labels theo tên', await reader.post(`${issuePath}/labels`, { data: { labels: ['kb-x'] } })],
    ['PUT labels rỗng', await reader.put(`${issuePath}/labels`, { data: { labels: [] } })],
    ['DELETE một nhãn', await reader.delete(`${issuePath}/labels/${data.labelId}`)],
    ['DELETE mọi nhãn', await reader.delete(`${issuePath}/labels`)],
    ['PATCH đóng issue', await reader.patch(issuePath, { data: { state: 'closed' } })],
  ] as const;
  const accepted = attempts.filter(([, res]) => res.ok()).map(([name, res]) => `${name}: ${res.status()}`);

  // spec: GIT-R03; GIT-R04; AC1
  expect(accepted, 'các request của reader được chấp nhận').toEqual([]);
  const issue = await getIssue(owner, data.issueOpenNumber);
  // spec: GIT-R03; GIT-R04
  expect(issue.state).toBe('open');
  // spec: GIT-R03; GIT-R04
  expect(labelNames(issue)).toEqual(['qa-bug']);
});

test('004-api-02 Reader xem issue, tạo issue và bình luận trên repository riêng tư', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');

  const view = await reader.get(`${REPO}/issues/${data.issueOpenNumber}`);
  // spec: GIT-R03; issueGetIssue
  expect(view.status()).toBe(200);
  // spec: GIT-R03; issueGetIssue
  expect((await view.json()).title).toBe('QA issue open');

  const created = await reader.post(`${REPO}/issues`, { data: { title: 'KB G05' } });
  // spec: GIT-R03; GIT-R05; GIT-R13
  expect(created.status()).toBe(201);
  const number = (await created.json()).number;

  const comment = await reader.post(`${REPO}/issues/${data.issueOpenNumber}/comments`, { data: { body: 'KB binh luan' } });
  // spec: AC1; GIT-R05; issueCreateComment
  expect(comment.status()).toBe(201);

  const issue = await getIssue(owner, number);
  // spec: GIT-R13; schema Issue (user)
  expect({ title: issue.title, state: issue.state, author: issue.user.login }).toEqual({ title: 'KB G05', state: 'open', author: 'qa_reader' });

  const comments = await (await setup(await owner.get(`${REPO}/issues/${data.issueOpenNumber}/comments`), 200)).json();
  // spec: AC1; GIT-R05; issueGetComments
  expect(comments.map((c) => c.body)).toContain('KB binh luan');
});

test('004-api-03 Reader không gán được người và không gắn được nhãn khi tạo issue', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const issuePath = `${REPO}/issues/${data.issueOpenNumber}`;

  await reader.patch(issuePath, { data: { assignees: ['qa_writer'] } });
  const afterReader = await getIssue(owner, data.issueOpenNumber);
  // spec: GIT-R03; GIT-R04
  expect(logins(afterReader.assignees)).toEqual([]);

  await setup(await owner.patch(issuePath, { data: { assignees: ['qa_writer'] } }), 201);
  const afterOwner = await getIssue(owner, data.issueOpenNumber);
  // spec: GIT-R01; GIT-R04; GIT-R10
  expect(logins(afterOwner.assignees)).toContain('qa_writer');

  const attempt = await reader.post(`${REPO}/issues`, { data: { title: 'KB reader label', labels: [Number(data.labelId)] } });
  const made = (await listIssues(owner)).filter((i) => i.title === 'KB reader label');
  // spec: GIT-R03; GIT-R04 (bị từ chối thì không có issue; được tạo thì có đúng một)
  expect(made.length).toBe(attempt.ok() ? 1 : 0);
  // spec: GIT-R03; GIT-R04
  expect(made.flatMap(labelNames)).not.toContain('qa-bug');

  const control = await owner.post(`${REPO}/issues`, { data: { title: 'KB owner label', labels: [Number(data.labelId)] } });
  // spec: GIT-R01; GIT-R13; issueCreateIssue
  expect(control.status()).toBe(201);
  const controlIssue = await getIssue(owner, (await control.json()).number);
  // spec: GIT-R01; GIT-R13; issueCreateIssue
  expect(labelNames(controlIssue)).toContain('qa-bug');
});

test('004-api-04 Writer gắn nhãn, gán người và đóng issue, kể cả issue của owner', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const created = await createIssue(writer, { title: 'KB G07' });
  const issuePath = `${REPO}/issues/${created.number}`;

  const labelled = await writer.post(`${issuePath}/labels`, { data: { labels: [Number(data.labelId)] } });
  // spec: GIT-R04; GIT-R28
  expect(labelled.status()).toBe(200);
  const assigned = await writer.patch(issuePath, { data: { assignees: ['qa_writer'] } });
  // spec: issueEditIssue
  expect(assigned.status()).toBe(201);
  const closed = await writer.patch(issuePath, { data: { state: 'closed' } });
  // spec: issueEditIssue
  expect(closed.status()).toBe(201);
  const closedOther = await writer.patch(`${REPO}/issues/${data.issueOpenNumber}`, { data: { state: 'closed' } });
  // spec: issueEditIssue
  expect(closedOther.status()).toBe(201);

  const issue = await getIssue(owner, created.number);
  // spec: GIT-R04; GIT-R10
  expect(labelNames(issue)).toContain('qa-bug');
  // spec: GIT-R04; GIT-R10
  expect(logins(issue.assignees)).toContain('qa_writer');
  // spec: GIT-R04
  expect(issue.state).toBe('closed');
  const other = await getIssue(owner, data.issueOpenNumber);
  // spec: GIT-R04
  expect(other.state).toBe('closed');
});

test('004-api-05 Danh sách assignees chỉ gồm người có quyền ghi và đổi theo mức quyền', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  const first = await owner.get(`${REPO}/assignees`);
  // spec: GIT-R10; GIT-R01
  expect(first.status()).toBe(200);
  const initial = logins(await first.json());
  // spec: GIT-R10; GIT-R01
  expect(initial).toEqual(expect.arrayContaining(['qa_writer', 'qa_owner']));
  // spec: GIT-R10
  expect(initial).not.toContain('qa_reader');

  await setup(await owner.put(`${REPO}/collaborators/qa_reader`, { data: { permission: 'write' } }), 204);
  const raised = logins(await (await setup(await owner.get(`${REPO}/assignees`), 200)).json());
  // spec: GIT-R07; GIT-R10
  expect(raised).toContain('qa_reader');

  await setup(await owner.put(`${REPO}/collaborators/qa_reader`, { data: { permission: 'read' } }), 204);
  const lowered = logins(await (await setup(await owner.get(`${REPO}/assignees`), 200)).json());
  // spec: GIT-R07; GIT-R10
  expect(lowered).not.toContain('qa_reader');

  await setup(await owner.delete(`${REPO}/collaborators/qa_writer`), 204);
  const removed = logins(await (await setup(await owner.get(`${REPO}/assignees`), 200)).json());
  // spec: GIT-R09; GIT-R10
  expect(removed).not.toContain('qa_writer');
});

test('004-api-06 Không gán được người chỉ có quyền Read vào issue', async () => {
  // assumption: người không có quyền ghi không gán được qua PATCH là suy từ AC2 và GIT-R10
  await seedApp();
  const owner = await apiAs('owner');
  const created = await createIssue(owner, { title: 'KB assign reader' });
  const issuePath = `${REPO}/issues/${created.number}`;

  await owner.patch(issuePath, { data: { assignees: ['qa_reader'] } });
  const first = await getIssue(owner, created.number);
  // spec: AC2; GIT-R10
  expect(logins(first.assignees)).not.toContain('qa_reader');

  const control = await owner.patch(issuePath, { data: { assignees: ['qa_writer'] } });
  // spec: GIT-R10; issueEditIssue
  expect(control.status()).toBe(201);
  const second = await getIssue(owner, created.number);
  // spec: GIT-R10; issueEditIssue
  expect(logins(second.assignees)).toContain('qa_writer');
});
