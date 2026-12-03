# Báo cáo test PBI 001

## 1. Lần chạy
| Mục | Giá trị |
|---|---|
| runId | 20261203-174736 |
| Thời điểm lập báo cáo | 2026-12-03T17:48:13.670Z |
| Hash bộ test gốc | 7b2ab70d79e196d4 |
| Hash bộ test đã chạy | 7b2ab70d79e196d4 |
| Trạng thái plan khi đóng băng | approved |
| Số lần chạy lặp | 2 |
| Số vòng sửa đã dùng | 0 |
| App khởi động sạch mỗi lần | có |
| Node | 22.12.0 |

## 2. Số liệu
Mẫu số là 4 test khai báo trong bản gốc. Plan có 50 ca, 46 ca chưa được sinh.

| Chỉ số | Trước sửa | Sau sửa |
|---|---|---|
| Tỉ lệ chạy được | 4/4 (100.0%) | 4/4 (100.0%) |
| Pass | 3/4 (75.0%) | 3/4 (75.0%) |
| Pass ổn định | 3/4 (75.0%) | 3/4 (75.0%) |
| Flaky | 0/4 (0.0%) | 0/4 (0.0%) |
| Giữ lại | 4/4 (100.0%) | 4/4 (100.0%) |

| Loại kết quả (sau sửa) | Số test |
|---|---|
| passed | 3 |
| assertion_failure | 1 |

## 3. Theo tiêu chí nghiệm thu
| AC | Trạng thái | Số test | Pass | Assertion fail | Không chạy được | Ghi chú |
|---|---|---|---|---|---|---|
| AC1 | xanh | 1 | 1 | 0 | 0 |  |
| AC2 | xanh | 1 | 1 | 0 | 0 |  |
| AC3 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC4 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC5 | nghi lỗi | 1 | 0 | 1 | 0 | chỉ dựa trên giả định |
| AC6 | xanh | 1 | 1 | 0 | 0 |  |

## 4. Nghi lỗi
Đã xác nhận: 0. Chờ xem: 1. Đã bác: 0. Assertion fail chưa phân tích: 0.

| Mã | Trạng thái | TC-ID | AC | Mong đợi | Thực tế | Nguồn | Lý do bác |
|---|---|---|---|---|---|---|---|
| D1 | candidate | 001-api-40 | AC5 | items[0].title = "Emma" (sách thêm sau đứng đầu danh sách) | items[0].title = "Dune" (cả 2 lần chạy) | pbi.md AC5: "Danh sách hiển thị sách mới thêm lên đầu." OpenAPI không nêu thứ tự; chưa rõ AC5 có áp dụng cho API không (spec.md Q1). |  |

## 5. Test không chạy được và lịch sử sửa
_Không có._

Kỳ vọng đã đổi so với bản gốc (cần người đọc kiểm):

_Không có._

_Không có repairs.md._

## 6. Nhận xét của Claude, không phải số liệu
_Nhận xét của Claude, không phải số liệu._

**Về nghi lỗi D1 (001-api-40, AC5)**
- Kết quả giống nhau ở cả 2 lần chạy. Điều chưa rõ là đặc tả: PBI yêu cầu sách mới lên đầu, OpenAPI không nêu thứ tự, và câu "Danh sách hiển thị" có thể chỉ nói về giao diện (spec.md Q1).
- Nếu AC5 áp dụng cho API thì đây là ứng viên lỗi app. Nếu chỉ áp dụng cho giao diện thì ca 40 và 41 nên chuyển sang lớp ui, và D1 chưa nói gì về giao diện.
- Test dừng ở assertion `items[0]`, nên assertion `items[1]` chưa được kiểm.

**Chất lượng bộ test**
- 001-api-01 chỉ kiểm phản hồi của POST, không đọc lại để xác nhận sách đã được lưu.
- 001-api-05 chỉ kiểm trường hợp thiếu title và phản hồi lỗi, không xác nhận sách không được tạo.
- 001-api-45 chỉ xóa sách thêm sau cùng, nên cài đặt sai kiểu "luôn xóa phần tử cuối" vẫn qua. Test cũng không gọi `GET /books/{id}` để kiểm sách đã xóa không còn xem được.

**Phần chưa được kiểm**
- AC3 và AC4 chưa có test. `page.total` trong 001-api-45 chỉ chạm gián tiếp vào AC4.
- AC1, AC2, AC6 "xanh" chỉ dựa trên mỗi AC một test, chưa đủ để kết luận AC đã đạt.
- Các tỉ lệ ở mục 2 tính trên các test đã khai báo, không đại diện cho toàn bộ ca trong plan.

**Việc đề xuất**
1. Trả lời Q1 (và Q2 nếu AC5 áp dụng cho API), rồi quyết định D1.
2. Sinh thêm ca còn thiếu, ưu tiên P1 của AC3, AC4, AC6 và AC2.
3. Bổ sung vào plan một biến thể của ca 45: xóa sách thêm đầu tiên và kiểm `GET /books/{id}`.
4. Đồng bộ trạng thái tài liệu: `plan.md` ghi `approved` nhưng mục điều kiện duyệt và `spec.md` vẫn ghi bản nháp.

## 7. Giới hạn
- Test pass không chứng minh tính năng đúng.
- Nghi lỗi chỉ được tính là lỗi sau khi người dùng xác nhận.
- Guard chỉ kiểm tĩnh; chất lượng của assertion cần người đọc.
