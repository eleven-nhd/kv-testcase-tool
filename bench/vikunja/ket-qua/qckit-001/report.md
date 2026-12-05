# Báo cáo test PBI 001

## 1. Lần chạy
| Mục | Giá trị |
|---|---|
| runId | 20261205-040022 |
| Thời điểm lập báo cáo | 2026-12-05T04:41:04.243Z |
| Hash bộ test gốc | 1b2b557944ab3fef |
| Hash bộ test đã chạy | 93a1db70655a94b6 |
| Trạng thái plan khi đóng băng | approved |
| Số lần chạy lệnh run | 2 (2 hoàn tất) |
| Số lượt lặp của lần chạy cuối | 2 |
| Số vòng sửa đã dùng | 1 |
| App khởi động sạch mỗi lượt | có |
| Node | 22.12.0 |

Mọi lần đóng băng của PBI này:

| runId | Thời điểm | Số test | Hash | Số lần chạy |  |
|---|---|---|---|---|---|
| 20261205-040022 | 2026-12-05T04:00:22.939Z | 56 | 1b2b557944ab3fef | 2 | báo cáo này |

Mọi lần chạy của lần đóng băng này:

| iter | Hash bộ test | Trạng thái | Số lượt | Pass ở lượt đầu |
|---|---|---|---|---|
| 0 | 1b2b557944ab3fef | complete | 2 | 48 |
| 1 | 93a1db70655a94b6 | complete | 2 | 49 |

## 2. Số liệu
Mẫu số là 56 test khai báo trong bản gốc. Plan có 56 ca, 0 ca chưa được sinh.
"Trước sửa" là các lần chạy đầy đủ trên đúng bản gốc. Loại kết quả lấy từ lượt đầu; flaky và pass ổn định tính trên mọi lần chạy có cùng test.

| Chỉ số | Trước sửa | Sau sửa |
|---|---|---|
| Tỉ lệ chạy được (chặt) | 55/56 (98.2%) | 56/56 (100.0%) |
| Chạy được tính cả element_mismatch | 55/56 (98.2%) | 56/56 (100.0%) |
| Pass | 48/56 (85.7%) | 49/56 (87.5%) |
| Pass ổn định | 48/56 (85.7%) | 49/56 (87.5%) |
| Flaky | 1/56 (1.8%) | 0/56 (0.0%) |
| Giữ lại | 56/56 (100.0%) | 56/56 (100.0%) |

Số test bị đổi thân so với bản gốc (gồm hook, hàm dùng chung): 1/56.

Các số trên là số gộp. Tách theo lớp (mã ca <pbi>-(api|ui)-N):

| Chỉ số | API: trước sửa | API: sau sửa | Giao diện: trước sửa | Giao diện: sau sửa |
|---|---|---|---|---|
| Test khai báo | 45 | 45 | 11 | 11 |
| Tỉ lệ chạy được (chặt) | 45/45 (100.0%) | 45/45 (100.0%) | 10/11 (90.9%) | 11/11 (100.0%) |
| Chạy được tính cả element_mismatch | 45/45 (100.0%) | 45/45 (100.0%) | 10/11 (90.9%) | 11/11 (100.0%) |
| Pass | 39/45 (86.7%) | 39/45 (86.7%) | 9/11 (81.8%) | 10/11 (90.9%) |
| Pass ổn định | 39/45 (86.7%) | 39/45 (86.7%) | 9/11 (81.8%) | 10/11 (90.9%) |
| Flaky | 0/45 (0.0%) | 0/45 (0.0%) | 1/11 (9.1%) | 0/11 (0.0%) |
| Giữ lại | 45/45 (100.0%) | 45/45 (100.0%) | 11/11 (100.0%) | 11/11 (100.0%) |
| Số test đổi thân |  | 0 |  | 1 |

| Loại kết quả (sau sửa) | Số test | API | Giao diện |
|---|---|---|---|
| passed | 49 | 39 | 10 |
| assertion_failure | 7 | 6 | 1 |

## 3. Theo tiêu chí nghiệm thu
| AC | Trạng thái | Số test | Pass | Fail (assertion, element_mismatch) | Không chạy được | Ghi chú |
|---|---|---|---|---|---|---|
| AC1 | xanh | 4 | 4 | 0 | 0 |  |
| AC2 | xanh | 4 | 4 | 0 | 0 |  |
| AC3 | chưa kiểm đủ | 5 | 4 | 1 | 0 |  |
| AC4 | xanh | 4 | 4 | 0 | 0 |  |
| AC5 | xanh | 4 | 4 | 0 | 0 |  |
| AC6 | nghi lỗi | 10 | 9 | 1 | 0 |  |
| AC7 | xanh | 5 | 5 | 0 | 0 |  |
| AC8 | xanh | 2 | 2 | 0 | 0 |  |
| AC9 | nghi lỗi | 4 | 1 | 3 | 0 |  |
| AC10 | xanh | 6 | 6 | 0 | 0 |  |
| AC11 | nghi lỗi | 7 | 5 | 2 | 0 |  |
| AC12 | xanh | 2 | 2 | 0 | 0 |  |

## 4. Nghi lỗi
Đã xác nhận: 0. Chờ xem: 4. Đã bác: 1. Test fail chưa phân tích: 0.

| Lớp | Đã xác nhận | Chờ xem | Đã bác | Fail chưa phân tích |
|---|---|---|---|---|
| API | 0 | 4 | 1 | 0 |
| Giao diện | 0 | 1 | 0 | 0 |

| Mã | Trạng thái | TC-ID | Loại | AC | Mong đợi | Thực tế | Nguồn | Lý do bác |
|---|---|---|---|---|---|---|---|---|
| D1 | candidate | 001-api-30 | assertion_failure | AC9 | Bị từ chối, code 3013, dp1 không bị lưu trữ | PATCH trả 200 OK, phản hồi có is_archived=true. Các assertion sau (code 3013, đọc lại) không chạy tới. Ca 001-api-29 (project mặc định của chính owner) pass. | PRJ-R21: "Không archive được project đang là project mặc định của một người dùng (3013)." AC9: "Project đang là project mặc định của một người dùng thì không lưu trữ được (3013) và không xóa được (3012)." |  |
| D2 | candidate | 001-api-31, 001-api-32 | assertion_failure | AC9 | Bị từ chối, code 3012; dp1 và dt1 vẫn đọc được | DELETE trả 204 No Content ở cả hai ca. Các assertion sau (code 3012, đọc lại dp1 và dt1) không chạy tới. | PRJ-R24: "Không xóa được project đang là project mặc định của một người dùng (3012)." AC9: "... không lưu trữ được (3013) và không xóa được (3012)." |  |
| D3 | rejected | 001-api-11 | assertion_failure | AC3 | hex_color đọc lại là "abcdef1" | hex_color đọc lại là "abcdef" (6 ký tự). Phần kiểm 8 ký tự bị từ chối nằm sau assertion fail nên chưa chạy. | PRJ-R10: "(v2) `hex_color` tối đa 7 ký tự, không gồm dấu `#`." AC3: "`hex_color` tối đa 7 ký tự, không gồm `#`." Đoạn trích chỉ nêu giới hạn; việc giá trị 7 ký tự phải được lưu nguyên là cách ca test hiểu giới hạn đó. | Claude quyết theo uỷ quyền, chưa có người kiểm: nguồn chỉ đặt maxLength 7, không nói giá trị phải được lưu nguyên; xem docs/team/nghi-loi-001.md |
| D4 | candidate | 001-api-39, 001-ui-09 | assertion_failure | AC11 | Bản sao có đúng 1 project con (bản sao của dp2), ở ca api kèm task "KB viec con" | Không có project nào có parent_project_id là bản sao (mong 1, nhận 0) ở cả api và ui. Các assertion sau đó không chạy tới. | PRJ-R28: "Duplicate tạo project mới có bản sao task, view, project con và cài đặt." AC11: "Nhân bản tạo project mới có bản sao task, view, project con và cài đặt." Lưu ý: mô tả operationId projects-duplicate không nhắc project con (spec.md mục 4.1), hai ca đánh dấu assumption. |  |
| D5 | candidate | 001-api-24 | assertion_failure | AC6 | HTTP 403, code 3004 | Assertion HTTP 403 pass; không đọc được trường code trong phản hồi (nhận undefined). | PRJ-R27: "Thiếu quyền đọc project: mã 3004, 403. Xem Q-19." AC6: "thiếu quyền đọc trả 403, mã 3004." Lưu ý: Q-19 ghi chưa rõ thao tác nào trả 3004 hay 4005. |  |

Nghi lỗi chỉ đến từ test flaky, **không cộng vào số trên** (xác nhận: 0, chờ xem: 0, bác: 0):

_Không có._

## 5. Test không chạy được và lịch sử sửa
_Không có._

Test chuyển từ không pass sang pass (người đọc phải kiểm trước khi tính):

| Test | Loại trước sửa | Thân đổi | Kỳ vọng hoặc hook đổi |
|---|---|---|---|
| 001-ui-07 | harness_error | có |  |

Test pass nhưng có dòng expect không hề chạy (ví dụ vòng lặp trên danh sách rỗng, hàm không được gọi):

_Không có._

Kỳ vọng đã đổi so với bản gốc (cần người đọc kiểm):

_Không có._

Ghi chép sửa (do Claude viết trong repairs.md):

> # Nhật ký sửa, run 20261205-040022
> 
> ## Vòng 1
> 
> ### 001-ui-07 (`harness_error`, flaky)
> 
> - **File:** `tests/ui/project-lifecycle.spec.ts`, dòng 89-91 (chèn thêm, trước lệnh `page.goto` cũ ở dòng 89).
> - **Lỗi gốc (iter-0, một trong hai lượt):** `page.goto: net::ERR_ABORTED at http://127.0.0.1:3457/projects/289/1791`. Lượt còn lại pass.
> - **Nguyên nhân (suy đoán, chưa chứng minh trực tiếp):** `expect.poll` chỉ chờ máy chủ báo `is_archived=false`; `goto` có thể chạy khi giao diện còn đang đóng hộp thoại và rời route `/settings/archive`, nên bị điều hướng đó cắt ngang.
> - **Cách sửa:** chỉ thêm cách chờ, ngay trong thân test này:
>   - `await page.getByRole('dialog').waitFor({ state: 'hidden' });`
>   - `await page.waitForURL((u) => !u.pathname.endsWith('/settings/archive'));`
> - **Không đổi:** assertion, kỳ vọng, hook, hàm dùng chung. Không thêm retry.
> - **Guard so với bản đóng băng:** `exitCode` 0, `rejectedTests` rỗng.
> - **Sau sửa (iter-1):** 001-ui-07 không còn trong `notStablePass`.
> 
> ## Không sửa
> 
> 001-api-11, 001-api-24, 001-api-30, 001-api-31, 001-api-32, 001-api-39, 001-ui-09 là `assertion_failure`: giữ nguyên, ghi trong `defects.json`.
> 

## 6. Nhận xét của Claude, không phải số liệu
<!-- QC:NHAN-XET -->

## 7. Giới hạn
- Test pass không chứng minh tính năng đúng.
- Nghi lỗi chỉ được tính là lỗi sau khi người dùng xác nhận.
- Guard chỉ kiểm tĩnh; chất lượng của assertion cần người đọc.
- Dữ liệu thô nằm trong thư mục ghi được: engine phát hiện sửa tay vô ý, không chống được người cố tình tạo lại cả dữ liệu lẫn hash.
