# Báo cáo test PBI 004

## 1. Lần chạy
| Mục | Giá trị |
|---|---|
| runId | 20261205-131602 |
| Thời điểm lập báo cáo | 2026-12-05T13:35:13.312Z |
| Hash bộ test gốc | 2235cf28d054c016 |
| Hash bộ test đã chạy | 2235cf28d054c016 |
| Trạng thái plan khi đóng băng | approved |
| Số lần chạy lệnh run | 1 (1 hoàn tất) |
| Số lượt lặp của lần chạy cuối | 2 |
| Số vòng sửa đã dùng | 0 |
| App khởi động sạch mỗi lượt | có |
| Node | 22.12.0 |

Mọi lần đóng băng của PBI này:

| runId | Thời điểm | Số test | Hash | Số lần chạy |  |
|---|---|---|---|---|---|
| 20261205-131602 | 2026-12-05T13:16:02.032Z | 38 | 2235cf28d054c016 | 1 | báo cáo này |

Mọi lần chạy của lần đóng băng này:

| iter | Hash bộ test | Trạng thái | Số lượt | Pass ở lượt đầu |
|---|---|---|---|---|
| 0 | 2235cf28d054c016 | complete | 2 | 35 |

## 2. Số liệu
Mẫu số là 38 test khai báo trong bản gốc. Plan có 45 ca, 7 ca chưa được sinh.
"Trước sửa" là các lần chạy đầy đủ trên đúng bản gốc. Loại kết quả lấy từ lượt đầu; flaky và pass ổn định tính trên mọi lần chạy có cùng test.

| Chỉ số | Trước sửa | Sau sửa |
|---|---|---|
| Tỉ lệ chạy được (chặt) | 38/38 (100.0%) | 38/38 (100.0%) |
| Chạy được tính cả element_mismatch | 38/38 (100.0%) | 38/38 (100.0%) |
| Pass | 35/38 (92.1%) | 35/38 (92.1%) |
| Pass ổn định | 35/38 (92.1%) | 35/38 (92.1%) |
| Flaky | 0/38 (0.0%) | 0/38 (0.0%) |
| Giữ lại | 38/38 (100.0%) | 38/38 (100.0%) |

Số test bị đổi thân so với bản gốc (gồm hook, hàm dùng chung): 0/38.

Các số trên là số gộp. Tách theo lớp (mã ca <pbi>-(api|ui)-N):

| Chỉ số | API: trước sửa | API: sau sửa | Giao diện: trước sửa | Giao diện: sau sửa |
|---|---|---|---|---|
| Test khai báo | 35 | 35 | 3 | 3 |
| Tỉ lệ chạy được (chặt) | 35/35 (100.0%) | 35/35 (100.0%) | 3/3 (100.0%) | 3/3 (100.0%) |
| Chạy được tính cả element_mismatch | 35/35 (100.0%) | 35/35 (100.0%) | 3/3 (100.0%) | 3/3 (100.0%) |
| Pass | 32/35 (91.4%) | 32/35 (91.4%) | 3/3 (100.0%) | 3/3 (100.0%) |
| Pass ổn định | 32/35 (91.4%) | 32/35 (91.4%) | 3/3 (100.0%) | 3/3 (100.0%) |
| Flaky | 0/35 (0.0%) | 0/35 (0.0%) | 0/3 (0.0%) | 0/3 (0.0%) |
| Giữ lại | 35/35 (100.0%) | 35/35 (100.0%) | 3/3 (100.0%) | 3/3 (100.0%) |
| Số test đổi thân |  | 0 |  | 0 |

| Loại kết quả (sau sửa) | Số test | API | Giao diện |
|---|---|---|---|
| passed | 35 | 32 | 3 |
| assertion_failure | 3 | 3 | 0 |

## 3. Theo tiêu chí nghiệm thu
| AC | Trạng thái | Số test | Pass | Fail (assertion, element_mismatch) | Không chạy được | Ghi chú |
|---|---|---|---|---|---|---|
| AC1 | xanh | 3 | 3 | 0 | 0 |  |
| AC2 | nghi lỗi | 4 | 3 | 1 | 0 |  |
| AC3 | xanh | 5 | 5 | 0 | 0 |  |
| AC4 | xanh | 5 | 5 | 0 | 0 |  |
| AC5 | lỗi đã xác nhận | 5 | 4 | 1 | 0 |  |
| AC6 | xanh | 2 | 2 | 0 | 0 |  |
| AC7 | lỗi đã xác nhận | 3 | 2 | 1 | 0 |  |
| AC8 | xanh | 4 | 4 | 0 | 0 |  |
| AC9 | xanh | 5 | 5 | 0 | 0 |  |
| AC10 | xanh | 3 | 3 | 0 | 0 |  |

## 4. Nghi lỗi
Đã xác nhận: 2. Chờ xem: 1. Đã bác: 0. Test fail chưa phân tích: 0.

| Lớp | Đã xác nhận | Chờ xem | Đã bác | Fail chưa phân tích |
|---|---|---|---|---|
| API | 2 | 1 | 0 | 0 |
| Giao diện | 0 | 0 | 0 | 0 |

| Mã | Trạng thái | TC-ID | Loại | AC | Mong đợi | Thực tế | Nguồn | Lý do bác |
|---|---|---|---|---|---|---|---|---|
| D1 | confirmed | 004-api-16 | assertion_failure | AC5 | Trả các issue có bất kỳ nhãn nào trong hai nhãn: 'KB ca hai', 'KB feat', 'QA issue open' | Chỉ trả 'KB ca hai' (issue có cả hai nhãn), cả hai lượt chạy. Truy vấn một nhãn qa-bug trước đó đạt. Hai assertion sau về nhãn không tồn tại không được chạy tới vì test dừng ở đây | GIT-R17, swagger 1.27.0 (issueListIssues): «comma separated list of label names. Fetch only issues that have any of this label names. Non existent labels are discarded.»; AC5: lọc được theo nhãn (bất kỳ nhãn nào) |  |
| D2 | candidate | 004-api-06 | assertion_failure | AC2 | assignees của issue không có qa_reader | assignees là ["qa_reader"], cả hai lượt chạy. Phần đối chứng gán qa_writer không được chạy tới vì test dừng ở đây | AC2: «người gán được là người có quyền ghi»; GIT-R10, swagger 1.27.0 (repoGetAssignees): «Return all users that have write access and can be assigned to issues». Việc PATCH không gán được là suy luận từ hai câu này (giả định 4 trong spec.md; câu hỏi 2: bị từ chối hay bị bỏ qua chưa rõ) |  |
| D3 | confirmed | 004-api-22 | assertion_failure | AC7 | Không có issue 'KB s4' nào mang quá một nhãn trong phạm vi kind | Issue 'KB s4' mang cả kind/bug và kind/feat, cả hai lượt chạy. Trong cùng test, các assertion cho POST hai nhãn một request, PUT hai nhãn và thêm theo tên chạy trước đó đều đạt | GIT-R29 (wiki, nhãn [Tài liệu], docs.gitea.com/1.27/usage/issues-prs/labels): «Scoped labels are used to ensure at most a single label with the same scope is assigned to an issue or pull request.»; AC7. Bản tải trang docs không có trong wiki/raw nên câu trích chưa kiểm lại được (spec.md mục 4.6) |  |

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

_Không có repairs.md._

## 6. Nhận xét của Claude, không phải số liệu
<!-- QC:NHAN-XET -->

## 7. Giới hạn
- Test pass không chứng minh tính năng đúng.
- Nghi lỗi chỉ được tính là lỗi sau khi người dùng xác nhận.
- Guard chỉ kiểm tĩnh; chất lượng của assertion cần người đọc.
- Dữ liệu thô nằm trong thư mục ghi được: engine phát hiện sửa tay vô ý, không chống được người cố tình tạo lại cả dữ liệu lẫn hash.
