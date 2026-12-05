import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const REPO = '/api/v1/repos/qa_owner/qa-repo';

async function setup(res, status) {
  if (res.status() !== status) throw new Error(`Dựng dữ liệu thất bại: ${res.url()} trả ${res.status()}, cần ${status}`);
  return res;
}

async function createIssue(api, title) {
  const res = await setup(await api.post(`${REPO}/issues`, { data: { title } }), 201);
  return (await res.json()).number;
}

async function stateOf(api, number) {
  const res = await setup(await api.get(`${REPO}/issues/${number}`), 200);
  return (await res.json()).state;
}

async function notInState(api, issues, state) {
  const states = await Promise.all(issues.map(async (i) => ({ keyword: i.keyword, state: await stateOf(api, i.number) })));
  return states.filter((s) => s.state !== state).map((s) => s.keyword);
}

function commit(api, file, data) {
  return api.post(`${REPO}/contents/${file}`, { data: { content: 'S0IK', ...data } });
}

test('004-api-28 Mỗi từ khóa đóng trong commit trên nhánh mặc định đóng issue', async () => {
  // assumption: commit tạo qua API contents được coi là đẩy lên nhánh chính (Q-19)
  test.setTimeout(120_000);
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const keywords = ['close', 'closes', 'closed', 'fix', 'fixes', 'fixed', 'resolve', 'resolves', 'resolved'];
  const issues: { keyword: string; number: number }[] = [];
  for (const keyword of keywords) {
    issues.push({ keyword, number: await createIssue(owner, `KB close ${keyword}`) });
  }

  const statuses: string[] = [];
  for (const issue of issues) {
    const res = await commit(writer, `kb-close-${issue.keyword}.txt`, {
      branch: data.defaultBranch,
      message: `${issue.keyword} #${issue.number}`,
    });
    statuses.push(`${issue.keyword}: ${res.status()}`);
  }
  // spec: repoCreateFile
  expect(statuses).toEqual(keywords.map((keyword) => `${keyword}: 201`));

  // spec: GIT-R20
  await expect
    .poll(() => notInState(owner, issues, 'closed'), { message: 'từ khóa không đóng issue', timeout: 30_000 })
    .toEqual([]);
});

test('004-api-29 Mỗi từ khóa reopen trong commit trên nhánh mặc định mở lại issue', async () => {
  // assumption: commit tạo qua API contents được coi là đẩy lên nhánh chính (Q-19)
  test.setTimeout(90_000);
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const keywords = ['reopen', 'reopens', 'reopened'];
  const issues: { keyword: string; number: number }[] = [];
  for (const keyword of keywords) {
    const number = await createIssue(owner, `KB ${keyword}`);
    await setup(await owner.patch(`${REPO}/issues/${number}`, { data: { state: 'closed' } }), 201);
    issues.push({ keyword, number });
  }

  for (const issue of issues) {
    await setup(
      await commit(writer, `kb-${issue.keyword}.txt`, { branch: data.defaultBranch, message: `${issue.keyword} #${issue.number}` }),
      201,
    );
  }

  // spec: GIT-R20
  await expect
    .poll(() => notInState(owner, issues, 'open'), { message: 'từ khóa không mở lại issue', timeout: 30_000 })
    .toEqual([]);
});

test('004-api-30 Commit trên nhánh khác mặc định, hoặc không có từ khóa, không đóng issue', async () => {
  // assumption: commit qua API được coi là đẩy lên nhánh chính (Q-19); không có từ khóa thì không đóng là suy ngược từ GIT-R20
  test.setTimeout(90_000);
  const data = await seedApp();
  const owner = await apiAs('owner');
  const writer = await apiAs('writer');
  const n = await createIssue(owner, 'KB nhanh khac');
  const m = await createIssue(owner, 'KB khong tu khoa');
  const c = await createIssue(owner, 'KB doi chung');

  const other = await commit(writer, 'kb-g19.txt', { branch: data.defaultBranch, new_branch: 'kb-g19', message: `closes #${n}` });
  // spec: repoCreateFile
  expect(other.status()).toBe(201);
  const branch = await owner.get(`${REPO}/branches/kb-g19`);
  // spec: repoGetBranch; CreateFileOptions.new_branch
  expect(branch.status()).toBe(200);
  const noKeyword = await commit(writer, 'kb-g19-nokw.txt', { branch: data.defaultBranch, message: `xem #${m}` });
  // spec: repoCreateFile
  expect(noKeyword.status()).toBe(201);
  const control = await commit(writer, 'kb-g19-ctl.txt', { branch: data.defaultBranch, message: `closes #${c}` });
  // spec: repoCreateFile
  expect(control.status()).toBe(201);

  // spec: GIT-R20
  await expect.poll(() => stateOf(owner, c), { message: 'issue đối chứng chưa đóng', timeout: 30_000 }).toBe('closed');
  // spec: GIT-R21
  expect(await stateOf(owner, n)).toBe('open');
  // spec: AC9; GIT-R20 (suy ngược)
  expect(await stateOf(owner, m)).toBe('open');
});
