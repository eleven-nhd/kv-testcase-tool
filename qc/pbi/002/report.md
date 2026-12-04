# Báo cáo test PBI 002

## 1. Lần chạy
| Mục | Giá trị |
|---|---|
| runId | 20261204-165517 |
| Thời điểm lập báo cáo | 2026-12-04T16:55:45.639Z |
| Hash bộ test gốc | d59dd02c9d01e142 |
| Hash bộ test đã chạy | d59dd02c9d01e142 |
| Trạng thái plan khi đóng băng | approved |
| Số lần chạy lặp | 2 |
| Số vòng sửa đã dùng | 0 |
| App khởi động sạch mỗi lần | có |
| Node | 22.12.0 |

## 2. Số liệu
Mẫu số là 4 test khai báo trong bản gốc. Plan có 14 ca, 10 ca chưa được sinh.

| Chỉ số | Trước sửa | Sau sửa |
|---|---|---|
| Tỉ lệ chạy được | 4/4 (100.0%) | 4/4 (100.0%) |
| Pass | 4/4 (100.0%) | 4/4 (100.0%) |
| Pass ổn định | 4/4 (100.0%) | 4/4 (100.0%) |
| Flaky | 0/4 (0.0%) | 0/4 (0.0%) |
| Giữ lại | 4/4 (100.0%) | 4/4 (100.0%) |

| Loại kết quả (sau sửa) | Số test |
|---|---|
| passed | 4 |

## 3. Theo tiêu chí nghiệm thu
| AC | Trạng thái | Số test | Pass | Assertion fail | Không chạy được | Ghi chú |
|---|---|---|---|---|---|---|
| AC1 | xanh | 1 | 1 | 0 | 0 |  |
| AC2 | xanh | 1 | 1 | 0 | 0 | chỉ dựa trên giả định |
| AC3 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC4 | xanh | 1 | 1 | 0 | 0 |  |
| AC5 | xanh | 1 | 1 | 0 | 0 |  |

## 4. Nghi lỗi
Đã xác nhận: 0. Chờ xem: 0. Đã bác: 0. Assertion fail chưa phân tích: 0.

_Không có._

## 5. Test không chạy được và lịch sử sửa
_Không có._

Kỳ vọng đã đổi so với bản gốc (cần người đọc kiểm):

_Không có._

_Không có repairs.md._

## 6. Nhận xét của Claude, không phải số liệu
<!-- QC:NHAN-XET -->

## 7. Giới hạn
- Test pass không chứng minh tính năng đúng.
- Nghi lỗi chỉ được tính là lỗi sau khi người dùng xác nhận.
- Guard chỉ kiểm tĩnh; chất lượng của assertion cần người đọc.
