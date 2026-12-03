status: approved
pbi: 001
layer: api

# Plan test — PBI 001: Quản lý danh sách sách (lớp api)

## Bảng ca

| TC-ID | Lớp | Loại | Tiêu đề | Ưu tiên | AC |
|---|---|---|---|---|---|
| 001-api-01 | api | happy | Thêm sách đủ title, author, year | P1 | AC1 |
| 001-api-02 | api | happy | Thêm sách không có year | P1 | AC1, AC3 |
| 001-api-03 | api | state | Sách vừa tạo đọc lại được theo id | P2 | AC1 |
| 001-api-04 | api | state | Hai sách tạo liên tiếp có id khác nhau (giả định) | P2 | AC1 |
| 001-api-05 | api | negative | Thiếu title bị từ chối | P1 | AC2 |
| 001-api-06 | api | negative | Title là chuỗi rỗng bị từ chối | P1 | AC2 |
| 001-api-07 | api | negative | Thiếu author bị từ chối | P1 | AC2 |
| 001-api-08 | api | negative | Author là chuỗi rỗng bị từ chối | P1 | AC2 |
| 001-api-09 | api | state | Yêu cầu bị từ chối thì không tạo sách | P1 | AC2 |
| 001-api-10 | api | negative | Title sai kiểu (số) bị từ chối | P2 | AC2 |
| 001-api-11 | api | negative | Author là null bị từ chối | P2 | AC2 |
| 001-api-12 | api | negative | Body `{}` bị từ chối | P3 | AC2 |
| 001-api-13 | api | boundary | Title dài 1 ký tự được chấp nhận | P2 | AC2 |
| 001-api-14 | api | boundary | Title dài 100 ký tự được chấp nhận | P2 | AC2 |
| 001-api-15 | api | boundary | Title dài 101 ký tự bị từ chối | P2 | AC2 |
| 001-api-16 | api | boundary | Year = 1000 được chấp nhận | P1 | AC3 |
| 001-api-17 | api | boundary | Year = 999 bị từ chối | P1 | AC3 |
| 001-api-18 | api | boundary | Year = 2100 được chấp nhận | P1 | AC3 |
| 001-api-19 | api | boundary | Year = 2101 bị từ chối | P1 | AC3 |
| 001-api-20 | api | boundary | Year = 2099 được chấp nhận | P3 | AC3 |
| 001-api-21 | api | negative | Year là chuỗi "1965" bị từ chối | P2 | AC3 |
| 001-api-22 | api | negative | Year không phải số nguyên (1965.5) bị từ chối | P2 | AC3 |
| 001-api-23 | api | negative | Year = null bị từ chối | P3 | AC3 |
| 001-api-24 | api | boundary | Year = 0 bị từ chối | P3 | AC3 |
| 001-api-25 | api | happy | Danh sách mặc định trả đủ sách và total | P1 | AC4 |
| 001-api-26 | api | boundary | Mặc định limit = 20 khi có 21 sách | P2 | AC4 |
| 001-api-27 | api | business-rule | items không vượt quá limit, total là tổng | P1 | AC4 |
| 001-api-28 | api | business-rule | offset dịch trang | P1 | AC4 |
| 001-api-29 | api | boundary | Trang cuối thiếu phần tử | P2 | AC4 |
| 001-api-30 | api | boundary | offset vượt tổng trả items rỗng (giả định) | P2 | AC4 |
| 001-api-31 | api | boundary | limit = 1 được chấp nhận | P1 | AC4 |
| 001-api-32 | api | boundary | limit = 100 được chấp nhận | P1 | AC4 |
| 001-api-33 | api | boundary | limit = 0 bị từ chối | P1 | AC4 |
| 001-api-34 | api | boundary | limit = 101 bị từ chối | P1 | AC4 |
| 001-api-35 | api | boundary | offset = -1 bị từ chối | P2 | AC4 |
| 001-api-36 | api | negative | limit = abc bị từ chối | P2 | AC4 |
| 001-api-37 | api | negative | limit = 1.5 bị từ chối | P2 | AC4 |
| 001-api-38 | api | negative | offset = abc bị từ chối | P2 | AC4 |
| 001-api-39 | api | state | total tăng theo số sách đã thêm | P1 | AC4 |
| 001-api-40 | api | business-rule | Sách thêm sau xuất hiện trước (chờ Q1) | P1 | AC5 |
| 001-api-41 | api | business-rule | Thứ tự mới nhất trước khi phân trang (chờ Q1, Q2) | P2 | AC5 |
| 001-api-42 | api | happy | Xóa sách tồn tại trả 204 | P1 | AC6 |
| 001-api-43 | api | state | Sau khi xóa, GET theo id trả 404 | P1 | AC6 |
| 001-api-44 | api | state | Sau khi xóa, sách không còn trong danh sách | P1 | AC6 |
| 001-api-45 | api | business-rule | Xóa một sách không ảnh hưởng sách khác | P1 | AC6 |
| 001-api-46 | api | negative | Xóa id không tồn tại trả 404 | P1 | AC6 |
| 001-api-47 | api | state | Xóa lần hai cùng id trả 404 | P2 | AC6 |
| 001-api-48 | api | state | Sách đã xóa vẫn không xem được sau khi tạo sách mới | P3 | AC6 |
| 001-api-49 | api | negative | Body là mảng bị từ chối | P3 | AC2 (qua OpenAPI) |
| 001-api-50 | api | negative | Không gửi body bị từ chối | P3 | AC2 (qua OpenAPI) |

Tổng: 50 ca (happy 4, negative 16, boundary 17, business-rule 5, state 8).
Ca có `assumption: true`: 001-api-04, 30, 40, 41. Ca 10–15, 49, 50 lấy kỳ vọng từ OpenAPI chứ không từ chữ của AC2.

## Dữ liệu và môi trường cần có

- Ứng dụng chạy theo `qc/qc.config.json`: chế độ managed, cổng 3199, health `/healthz`. OpenAPI ghi cổng 3100; lấy theo config (Q8).
- Trước mỗi ca gọi `POST /__reset`, mong đợi phản hồi 2xx (204 là suy từ mã nguồn), để danh sách rỗng. Reset là toàn cục nên các ca chạy tuần tự, không song song.
- Dữ liệu mẫu: "Dune" / "Frank Herbert" / 1965; "Emma" / "Jane Austen". 001-api-26 cần 21 sách; 001-api-27, 28, 29 cần 5 sách; 001-api-25, 30, 31, 32 cần 3 sách (tạo qua `POST /books`). Chuỗi title 100 và 101 ký tự tạo bằng cách lặp ký tự `a`.
- Không cần tài khoản hay xác thực (ngoài phạm vi PBI).
- Kiểm thông báo lỗi chỉ ở mức: trường `error` là chuỗi không rỗng (Q6).

## Ca không làm và lý do

| Nội dung | Lý do |
|---|---|
| Title/author chỉ gồm khoảng trắng | Kỳ vọng chưa xác định: OpenAPI chỉ có `minLength: 1`, AC2 nói "để trống" (Q3) |
| `DELETE`/`GET` với id `abc`, `0`, `-1` | OpenAPI không khai báo 400 cho `DELETE`; chờ Q5 |
| Body JSON sai cú pháp | PBI không nhắc; chưa rõ có thuộc phạm vi không (Q9) |
| Body là chuỗi hoặc số | Đã có 001-api-49 (mảng) và 001-api-50 (không body); các kiểu còn lại cùng cơ chế nên không thêm |
| Giới hạn độ dài tối đa của author | Đặc tả không có (Q4) |
| `PUT /books/{id}` | Không có trong mục "Liên quan" của PBI (Q7) |
| Tìm kiếm, đăng nhập/phân quyền, nhập hàng loạt | Ngoài phạm vi theo `pbi.md` |
| Lớp ui (trang chủ) | Lần này chỉ phủ api; chạy `/qc:analyze 001 ui` nếu cần |
| Kiểm cắt cụ thể `limit` = 100 khi có hơn 100 sách | Chưa đưa vào; 001-api-32 chỉ kiểm giá trị 100 được chấp nhận. Reviewer gợi ý thêm (101 lần POST) — xem mục 7 của `spec.md` |

## Điều kiện duyệt

Bản này là bản nháp. Duyệt bằng cách sửa dòng `status` ở đầu file thành `approved`, rồi chạy `/qc:generate 001`. Nên trả lời Q1 trước vì ca 40, 41 phụ thuộc vào đó.
