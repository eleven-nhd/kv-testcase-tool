# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: api\books.spec.ts >> 001-api-40 Sách thêm sau xuất hiện trước (chờ Q1)
- Location: qc\pbi\001\tests\api\books.spec.ts:44:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: "Emma"
Received: "Dune"
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { resetApp } from '../_qc/helpers';
  3  | 
  4  | test.beforeEach(async ({ request }) => {
  5  |   await resetApp(request);
  6  | });
  7  | 
  8  | test('001-api-01 Thêm sách đủ title, author, year', async ({ request }) => {
  9  |   const res = await request.post('/books', {
  10 |     data: { title: 'Dune', author: 'Frank Herbert', year: 1965 },
  11 |   });
  12 | 
  13 |   // spec: AC1; openapi.yaml createBook 201
  14 |   expect(res.status()).toBe(201);
  15 |   const book = await res.json();
  16 |   // spec: AC1; openapi.yaml schema Book (title)
  17 |   expect(book.title).toBe('Dune');
  18 |   // spec: AC1; openapi.yaml schema Book (author)
  19 |   expect(book.author).toBe('Frank Herbert');
  20 |   // spec: AC1; openapi.yaml schema Book (year)
  21 |   expect(book.year).toBe(1965);
  22 |   // spec: AC1 (mã số); openapi.yaml Book.id type=integer
  23 |   expect(Number.isInteger(book.id)).toBe(true);
  24 |   // spec: AC1 (thời điểm tạo); openapi.yaml Book.createdAt format=date-time
  25 |   expect(book.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}[Tt]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})$/);
  26 |   // spec: openapi.yaml Book.createdAt format=date-time (giá trị phân tích được thành thời điểm)
  27 |   expect(Number.isNaN(Date.parse(book.createdAt))).toBe(false);
  28 | });
  29 | 
  30 | test('001-api-05 Thiếu title bị từ chối', async ({ request }) => {
  31 |   const res = await request.post('/books', {
  32 |     data: { author: 'Frank Herbert' },
  33 |   });
  34 | 
  35 |   // spec: AC2; openapi.yaml createBook 400
  36 |   expect(res.status()).toBe(400);
  37 |   const body = await res.json();
  38 |   // spec: AC2; openapi.yaml Error.error type=string
  39 |   expect(typeof body.error).toBe('string');
  40 |   // spec: AC2 (kèm thông báo lỗi); plan.json 001-api-05: error là chuỗi không rỗng
  41 |   expect(body.error).toMatch(/[\s\S]+/);
  42 | });
  43 | 
  44 | test('001-api-40 Sách thêm sau xuất hiện trước (chờ Q1)', async ({ request }) => {
  45 |   // assumption: AC5 chỉ có trong PBI, OpenAPI không nêu thứ tự; chưa rõ AC5 áp dụng cho API (Q1)
  46 |   const first = await request.post('/books', {
  47 |     data: { title: 'Dune', author: 'Frank Herbert' },
  48 |   });
  49 |   // spec: POST /books 201
  50 |   expect(first.status()).toBe(201);
  51 |   const second = await request.post('/books', {
  52 |     data: { title: 'Emma', author: 'Jane Austen' },
  53 |   });
  54 |   // spec: POST /books 201
  55 |   expect(second.status()).toBe(201);
  56 | 
  57 |   const res = await request.get('/books');
  58 |   // spec: GET /books 200
  59 |   expect(res.status()).toBe(200);
  60 |   const page = await res.json();
  61 |   // spec: AC5 (sách mới thêm lên đầu)
> 62 |   expect(page.items[0].title).toBe('Emma');
     |                               ^ Error: expect(received).toBe(expected) // Object.is equality
  63 |   // spec: AC5 (sách thêm trước đứng sau)
  64 |   expect(page.items[1].title).toBe('Dune');
  65 | });
  66 | 
  67 | test('001-api-45 Xóa một sách không ảnh hưởng sách khác', async ({ request }) => {
  68 |   const dune = await request.post('/books', {
  69 |     data: { title: 'Dune', author: 'Frank Herbert' },
  70 |   });
  71 |   // spec: POST /books 201
  72 |   expect(dune.status()).toBe(201);
  73 |   const emma = await request.post('/books', {
  74 |     data: { title: 'Emma', author: 'Jane Austen' },
  75 |   });
  76 |   // spec: POST /books 201
  77 |   expect(emma.status()).toBe(201);
  78 |   const emmaBook = await emma.json();
  79 | 
  80 |   const deleted = await request.delete(`/books/${emmaBook.id}`);
  81 |   // spec: AC6; DELETE /books/{id} 204
  82 |   expect(deleted.status()).toBe(204);
  83 | 
  84 |   const res = await request.get('/books');
  85 |   // spec: GET /books 200
  86 |   expect(res.status()).toBe(200);
  87 |   const page = await res.json();
  88 |   // spec: bookshelf.feature 'Deleting the second book keeps the first one'; bookshelf-free.txt dòng 3
  89 |   expect(page.items.map((book: { title: string }) => book.title)).toEqual(['Dune']);
  90 |   // spec: AC4 (total là tổng số sách); plan.json 001-api-45: total = 1
  91 |   expect(page.total).toBe(1);
  92 | });
  93 | 
```