import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

type Api = Awaited<ReturnType<typeof apiAs>>;

async function getTask(api: Api, id: number) {
  const res = await api.get(`/api/v2/tasks/${id}`);
  if (res.status() !== 200) throw new Error(`GET task ${id} -> ${res.status()} ${await res.text()}`);
  return res.json();
}

test('002-ui-11 Nhân bản từ trang chi tiết', async ({ page }) => {
  // assumption: quan hệ "copied from" hiện trên trang bản sao dưới dạng link tới task gốc
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dt1 = Number(data.dt1);
  const comment = await owner.post(`/api/v2/tasks/${dt1}/comments`, { data: { comment: 'binh luan UI QA' } });
  if (comment.status() !== 201) throw new Error(`QC_SETUP: add comment -> ${comment.status()} ${await comment.text()}`);

  await loginUi(page, 'owner');
  await page.goto(`/tasks/${dt1}`);
  const main = page.getByRole('main');
  await main.getByText('binh luan UI QA').first().waitFor();
  await page.waitForLoadState('networkidle');
  const priority = main.getByRole('combobox', { name: 'Priority' });
  const originalPriority = await priority.inputValue();

  await main.getByRole('button', { name: 'Duplicate', exact: true }).click();
  await page.waitForURL((url) => {
    const match = url.pathname.match(/^\/tasks\/(\d+)$/);
    return match !== null && Number(match[1]) !== dt1;
  });
  const copyId = Number(new URL(page.url()).pathname.split('/').pop());
  // Tải lại trang bản sao để chắc phần Comments đã tải xong.
  await page.reload();
  await main.getByRole('heading', { name: 'Comments' }).waitFor();
  await page.waitForLoadState('networkidle');

  // spec: TSK-R25
  await expect(main.getByRole('heading', { name: 'Title', level: 1 })).toHaveText('QA viec co han');
  // spec: TSK-R25
  await expect(main.getByText('mo ta mau')).toBeVisible();
  // spec: TSK-R25
  await expect(main.getByRole('button', { name: 'Remove label qa-nhan' })).toBeVisible();
  // spec: TSK-R25
  await expect(priority).toHaveValue(originalPriority);
  const copy = await getTask(owner, copyId);
  // spec: TSK-R25
  expect(Date.parse(copy.due_date)).toBe(Date.parse('2030-01-15T09:00:00Z'));
  // spec: TSK-R25
  expect(copy.priority).toBe(3);
  // spec: TSK-R26
  await expect(main.getByText('binh luan UI QA')).toHaveCount(0);
  // spec: TSK-R27
  expect((copy.related_tasks?.copiedfrom ?? []).map((t: any) => t.id)).toContain(dt1);
  // spec: TSK-R27
  await expect(main.locator(`a[href$="/tasks/${dt1}"]`).first()).toBeVisible();
});
