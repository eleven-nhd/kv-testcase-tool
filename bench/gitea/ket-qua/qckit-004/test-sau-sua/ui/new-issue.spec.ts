import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

const REPO = '/api/v1/repos/qa_owner/qa-repo';
const NEW_ISSUE = '/qa_owner/qa-repo/issues/new';
const ISSUE_URL = /\/qa_owner\/qa-repo\/issues\/\d+$/;

async function listIssues(api) {
  const res = await api.get(`${REPO}/issues?state=all`);
  if (res.status() !== 200) throw new Error(`Đọc danh sách issue thất bại: ${res.status()}`);
  return res.json();
}

// Đếm request ghi và request điều hướng còn dang dở, để chờ xong rồi mới đọc API.
function trackRequests(page) {
  const pending = new Set();
  page.on('request', (r) => {
    if (r.method() !== 'GET' || r.isNavigationRequest()) pending.add(r);
  });
  page.on('requestfinished', (r) => pending.delete(r));
  page.on('requestfailed', (r) => pending.delete(r));
  return () => pending.size;
}

test('004-ui-03 Trang New Issue điền sẵn title và body từ URL, kể cả ký tự đặc biệt', async ({ page }) => {
  await seedApp();
  const owner = await apiAs('owner');
  await loginUi(page, 'owner');
  const title = 'KB Dien San & 50% #x';
  const body = 'KB Noi Dung: tiếng Việt a=b&c';

  await page.goto(`${NEW_ISSUE}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`);
  // spec: GIT-R23
  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue(title);
  // spec: GIT-R23
  await expect(page.getByRole('textbox', { name: 'Leave a comment' })).toHaveValue(body);

  await page.getByRole('button', { name: 'Create Issue' }).click();
  await page.waitForURL(ISSUE_URL);

  const made = (await listIssues(owner)).filter((i) => i.title === title);
  // spec: GIT-R23; GIT-R13
  expect(made.map((i) => ({ title: i.title, body: i.body }))).toEqual([{ title, body }]);
});

test('004-ui-04 Giao diện không tạo issue khi thiếu title', async ({ page }) => {
  // assumption: GIT-R13 nói về API; kỳ vọng cho giao diện dựa vào AC4
  await seedApp();
  const owner = await apiAs('owner');
  const count = (await listIssues(owner)).length;
  await loginUi(page, 'owner');
  await page.goto(NEW_ISSUE);
  const titleBox = page.getByRole('textbox', { name: 'Title', exact: true });
  const create = page.getByRole('button', { name: 'Create Issue' });
  await titleBox.fill('');
  await page.getByRole('textbox', { name: 'Leave a comment' }).fill('KB khong title');
  await create.waitFor();

  const pending = trackRequests(page);
  if (await create.isEnabled()) await create.click();
  await page.waitForLoadState('networkidle');
  // spec: AC4; GIT-R13 (plan: chờ mọi request và điều hướng kết thúc rồi mới đọc API)
  await expect.poll(pending, { message: 'request sau khi bấm Create Issue chưa xong' }).toBe(0);
  // spec: AC4; GIT-R13
  expect((await listIssues(owner)).length).toBe(count);

  await titleBox.fill('KB co title');
  await create.click();
  await page.waitForURL(ISSUE_URL);
  // spec: GIT-R13
  expect((await listIssues(owner)).map((i) => i.title)).toContain('KB co title');
});
