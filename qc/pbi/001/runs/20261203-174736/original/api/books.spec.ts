import { test, expect } from '@playwright/test';
import { resetApp } from '../_qc/helpers';

test.beforeEach(async ({ request }) => {
  await resetApp(request);
});

test('001-api-01 Thêm sách đủ title, author, year', async ({ request }) => {
  const res = await request.post('/books', {
    data: { title: 'Dune', author: 'Frank Herbert', year: 1965 },
  });

  // spec: AC1; openapi.yaml createBook 201
  expect(res.status()).toBe(201);
  const book = await res.json();
  // spec: AC1; openapi.yaml schema Book (title)
  expect(book.title).toBe('Dune');
  // spec: AC1; openapi.yaml schema Book (author)
  expect(book.author).toBe('Frank Herbert');
  // spec: AC1; openapi.yaml schema Book (year)
  expect(book.year).toBe(1965);
  // spec: AC1 (mã số); openapi.yaml Book.id type=integer
  expect(Number.isInteger(book.id)).toBe(true);
  // spec: AC1 (thời điểm tạo); openapi.yaml Book.createdAt format=date-time
  expect(book.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}[Tt]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})$/);
  // spec: openapi.yaml Book.createdAt format=date-time (giá trị phân tích được thành thời điểm)
  expect(Number.isNaN(Date.parse(book.createdAt))).toBe(false);
});

test('001-api-05 Thiếu title bị từ chối', async ({ request }) => {
  const res = await request.post('/books', {
    data: { author: 'Frank Herbert' },
  });

  // spec: AC2; openapi.yaml createBook 400
  expect(res.status()).toBe(400);
  const body = await res.json();
  // spec: AC2; openapi.yaml Error.error type=string
  expect(typeof body.error).toBe('string');
  // spec: AC2 (kèm thông báo lỗi); plan.json 001-api-05: error là chuỗi không rỗng
  expect(body.error).toMatch(/[\s\S]+/);
});

test('001-api-40 Sách thêm sau xuất hiện trước (chờ Q1)', async ({ request }) => {
  // assumption: AC5 chỉ có trong PBI, OpenAPI không nêu thứ tự; chưa rõ AC5 áp dụng cho API (Q1)
  const first = await request.post('/books', {
    data: { title: 'Dune', author: 'Frank Herbert' },
  });
  // spec: POST /books 201
  expect(first.status()).toBe(201);
  const second = await request.post('/books', {
    data: { title: 'Emma', author: 'Jane Austen' },
  });
  // spec: POST /books 201
  expect(second.status()).toBe(201);

  const res = await request.get('/books');
  // spec: GET /books 200
  expect(res.status()).toBe(200);
  const page = await res.json();
  // spec: AC5 (sách mới thêm lên đầu)
  expect(page.items[0].title).toBe('Emma');
  // spec: AC5 (sách thêm trước đứng sau)
  expect(page.items[1].title).toBe('Dune');
});

test('001-api-45 Xóa một sách không ảnh hưởng sách khác', async ({ request }) => {
  const dune = await request.post('/books', {
    data: { title: 'Dune', author: 'Frank Herbert' },
  });
  // spec: POST /books 201
  expect(dune.status()).toBe(201);
  const emma = await request.post('/books', {
    data: { title: 'Emma', author: 'Jane Austen' },
  });
  // spec: POST /books 201
  expect(emma.status()).toBe(201);
  const emmaBook = await emma.json();

  const deleted = await request.delete(`/books/${emmaBook.id}`);
  // spec: AC6; DELETE /books/{id} 204
  expect(deleted.status()).toBe(204);

  const res = await request.get('/books');
  // spec: GET /books 200
  expect(res.status()).toBe(200);
  const page = await res.json();
  // spec: bookshelf.feature 'Deleting the second book keeps the first one'; bookshelf-free.txt dòng 3
  expect(page.items.map((book: { title: string }) => book.title)).toEqual(['Dune']);
  // spec: AC4 (total là tổng số sách); plan.json 001-api-45: total = 1
  expect(page.total).toBe(1);
});
