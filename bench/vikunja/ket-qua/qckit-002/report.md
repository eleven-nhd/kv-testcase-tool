# Báo cáo test PBI 002

## 1. Lần chạy
| Mục | Giá trị |
|---|---|
| runId | 20261205-083534 |
| Thời điểm lập báo cáo | 2026-12-05T09:08:23.099Z |
| Hash bộ test gốc | b28d1a35ec9d5df9 |
| Hash bộ test đã chạy | 3f5e96a0c2ca779f |
| Trạng thái plan khi đóng băng | approved |
| Số lần chạy lệnh run | 2 (2 hoàn tất) |
| Số lượt lặp của lần chạy cuối | 2 |
| Số vòng sửa đã dùng | 1 |
| App khởi động sạch mỗi lượt | có |
| Node | 22.12.0 |

Mọi lần đóng băng của PBI này:

| runId | Thời điểm | Số test | Hash | Số lần chạy |  |
|---|---|---|---|---|---|
| 20261205-083534 | 2026-12-05T08:35:34.983Z | 43 | b28d1a35ec9d5df9 | 2 | báo cáo này |

Mọi lần chạy của lần đóng băng này:

| iter | Hash bộ test | Trạng thái | Số lượt | Pass ở lượt đầu |
|---|---|---|---|---|
| 0 | b28d1a35ec9d5df9 | complete | 2 | 37 |
| 1 | 3f5e96a0c2ca779f | complete | 2 | 38 |

## 2. Số liệu
Mẫu số là 43 test khai báo trong bản gốc. Plan có 45 ca, 2 ca chưa được sinh.
"Trước sửa" là các lần chạy đầy đủ trên đúng bản gốc. Loại kết quả lấy từ lượt đầu; flaky và pass ổn định tính trên mọi lần chạy có cùng test.

| Chỉ số | Trước sửa | Sau sửa |
|---|---|---|
| Tỉ lệ chạy được (chặt) | 41/43 (95.3%) | 43/43 (100.0%) |
| Chạy được tính cả element_mismatch | 41/43 (95.3%) | 43/43 (100.0%) |
| Pass | 37/43 (86.0%) | 39/43 (90.7%) |
| Pass ổn định | 36/43 (83.7%) | 38/43 (88.4%) |
| Flaky | 1/43 (2.3%) | 1/43 (2.3%) |
| Giữ lại | 43/43 (100.0%) | 43/43 (100.0%) |

Số test bị đổi thân so với bản gốc (gồm hook, hàm dùng chung): 2/43.

Các số trên là số gộp. Tách theo lớp (mã ca <pbi>-(api|ui)-N):

| Chỉ số | API: trước sửa | API: sau sửa | Giao diện: trước sửa | Giao diện: sau sửa |
|---|---|---|---|---|
| Test khai báo | 33 | 33 | 10 | 10 |
| Tỉ lệ chạy được (chặt) | 33/33 (100.0%) | 33/33 (100.0%) | 8/10 (80.0%) | 10/10 (100.0%) |
| Chạy được tính cả element_mismatch | 33/33 (100.0%) | 33/33 (100.0%) | 8/10 (80.0%) | 10/10 (100.0%) |
| Pass | 29/33 (87.9%) | 29/33 (87.9%) | 8/10 (80.0%) | 10/10 (100.0%) |
| Pass ổn định | 28/33 (84.8%) | 28/33 (84.8%) | 8/10 (80.0%) | 10/10 (100.0%) |
| Flaky | 1/33 (3.0%) | 1/33 (3.0%) | 0/10 (0.0%) | 0/10 (0.0%) |
| Giữ lại | 33/33 (100.0%) | 33/33 (100.0%) | 10/10 (100.0%) | 10/10 (100.0%) |
| Số test đổi thân |  | 0 |  | 2 |

| Loại kết quả (sau sửa) | Số test | API | Giao diện |
|---|---|---|---|
| passed | 39 | 29 | 10 |
| assertion_failure | 4 | 4 | 0 |

## 3. Theo tiêu chí nghiệm thu
| AC | Trạng thái | Số test | Pass | Fail (assertion, element_mismatch) | Không chạy được | Ghi chú |
|---|---|---|---|---|---|---|
| AC1 | xanh | 4 | 4 | 0 | 0 |  |
| AC2 | xanh | 8 | 8 | 0 | 0 |  |
| AC3 | xanh | 6 | 6 | 0 | 0 |  |
| AC4 | xanh | 1 | 1 | 0 | 0 |  |
| AC5 | nghi lỗi | 4 | 2 | 2 | 0 |  |
| AC6 | lỗi đã xác nhận | 3 | 2 | 1 | 0 |  |
| AC7 | xanh | 3 | 3 | 0 | 0 |  |
| AC8 | xanh | 3 | 3 | 0 | 0 |  |
| AC9 | nghi lỗi | 7 | 6 | 1 | 0 |  |
| AC10 | chưa kiểm đủ | 5 | 5 | 0 | 0 |  |
| AC11 | xanh | 4 | 4 | 0 | 0 |  |

## 4. Nghi lỗi
Đã xác nhận: 1. Chờ xem: 3. Đã bác: 0. Test fail chưa phân tích: 0.

| Lớp | Đã xác nhận | Chờ xem | Đã bác | Fail chưa phân tích |
|---|---|---|---|---|
| API | 1 | 3 | 0 | 0 |
| Giao diện | 0 | 0 | 0 | 0 |

| Mã | Trạng thái | TC-ID | Loại | AC | Mong đợi | Thực tế | Nguồn | Lý do bác |
|---|---|---|---|---|---|---|---|---|
| D1 | candidate | 002-api-12 | assertion_failure | AC5 | Request bị từ chối (status không phải 2xx) và percent_done vẫn là 0.5 | Request -0.01 trả status 2xx (low.ok() = true, dòng 250). Test dừng tại đó: giá trị đọc lại, ca 1.01 và ca tạo mới với 1.01 chưa được kiểm. Giới hạn 0..1 chỉ nằm trong mô tả trường, schema không khai minimum/maximum (spec.md mục 4.3). | AC5: "`percent_done` trong khoảng 0 đến 1"; TSK-R16: "(v2) `percent_done` trong khoảng 0..1 (API)." |  |
| D2 | candidate | 002-api-14 | assertion_failure | AC5 | hex_color đọc lại không chứa # (từ chối hoặc chuẩn hóa đều được chấp nhận) | hex_color đọc lại là "#1a2b3c" | AC5: "`hex_color` của task tối đa 7 ký tự, không gồm `#`"; TSK-R17. Ca có assumption: true (spec.md mục 5): "Không gồm `#`" được hiểu là giá trị đọc lại không bao giờ chứa #. |  |
| D3 | confirmed | 002-api-16 | assertion_failure | AC6 | done_at do server đặt, khác giá trị 2000-01-01T00:00:00Z client gửi | done_at đọc lại bằng 2000-01-01T00:00:00Z (assertion dòng 87). Các assertion trước đó trong cùng test, gồm ca PATCH chỉ gửi done_at, không fail. | AC6: "`done_at` do server đặt, giá trị client gửi bị bỏ qua"; TSK-R10 |  |
| D4 | candidate | 002-api-23 | assertion_failure | AC9 | due_date mới là 2030-02-28T10:00:00Z | due_date mới là 2030-03-03T10:00:00Z (epoch ms 1898762400000, mong đợi 1898503200000; dòng 195). Test dừng tại đó: ca năm nhuận 2028-01-31 và ca 2030-03-31 chưa được kiểm. | AC9: "Monthly giữ cùng ngày mỗi tháng, tháng ngắn hơn lấy ngày cuối tháng"; TSK-R21 |  |

Nghi lỗi chỉ đến từ test flaky, **không cộng vào số trên** (xác nhận: 0, chờ xem: 0, bác: 0):

_Không có._

## 5. Test không chạy được và lịch sử sửa
| TC-ID | Loại | Flaky | Thông báo |
|---|---|---|---|
| 002-api-28 | passed | có | Error: QC_SETUP: POST /api/v2/tasks/45/labels -> 500 {"$schema":"http://127.0.0.1:3458/api/v2/schemas/VikunjaErrorModel.json","title":"Internal Server Error","s |

Test chuyển từ không pass sang pass (người đọc phải kiểm trước khi tính):

| Test | Loại trước sửa | Thân đổi | Kỳ vọng hoặc hook đổi |
|---|---|---|---|
| 002-ui-02 | locator_error | có |  |
| 002-ui-04 | locator_error | có |  |

Test pass nhưng có dòng expect không hề chạy (ví dụ vòng lặp trên danh sách rỗng, hàm không được gọi):

_Không có._

Kỳ vọng đã đổi so với bản gốc (cần người đọc kiểm):

_Không có._

Ghi chép sửa (do Claude viết trong repairs.md):

> # Sửa test, run 20261205-083534
> 
> ## Vòng 1 (1/2)
> 
> Chỉ đổi locator của hai thao tác hỏng. Không đổi assertion hay kỳ vọng. Hook, hàm và import dùng chung không đổi.
> 
> ### 002-ui-02
> - File, dòng: `tests/ui/task-edit.spec.ts`, dòng 86.
> - Lỗi gốc (`locator_error`): `locator.waitFor: Timeout 10000ms exceeded`, chờ `getByRole('main').getByRole('heading', { name: 'Title', level: 1 })`.
> - Bằng chứng: `iter-0/output/1-6/.../error-context.md` của ca này cho thấy với người dùng reader, heading level 1 trong `main` có tên là chính title của task (`heading "QA viec co han" [level=1]`), không phải `Title`.
> - Cách sửa: `main.getByRole('heading', { level: 1 })`.
> 
> ### 002-ui-04
> - File, dòng: `tests/ui/task-edit.spec.ts`, dòng 159.
> - Lỗi gốc (`locator_error`): `locator.click: Timeout 10000ms exceeded`, chờ `getByRole('option', { name: /^QA Con/ })`.
> - Bằng chứng: error-context của ca này cho thấy option có tên `QA Du an > QA Con Click or press enter to select this project`, tên không bắt đầu bằng `QA Con`.
> - Cách sửa: bỏ neo đầu chuỗi, `{ name: /QA Con/ }`.
> 
> Guard so với bản đóng băng sau vòng 1: `ok`, không có vi phạm.
> 
> ## Không sửa
> 
> - `002-api-12`, `002-api-14`, `002-api-16`, `002-api-23` (`assertion_failure`): ghi trong `defects.json`.
> - `002-api-28` (`flaky`, class `passed`): ở một số lượt, bước chuẩn bị `POST /api/v2/tasks/45/labels` trả 500. Log app (`iter-0/app-2.log`, `iter-1/app-1.log`, dòng 270) ghi `v2: internal server error: database is locked`. Không thấy điều kiện quan sát được nào để chờ; không thêm retry hay chờ cố định.
> 
> Dừng sau vòng 1: không còn lỗi script nào có cơ sở để sửa.
> 

## 6. Nhận xét của Claude, không phải số liệu
<!-- QC:NHAN-XET -->

## 7. Giới hạn
- Test pass không chứng minh tính năng đúng.
- Nghi lỗi chỉ được tính là lỗi sau khi người dùng xác nhận.
- Guard chỉ kiểm tĩnh; chất lượng của assertion cần người đọc.
- Dữ liệu thô nằm trong thư mục ghi được: engine phát hiện sửa tay vô ý, không chống được người cố tình tạo lại cả dữ liệu lẫn hash.
