# Báo cáo test PBI 001

## 1. Lần chạy
| Mục | Giá trị |
|---|---|
| runId | 20261205-044326 |
| Thời điểm lập báo cáo | 2026-12-05T08:29:23.058Z |
| Hash bộ test gốc | d1dc120ecbb3b64c |
| Hash bộ test đã chạy | d1dc120ecbb3b64c |
| Trạng thái plan khi đóng băng | không có plan.md |
| Số lần chạy lệnh run | 1 (1 hoàn tất) |
| Số lượt lặp của lần chạy cuối | 2 |
| Số vòng sửa đã dùng | 0 |
| App khởi động sạch mỗi lượt | có |
| Node | 22.12.0 |

Mọi lần đóng băng của PBI này:

| runId | Thời điểm | Số test | Hash | Số lần chạy |  |
|---|---|---|---|---|---|
| 20261205-044326 | 2026-12-05T04:43:26.430Z | 81 | d1dc120ecbb3b64c | 1 | báo cáo này |

Mọi lần chạy của lần đóng băng này:

| iter | Hash bộ test | Trạng thái | Số lượt | Pass ở lượt đầu |
|---|---|---|---|---|
| 0 | d1dc120ecbb3b64c | complete | 2 | 74 |

## 2. Số liệu
Mẫu số là 81 test khai báo trong bản gốc. Plan có 0 ca, 0 ca chưa được sinh.
"Trước sửa" là các lần chạy đầy đủ trên đúng bản gốc. Loại kết quả lấy từ lượt đầu; flaky và pass ổn định tính trên mọi lần chạy có cùng test.

| Chỉ số | Trước sửa | Sau sửa |
|---|---|---|
| Tỉ lệ chạy được (chặt) | 81/81 (100.0%) | 81/81 (100.0%) |
| Chạy được tính cả element_mismatch | 81/81 (100.0%) | 81/81 (100.0%) |
| Pass | 74/81 (91.4%) | 74/81 (91.4%) |
| Pass ổn định | 74/81 (91.4%) | 74/81 (91.4%) |
| Flaky | 0/81 (0.0%) | 0/81 (0.0%) |
| Giữ lại | 81/81 (100.0%) | 81/81 (100.0%) |

Số test bị đổi thân so với bản gốc (gồm hook, hàm dùng chung): 0/81.

Các số trên là số gộp. Tách theo lớp (mã ca <pbi>-(api|ui)-N):

| Chỉ số | API: trước sửa | API: sau sửa | Giao diện: trước sửa | Giao diện: sau sửa |
|---|---|---|---|---|
| Test khai báo | 65 | 65 | 16 | 16 |
| Tỉ lệ chạy được (chặt) | 65/65 (100.0%) | 65/65 (100.0%) | 16/16 (100.0%) | 16/16 (100.0%) |
| Chạy được tính cả element_mismatch | 65/65 (100.0%) | 65/65 (100.0%) | 16/16 (100.0%) | 16/16 (100.0%) |
| Pass | 59/65 (90.8%) | 59/65 (90.8%) | 15/16 (93.8%) | 15/16 (93.8%) |
| Pass ổn định | 59/65 (90.8%) | 59/65 (90.8%) | 15/16 (93.8%) | 15/16 (93.8%) |
| Flaky | 0/65 (0.0%) | 0/65 (0.0%) | 0/16 (0.0%) | 0/16 (0.0%) |
| Giữ lại | 65/65 (100.0%) | 65/65 (100.0%) | 16/16 (100.0%) | 16/16 (100.0%) |
| Số test đổi thân |  | 0 |  | 0 |

| Loại kết quả (sau sửa) | Số test | API | Giao diện |
|---|---|---|---|
| passed | 74 | 59 | 15 |
| assertion_failure | 7 | 6 | 1 |

## 3. Theo tiêu chí nghiệm thu
| AC | Trạng thái | Số test | Pass | Fail (assertion, element_mismatch) | Không chạy được | Ghi chú |
|---|---|---|---|---|---|---|
| AC1 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC2 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC3 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC4 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC5 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC6 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC7 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC8 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC9 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC10 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC11 | chưa có test | 0 | 0 | 0 | 0 |  |
| AC12 | chưa có test | 0 | 0 | 0 | 0 |  |

## 4. Nghi lỗi
Đã xác nhận: 0. Chờ xem: 4. Đã bác: 1. Test fail chưa phân tích: 0.

| Lớp | Đã xác nhận | Chờ xem | Đã bác | Fail chưa phân tích |
|---|---|---|---|---|
| API | 0 | 4 | 1 | 0 |
| Giao diện | 0 | 1 | 0 | 0 |

| Mã | Trạng thái | TC-ID | Loại | AC | Mong đợi | Thực tế | Nguồn | Lý do bác |
|---|---|---|---|---|---|---|---|---|
| D1 | candidate | 001-api-55, 001-api-56 | assertion_failure | AC9 | Yêu cầu bị từ chối, mã lỗi 3012; DP1 và DT1 vẫn đọc được | Cả hai biến thể: DELETE trả status 2xx (res.ok() = true, kỳ vọng false). Các assertion sau đó (mã 3012, đọc lại DP1 và DT1) chưa được thực thi | PRJ-R24 (docs/errors); KB-P22 |  |
| D2 | candidate | 001-api-48 | assertion_failure | AC9 | Yêu cầu bị từ chối, mã lỗi 3013; DP1 không bị lưu trữ | PATCH trả status 2xx (res.ok() = true, kỳ vọng false). Các assertion sau đó (mã 3013, is_archived) chưa được thực thi. Biến thể owner tự đặt mặc định (001-api-47) passed | PRJ-R21 (docs/errors); KB-P21 |  |
| D3 | candidate | 001-api-60, 001-ui-15 | assertion_failure | AC11 | Bản sao của DP1 có bản sao của project con DP2 nằm dưới nó | API: bản sao có 0 project con (kỳ vọng 1). Giao diện: chỉ có 1 project mới (kỳ vọng 2); bản chụp trang cho thấy "QA Du an - duplicate" không có project con, "QA Con" chỉ nằm dưới "QA Du an" | PRJ-R28 (help/projects: copies of its tasks, views, sub-projects, and settings); KB-P23, KB-P31 |  |
| D4 | candidate | 001-api-36 | assertion_failure | AC6 | HTTP 403, body có code 3004 | HTTP 403 đúng, nhưng body không có trường code (undefined). Assertion danh sách project của reader sau đó chưa được thực thi. Q-19 ghi chưa rõ thao tác nào trả mã 3004 hay 4005, cần người duyệt xác nhận | PRJ-R27 (docs/errors); KB-P15; xem thêm Q-19 |  |
| D5 | rejected | 001-api-12 | assertion_failure | AC3 | hex_color 7 ký tự được nhận và đọc lại là "abcdef1" | Tạo trả 201 nhưng đọc lại hex_color là "abcdef" (mất ký tự thứ 7). Đặc tả chỉ nêu độ dài tối đa; chuỗi 7 ký tự không phải mã màu hex thông thường nên việc cắt có thể là chủ ý | PRJ-R10 (OpenAPI v2, schema Project: maxLength 7); KB-P04; quy ước biên ở đầu kich-ban.md | Đặc tả chỉ đặt độ dài tối đa 7 cho hex_color, không nói giá trị 7 ký tự được lưu nguyên; cùng hành vi đã kiểm lại ở D3 của QC Kit (quyết định của Claude theo uỷ quyền) |

Nghi lỗi chỉ đến từ test flaky, **không cộng vào số trên** (xác nhận: 0, chờ xem: 0, bác: 0):

_Không có._

## 5. Test không chạy được và lịch sử sửa
_Không có._

Test chuyển từ không pass sang pass (người đọc phải kiểm trước khi tính):

_Không có._

Test pass nhưng có dòng expect không hề chạy (ví dụ vòng lặp trên danh sách rỗng, hàm không được gọi):

_Không có._

Kỳ vọng đã đổi so với bản gốc (cần người đọc kiểm):

_Không có._

Ghi chép sửa (do Claude viết trong repairs.md):

> # Nhật ký sửa, run 20261205-044326
> 
> Số vòng sửa: 0. Không file test, hook hay hàm dùng chung nào bị thay đổi.
> 
> Lý do: ở lần chạy đầy đủ đầu tiên (iter-0), engine chỉ xếp test vào `passed` và `assertion_failure`.
> `assertion_failure` là kết quả, không được sửa. Không có test thuộc class được phép sửa, không có test flaky,
> `element_mismatch`, lỗi nạp file hay lỗi môi trường.
> 
> `iter-0/result.json` có cảnh báo G7 (assertion thiếu chú thích `// spec:`), mức `warning`.
> Không sửa: cảnh báo này không thuộc các class được phép sửa.
> 
> Không chạy `guard` vì không có vòng sửa nào.
> 

## 6. Nhận xét của Claude, không phải số liệu
<!-- QC:NHAN-XET -->

## 7. Giới hạn
- Test pass không chứng minh tính năng đúng.
- Nghi lỗi chỉ được tính là lỗi sau khi người dùng xác nhận.
- Guard chỉ kiểm tĩnh; chất lượng của assertion cần người đọc.
- Dữ liệu thô nằm trong thư mục ghi được: engine phát hiện sửa tay vô ý, không chống được người cố tình tạo lại cả dữ liệu lẫn hash.

**Cảnh báo khác của engine:**
- Không có plan.json: không lập được bảng theo tiêu chí nghiệm thu
