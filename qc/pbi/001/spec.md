# Spec test — PBI 001: Quản lý danh sách sách (lớp api)

Trạng thái: bản nháp, chưa được duyệt.
Nguồn đã dùng: `qc/pbi/001/pbi.md`, `benchmarks/bookshelf/openapi.yaml`, `benchmarks/bookshelf/scenarios/` (`bookshelf.feature`, `bookshelf-free.txt`). Mã `benchmarks/bookshelf/src/server.ts` chỉ dùng để hiểu hệ thống.

## 1. Phạm vi và ngoài phạm vi

**Trong phạm vi (lớp api):**
- `POST /books` (AC1, AC2, AC3).
- `GET /books` với `limit`, `offset`, `items`, `total` (AC4, AC5).
- `DELETE /books/{id}` (AC6).
- `GET /books/{id}` chỉ dùng làm công cụ kiểm chứng sau khi tạo/xóa (OpenAPI `deleteBook`: "afterwards GET returns 404").
- `POST /__reset` dùng làm tiền điều kiện cho từng ca (config `reset`).

**Ngoài phạm vi:**
- Theo `pbi.md`: tìm kiếm sách; đăng nhập, phân quyền; nhập sách hàng loạt.
- Lớp ui (trang chủ, các scenario trong `bookshelf.feature`): lần này chỉ phủ api.
- `PUT /books/{id}`: không có trong mục "Liên quan" của PBI (xem Q7).

## 2. Quy tắc nghiệp vụ suy ra

| # | Quy tắc | Nguồn |
|---|---|---|
| R1 | Thêm sách khi có `title` và `author`. Trả 201, body là `Book` gồm `id` (integer), `createdAt` (date-time), `title`, `author`, và `year` nếu đã gửi. | AC1; OpenAPI `createBook` 201, schema `Book` |
| R2 | `title` bắt buộc, chuỗi dài 1..100. `author` bắt buộc, chuỗi dài tối thiểu 1. Thiếu hoặc rỗng thì 400, body `{error: string}`. | AC2; OpenAPI `BookInput`, `BadRequest`, `Error` |
| R3 | `year` tùy chọn, số nguyên trong 1000..2100. Ngoài khoảng thì 400. | AC3; OpenAPI `BookInput.year`; `bookshelf.feature` "Year validation" (1000 hợp lệ, 999 bị từ chối) |
| R4 | `GET /books`: `limit` integer 1..100 (mặc định 20), `offset` integer >= 0 (mặc định 0). `items` có tối đa `limit` phần tử, `total` là tổng số sách. Giá trị không hợp lệ thì 400. | AC4; OpenAPI `listBooks` |
| R5 | Sách mới thêm hiển thị lên đầu danh sách. OpenAPI không nêu thứ tự. | AC5 (chỉ có trong PBI; xem Q1) |
| R6 | Xóa sách thành công trả 204. Sau đó `GET /books/{id}` trả 404 và sách không còn trong danh sách. Xóa id không tồn tại thì 404. | AC6; OpenAPI `deleteBook` |
| R7 | Xóa một sách không ảnh hưởng sách khác; `total` giảm 1. | `bookshelf.feature` "Deleting the second book keeps the first one"; `bookshelf-free.txt` dòng 3 |
| R8 | `total` tăng khi thêm sách. | `bookshelf.feature` "Counting books"; `bookshelf-free.txt` dòng 1 |

## 3. Bảng truy vết AC → TC-ID

| AC | TC-ID | Ghi chú |
|---|---|---|
| AC1 | 001-api-01, 02, 03, 04 | |
| AC2 | 001-api-05 … 15, 49, 50 | Whitespace-only chưa có ca (Q3). Ca 10–15, 49, 50 suy từ OpenAPI, không từ chữ của AC2 (A4) |
| AC3 | 001-api-16 … 24 | |
| AC4 | 001-api-25 … 39 | |
| AC5 | 001-api-40, 41 | Kỳ vọng lấy từ PBI, đánh dấu `assumption: true`; chưa rõ có áp dụng cho API không (Q1, Q2) |
| AC6 | 001-api-42 … 48 | `id` không hợp lệ trong đường dẫn chưa có ca (Q5) |

Mọi AC đều có ít nhất một ca. AC5 chỉ có ca ở trạng thái chờ xác nhận.

## 4. Nghi lệch giữa đặc tả và mã

Kỳ vọng của các ca vẫn lấy từ đặc tả, không lấy từ hành vi mã.

1. **AC5 so với mã.** `POST /books` chèn sách vào cuối mảng (`books.push`) và `GET /books` trả theo thứ tự tạo (cũ trước, mới sau). PBI viết "mới thêm lên đầu". OpenAPI không quy định thứ tự. Nghi lệch giữa PBI và mã; chưa kết luận là lỗi cho đến khi Q1 được trả lời. Ảnh hưởng ca 001-api-40, 41.
2. **Chuỗi chỉ có khoảng trắng.** Mã chỉ kiểm độ dài >= 1 nên `" "` được chấp nhận; khớp OpenAPI `minLength: 1` nhưng có thể không đúng ý "để trống" của AC2 (Q3). Chưa có ca.
3. **`id` không hợp lệ trong đường dẫn** (`abc`, `0`, `-1`). Mã trả 404; OpenAPI khai báo `id` là integer >= 1 nhưng `DELETE` không liệt kê 400. Đây là chỗ đặc tả chưa rõ (Q5), chưa có ca.
4. **JSON sai cú pháp.** Mã dùng `express.json()` không có error handler riêng; body 400 có thể không có dạng `{error: string}` như OpenAPI yêu cầu. Đây là suy đoán từ cách dùng thư viện, chưa chạy kiểm chứng (Q9). Chưa có ca.
5. **Cổng.** OpenAPI ghi `http://localhost:3100`, config chạy cổng 3199. Hai nguồn không khớp nhau (Q8).

## 5. Giả định

- **A1.** Mỗi ca bắt đầu từ trạng thái sạch bằng `POST /__reset` (config `reset` chỉ khai báo method và path; chỉ yêu cầu phản hồi 2xx, mã 204 là suy từ mã nguồn, không phải kỳ vọng của đặc tả). Vì reset là toàn cục trên một server nên các ca phải chạy tuần tự, không song song.
- **A2.** Thông báo lỗi chỉ kiểm tra là chuỗi không rỗng ở trường `error`; nội dung cụ thể không được đặc tả (Q6).
- **A3.** `id` được kiểm là integer; `createdAt` là chuỗi date-time. Đặc tả không nói `id` tăng dần hay bắt đầu từ bao nhiêu nên không kiểm. Riêng ca 001-api-04 giả định hai sách có `id` khác nhau (suy từ "mã số" ở AC1, đặc tả không nói rõ), nên đánh dấu `assumption: true` (Q10).
- **A4.** Các ca sai kiểu dữ liệu và body `{}` suy ra từ OpenAPI (`type`, `required`), không từ AC2 (AC2 chỉ nói "thiếu hoặc để trống").
- **A5.** `null` (cho `year`, `author`) bị coi là không hợp lệ vì OpenAPI 3.0.3 mặc định không nullable và các trường này không khai báo `nullable`. Đây là suy từ đặc tả nên ca 001-api-11 và 001-api-23 cùng là `assumption: false`.
- **A6.** `offset` vượt tổng số sách trả 200 với `items` rỗng, vì OpenAPI chỉ ràng buộc `offset >= 0`.
- **A7.** "Khoảng cho phép của hệ thống" ở AC3 là 1000..2100 theo OpenAPI.
- **A8.** Base URL lấy theo config (cổng 3199).
- **A9.** `server.ts` có chú thích nhắc tới lỗi cài sẵn; không dùng chúng làm căn cứ. Không đọc `bugs.json`.

## 6. Câu hỏi cần làm rõ

- **Q1 (AC5).** "Mới thêm lên đầu" có áp dụng cho `GET /books` của API không? Nếu có, cần bổ sung thứ tự mặc định vào OpenAPI. Nếu chỉ áp dụng cho giao diện, ca 001-api-40/41 nên chuyển sang lớp ui.
- **Q2.** Nếu AC5 áp dụng cho API: "mới" xác định theo `createdAt` hay `id`? Sắp xếp trước hay sau phân trang?
- **Q3.** "Để trống" ở AC2 có gồm chuỗi chỉ có khoảng trắng không? Có cắt khoảng trắng đầu/cuối không?
- **Q4.** `author` có giới hạn độ dài tối đa không? OpenAPI chỉ có `minLength`.
- **Q5.** `DELETE /books/{id}` (và `GET`) với `id` không hợp lệ nên trả 400 hay 404?
- **Q6.** Thông báo lỗi có bắt buộc nêu tên trường (title, author, year) không? `bookshelf.feature` yêu cầu "thông báo lỗi về title/year" ở giao diện.
- **Q7.** `PUT /books/{id}` và `GET /books/{id}` có thuộc phạm vi PBI này không? `GET /books/{id}` đang được dùng để kiểm chứng ở 001-api-03, 43, 48; nếu trả lời "không" thì các ca này kiểm lại bằng `GET /books`.
- **Q8.** Base URL chuẩn là cổng 3199 (config) hay 3100 (OpenAPI)?
- **Q9.** Có đưa ca "body JSON sai cú pháp" vào phạm vi không?
- **Q10.** `id` của hai sách có bắt buộc khác nhau không (001-api-04)? Hành vi của `offset` bằng hoặc vượt `total` (001-api-30) có đúng là 200 với `items` rỗng không?

## 7. Nhận xét của reviewer chưa xử lý

Đã sửa trong một vòng: reset chỉ yêu cầu 2xx và chạy tuần tự (A1); thêm ca 49, 50 (body không phải object, không có body); thống nhất nhãn `null` (A5); thêm Q10 và nối Q7 với các ca dùng `GET /books/{id}`; tách ý "id không bị tái sử dụng" ra khỏi 001-api-48.

Chưa xử lý (mức gợi ý):
- 001-api-33…38 và 43, 46, 47 kiểm `error` là chuỗi không rỗng, chặt hơn OpenAPI (`error: string`); chỉ AC2 đòi "kèm thông báo lỗi". Đây là lựa chọn của QC, có thể nới thành "là chuỗi".
- 001-api-20 (2099) và 001-api-24 (year=0) có giá trị thấp; 001-api-03 trùng một phần với 001-api-01.
- Chưa có ca `limit=100` khi có hơn 100 sách (101 lần POST), `offset` đúng bằng `total`, title 100 ký tự không phải ASCII.
- Mục 4, điểm 4 (JSON sai cú pháp) là suy đoán chưa kiểm chứng; đã chuyển sang Q9.
- plan.md chưa có cột `Giả định` riêng; tiêu đề trong plan.md và plan.json chưa đồng nhất hoàn toàn về nhãn "(chờ Q…)".
