import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const REPO = '/api/v1/repos/qa_owner/qa-repo';

async function setup(res, status) {
  if (res.status() !== status) throw new Error(`Dựng dữ liệu thất bại: ${res.url()} trả ${res.status()}, cần ${status}`);
  return res;
}

async function createIssue(api, data) {
  const res = await setup(await api.post(`${REPO}/issues`, { data }), 201);
  return (await res.json()).number;
}

async function referrers(api, number) {
  const res = await setup(await api.get(`${REPO}/issues/${number}/timeline`), 200);
  return ((await res.json()) ?? []).map((entry) => entry.ref_issue?.number).filter(Boolean);
}

test('004-api-31 Tham chiếu #số trong bình luận và trong nội dung issue để lại ghi chú ở issue được nhắc', async () => {
  // assumption: ghi chú tham chiếu đọc được qua timeline ở trường ref_issue; GIT-R22 không nói cách biểu diễn trên API
  await seedApp();
  const owner = await apiAs('owner');
  const reader = await apiAs('reader');
  const t1 = await createIssue(owner, { title: 'KB T1' });
  const t2 = await createIssue(owner, { title: 'KB T2' });
  const s1 = await createIssue(owner, { title: 'KB S1' });

  await setup(await reader.post(`${REPO}/issues/${s1}/comments`, { data: { body: `lien quan #${t1}` } }), 201);
  const s2 = await createIssue(owner, { title: 'KB S2', body: `xem #${t2}` });

  // spec: GIT-R22; issueGetCommentsAndTimeline
  await expect.poll(() => referrers(owner, t1), { message: 'timeline T1', timeout: 15_000 }).toContain(s1);
  // spec: GIT-R22; issueGetCommentsAndTimeline
  await expect.poll(() => referrers(owner, t2), { message: 'timeline T2', timeout: 15_000 }).toContain(s2);
});
