# Test đã sinh cho PBI 002

Nguồn: `plan.json` (status: approved). Chưa chạy test. Guard: đạt (7 file, 43 test, 0 vi phạm).

## TC-ID → file

| TC-ID | File |
|---|---|
| 002-api-01 | api/tasks.spec.ts |
| 002-api-02 | api/tasks.spec.ts |
| 002-api-03 | api/task-permissions.spec.ts |
| 002-api-04 | api/task-permissions.spec.ts |
| 002-api-05 | api/task-permissions.spec.ts |
| 002-api-06 | api/tasks.spec.ts |
| 002-api-07 | api/tasks.spec.ts |
| 002-api-08 | api/task-permissions.spec.ts |
| 002-api-09 | api/tasks.spec.ts |
| 002-api-10 | api/tasks.spec.ts |
| 002-api-11 | api/tasks.spec.ts |
| 002-api-12 | api/tasks.spec.ts |
| 002-api-13 | api/tasks.spec.ts |
| 002-api-14 | api/tasks.spec.ts |
| 002-api-15 | api/task-done-repeat.spec.ts |
| 002-api-16 | api/task-done-repeat.spec.ts |
| 002-api-17 | api/task-done-repeat.spec.ts |
| 002-api-18 | api/task-done-repeat.spec.ts |
| 002-api-19 | api/tasks.spec.ts |
| 002-api-20 | api/tasks.spec.ts |
| 002-api-21 | api/tasks.spec.ts |
| 002-api-22 | api/task-done-repeat.spec.ts |
| 002-api-23 | api/task-done-repeat.spec.ts |
| 002-api-24 | api/task-done-repeat.spec.ts |
| 002-api-25 | api/task-done-repeat.spec.ts |
| 002-api-26 | api/task-done-repeat.spec.ts |
| 002-api-27 | api/task-duplicate.spec.ts |
| 002-api-28 | api/task-duplicate.spec.ts |
| 002-api-29 | api/task-duplicate.spec.ts |
| 002-api-30 | api/task-permissions.spec.ts |
| 002-api-31 | api/task-permissions.spec.ts |
| 002-api-32 | api/task-permissions.spec.ts |
| 002-api-33 | api/task-permissions.spec.ts |
| 002-ui-01 | ui/task-edit.spec.ts |
| 002-ui-02 | ui/task-edit.spec.ts |
| 002-ui-03 | ui/task-edit.spec.ts |
| 002-ui-04 | ui/task-edit.spec.ts |
| 002-ui-07 | ui/task-done-repeat.spec.ts |
| 002-ui-08 | ui/task-done-repeat.spec.ts |
| 002-ui-09 | ui/task-done-repeat.spec.ts |
| 002-ui-10 | ui/task-done-repeat.spec.ts |
| 002-ui-11 | ui/task-duplicate.spec.ts |
| 002-ui-12 | ui/task-edit.spec.ts |

## Ca bị bỏ

| TC-ID | Lý do |
|---|---|
| 002-ui-05 | Thiếu locator: hộp thoại Start Date, End Date và cách trang chi tiết hiện hai ngày này không có trong `snapshots/ui.md` hay wiki; project không có mã giao diện để đọc. Không suy từ hộp thoại Due Date. |
| 002-ui-06 | Không đọc được computed color, background, font-weight để so hai phần hạn: guard cấm `evaluate`, `evaluateAll`, `$eval`; `toHaveCSS` cần giá trị biết trước, mà plan không có. Chỉ kiểm icon hoặc chữ thì lệch kỳ vọng. |

## Ghi chú khi đọc kết quả

- Một số bước thao tác có assert mã thành công (sửa 200, nhân bản 201) theo quy ước ở `spec.md` mục 1 và OpenAPI, kể cả khi `then[]` của ca không ghi mã.
- Bước chuẩn bị lỗi thì test ném lỗi (không phải assertion fail).
- 002-ui-02: thay cho `networkidle`, test theo dõi request và chờ yên hơn 1,5 giây sau mỗi thao tác thử.
- 002-ui-04: wiki không mô tả bước xác nhận sau khi chọn project đích, nên test không bấm xác nhận. Nếu giao diện đòi xác nhận, ca này sẽ fail vì thiếu thao tác.
- 002-ui-08: đánh dấu xong trên list bằng focus và phím Space (checkbox ẩn), không dùng XPath tới phần tử cha.
- 002-ui-10: combobox đơn vị không có tên trong wiki, được định vị theo option "Weeks"; lưu khoảng lặp bằng cách rời ô số (Tab). Cách lưu này chưa được quan sát.
- 002-ui-11: link về task gốc được tìm theo `href` kết thúc bằng `/tasks/<id gốc>`.
