import { test, expect } from '@playwright/test';
import { resetApp } from '../_qc/helpers';

test.beforeEach(async ({ request, page }) => {
  await resetApp(request);
  await page.goto('/');
});

test('002-ui-01 Thêm sách có năm thì danh sách hiện đúng dòng kèm năm', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Title' }).fill('Dune');
  await page.getByRole('textbox', { name: 'Author' }).fill('Frank Herbert');
  await page.getByRole('textbox', { name: 'Year' }).fill('1965');
  await page.getByRole('button', { name: 'Add book' }).click();

  // spec: AC1; bookshelf.feature "Add a book with title, author and year"
  await expect(page.getByRole('listitem').getByText('Dune — Frank Herbert (1965)', { exact: true })).toBeVisible();
});

test('002-ui-03 Bỏ trống tiêu đề thì hiện lỗi về tiêu đề', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Author' }).fill('Frank Herbert');
  await page.getByRole('button', { name: 'Add book' }).click();

  // assumption: đặc tả không cho nguyên văn thông báo lỗi; "lỗi về tiêu đề" được nhận biết bằng từ 'title'
  // spec: AC2; bookshelf.feature "Adding a book without a title is refused"
  await expect(page.getByRole('alert')).toContainText(/title/i);
});

test('002-ui-08 Thêm thành công thì ô Title và Author trống lại', async ({ page }) => {
  const title = page.getByRole('textbox', { name: 'Title' });
  const author = page.getByRole('textbox', { name: 'Author' });
  await title.fill('Dune');
  await author.fill('Frank Herbert');

  const created = page.waitForResponse(
    (res) => res.request().method() === 'POST' && new URL(res.url()).pathname === '/books',
  );
  await page.getByRole('button', { name: 'Add book' }).click();
  // spec: POST /books 201
  expect((await created).status()).toBe(201);

  // spec: AC4; bookshelf.feature "The form is cleared after adding a book"
  await expect(title).toHaveValue('');
  // spec: AC4; bookshelf.feature "The form is cleared after adding a book"
  await expect(author).toHaveValue('');
});

test('002-ui-09 Xóa sách thứ hai thì chỉ còn sách thứ nhất', async ({ page }) => {
  const title = page.getByRole('textbox', { name: 'Title' });
  const author = page.getByRole('textbox', { name: 'Author' });
  const add = page.getByRole('button', { name: 'Add book' });
  const items = page.getByRole('listitem');

  await title.fill('Dune');
  await author.fill('Frank Herbert');
  await add.click();
  // spec: AC1 (dòng của sách không năm là 'tiêu đề — tác giả')
  await expect(items.filter({ hasText: 'Dune — Frank Herbert' })).toBeVisible();

  await title.fill('Emma');
  await author.fill('Jane Austen');
  await add.click();
  // spec: AC1 (dòng của sách không năm là 'tiêu đề — tác giả')
  await expect(items.filter({ hasText: 'Emma — Jane Austen' })).toBeVisible();

  await page.getByRole('button', { name: 'Delete Emma' }).click();

  // spec: AC5; bookshelf.feature "Deleting the second book keeps the first one"
  await expect(items).toHaveCount(1);
  // spec: AC5; bookshelf-free.txt dòng 3
  await expect(items.getByText('Dune — Frank Herbert', { exact: true })).toBeVisible();
  // spec: AC5
  await expect(items.filter({ hasText: 'Emma' })).toHaveCount(0);
});
