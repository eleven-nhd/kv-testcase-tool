import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

const REPO = '/api/v1/repos/qa_owner/qa-repo';

test('004-ui-09 #số trong bình luận thành link và issue được nhắc có ghi chú', async ({ page }) => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const res = await owner.post(`${REPO}/issues`, { data: { title: 'KB nguon' } });
  if (res.status() !== 201) throw new Error(`Dựng dữ liệu thất bại: tạo issue trả ${res.status()}`);
  const source = (await res.json()).number;
  const target = data.issueOpenNumber;

  await loginUi(page, 'owner');
  await page.goto(`/qa_owner/qa-repo/issues/${source}`);
  await page.getByRole('textbox', { name: 'Leave a comment' }).fill(`lien quan #${target}`);
  await page.getByRole('button', { name: 'Comment', exact: true }).click();

  const link = page.getByRole('article').getByRole('link', { name: `#${target}`, exact: true });
  // spec: GIT-R22
  await expect(link).toBeVisible();
  await link.click();
  // spec: GIT-R22
  await expect(page).toHaveURL(new RegExp(`/qa_owner/qa-repo/issues/${target}(?!\\d)`));
  // spec: GIT-R22
  await expect(page.getByRole('heading', { level: 1, name: /QA issue open/ })).toBeVisible();

  const main = page.getByRole('main');
  const note = main
    .getByText('KB nguon')
    .or(main.getByRole('link', { name: new RegExp(`KB nguon|#${source}(?!\\d)`) }))
    .filter({ visible: true });
  // spec: GIT-R22
  await expect(note.first()).toBeVisible();
});
