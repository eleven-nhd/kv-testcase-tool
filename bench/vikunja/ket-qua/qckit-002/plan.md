status: approved
pbi: 002
layer: all

# Plan test PBI 002

Chi tiết given/when/then và dữ liệu: `plan.json`. `*` sau TC-ID nghĩa là `assumption: true` (xem `spec.md` mục 5).

## Bảng ca

| TC-ID | Lớp | Loại | Tiêu đề | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| 002-api-01 | api | happy | Tạo task: 201, creator là người gọi, server gán index | P1 | AC1; TSK-R02, TSK-R04 |
| 002-api-02 | api | boundary | Title rỗng hoặc thiếu bị từ chối, 1 ký tự được nhận | P1 | AC1; TSK-R01; schema Task |
| 002-api-03 | api | business-rule | Quyền tạo task: reader, writer, project không được chia sẻ | P1 | AC1, AC2; TSK-R02, PRJ-R25, PRJ-R26 |
| 002-api-04 | api | negative | Reader đọc được nhưng không sửa, đánh dấu xong, chuyển được task | P1 | AC2; PRJ-R25; tasks-update |
| 002-api-05 | api | happy | Writer tạo, sửa, xóa task | P1 | AC2; PRJ-R26 |
| 002-api-06 | api | happy | PUT cả object và PATCH đổi title, trường khác giữ nguyên | P2 | AC3; tasks-update; PRJ-R26 |
| 002-api-07 | api | state | Owner chuyển task sang project khác | P1 | AC3; TSK-R06 |
| 002-api-08 | api | business-rule | Chuyển task cần quyền ghi ở project đích | P1 | AC3; TSK-R06 |
| 002-api-09* | api | state | Task chuyển đến không trùng index với task sẵn có | P3 | AC1, AC3; TSK-R04 |
| 002-api-10 | api | happy | Start/end date và các trường khác được lưu khi tạo và sửa | P2 | AC4; TSK-R13; schema Task |
| 002-api-11 | api | boundary | `percent_done` 0 và 1 được nhận | P2 | AC5; TSK-R16 |
| 002-api-12 | api | boundary | `percent_done` -0.01 và 1.01 bị từ chối | P1 | AC5; TSK-R16 |
| 002-api-13 | api | boundary | `hex_color` 7 ký tự được nhận, 8 bị từ chối | P2 | AC5; TSK-R17 |
| 002-api-14* | api | negative | `hex_color` không bao giờ lưu kèm `#` | P3 | AC5; TSK-R17 |
| 002-api-15 | api | state | Đánh dấu xong và mở lại; `done_at` client gửi bị bỏ qua | P1 | AC6; TSK-R09, TSK-R10 |
| 002-api-16 | api | negative | Chỉ gửi `done_at` không đặt được giá trị | P2 | AC6; TSK-R10 |
| 002-api-17 | api | state | Đánh dấu xong thì task sang done bucket | P1 | AC7; TSK-R11 |
| 002-api-18 | api | state | Bỏ đánh dấu thì về default bucket, không về bucket cũ | P1 | AC7; TSK-R51 |
| 002-api-19 | api | happy | Reminder tương đối với due date được lưu | P2 | AC8; TSK-R23; schema TaskReminder |
| 002-api-20 | api | negative | Tạo task với reminder thiếu mốc: 4022 | P1 | AC8; TSK-R24 |
| 002-api-21 | api | negative | Sửa task với reminder thiếu mốc: 4022 | P2 | AC8; TSK-R24 |
| 002-api-22 | api | business-rule | Lặp Default: cùng task vẫn mở, ngày và reminder dời một chu kỳ | P1 | AC9; TSK-R18, R19, R20 |
| 002-api-23 | api | boundary | Monthly: tháng ngắn hơn lấy ngày cuối tháng | P1 | AC9; TSK-R21 |
| 002-api-24 | api | business-rule | Monthly: giữ cùng ngày, qua năm, không dùng `repeat_after` | P2 | AC9; TSK-R21; schema repeat_mode |
| 002-api-25* | api | business-rule | Monthly: start, end, reminder cũng dời | P2 | AC9; TSK-R18, R21 |
| 002-api-26 | api | business-rule | From completion date: due mới tính từ lúc đánh dấu xong | P1 | AC9; TSK-R18, R19, R22 |
| 002-api-27 | api | happy | Nhân bản chép các trường của task | P1 | AC10; TSK-R25; tasks-duplicate |
| 002-api-28 | api | happy | Nhân bản chép assignee, reminder, label, attachment, cover | P1 | AC10; TSK-R25 |
| 002-api-29 | api | negative | Nhân bản không chép comment, relation; có "copied from" | P1 | AC10; TSK-R26, R27 |
| 002-api-30 | api | business-rule | Quyền nhân bản: reader bị từ chối, writer được | P2 | AC10, AC2; tasks-duplicate; PRJ-R25 |
| 002-api-31 | api | state | Reader không xóa được, writer xóa được, sau đó 404/4002 | P1 | AC11, AC2; TSK-R28, R29 |
| 002-api-32 | api | negative | Id task không tồn tại: 404/4002 | P2 | AC11; TSK-R29 |
| 002-api-33 | api | negative | Không xóa được task ở project không được chia sẻ | P2 | AC11; TSK-R28 |
| 002-ui-01 | ui | happy | Writer tạo task trên list và sửa title | P1 | AC2; PRJ-R26 |
| 002-ui-02 | ui | negative | Reader không lưu được thay đổi nào | P1 | AC2; PRJ-R25 |
| 002-ui-03 | ui | happy | Sửa title tại chỗ, còn sau khi tải lại | P1 | AC3; TSK-R07 |
| 002-ui-04 | ui | state | Chuyển task sang project khác từ trang chi tiết | P1 | AC3; TSK-R08, R06 |
| 002-ui-05 | ui | happy | Đặt start date và end date | P3 | AC4; TSK-R13 |
| 002-ui-06* | ui | business-rule | Task quá hạn được làm nổi bật so với task chưa đến hạn | P2 | AC4; TSK-R12 |
| 002-ui-07 | ui | state | Nút Done đánh dấu xong rồi mở lại | P1 | AC6; TSK-R09, R10 |
| 002-ui-08 | ui | state | Kanban: xong sang Done, bỏ đánh dấu về default bucket | P1 | AC7; TSK-R11, R51 |
| 002-ui-09 | ui | business-rule | Đặt lặp hằng tuần rồi hoàn thành | P2 | AC9; TSK-R18, R19, R20 |
| 002-ui-10 | ui | business-rule | Đặt lặp From completion date rồi hoàn thành | P2 | AC9; TSK-R18, R22 |
| 002-ui-11* | ui | happy | Nhân bản từ trang chi tiết | P1 | AC10; TSK-R25, R26, R27 |
| 002-ui-12 | ui | happy | Writer xóa task | P1 | AC2, AC11; PRJ-R26, TSK-R28, R29 |

## Dữ liệu và môi trường

- App Vikunja 2.7.0 theo `qc.config.json` (mode managed, cổng 3458, SQLite trong thư mục tạm). Mỗi test: reset, seed, tự đăng nhập.
- Dữ liệu seed: `{{dp1}}`, `{{dp2}}`, `{{dt1}}`, `{{dt2}}`, `{{dt3}}`, `{{dl1}}`, `{{dp1ListView}}`, `{{dp1KanbanView}}`, `{{writerId}}`. Người dùng `owner`, `writer`, `reader`. Không hardcode id.
- API `/api/v2`; PATCH dùng `Content-Type: application/merge-patch+json`.
- Dữ liệu tạo thêm trong test: project riêng của owner (và chia sẻ bằng `POST /projects/{project}/users`), project của reader, comment, relation, assignee, một ảnh PNG nhỏ làm attachment và cover.
- UI: locale `en-US`, timezone `Asia/Ho_Chi_Minh`; so ngày chọn trên UI theo múi giờ này. Giao diện gọi cả `/api/v2`.
- Locator hộp thoại Start Date, End Date và phần relation trên trang chi tiết chưa được quan sát; cần dò khi viết test.

## Ca không làm và lý do

| Nội dung | Lý do |
|---|---|
| `code` 4001 khi title rỗng | Quy ước assert của PBI, Q-12 (câu hỏi 2) |
| Sửa title thành rỗng | PBI: Q-21 chưa có kỳ vọng |
| Title chỉ khoảng trắng, độ dài tối đa | Q-16, Q-22 |
| Reminder tương đối khi thiếu trường ngày | KB-T14: chưa có kỳ vọng |
| Reminder `relative_to` = `start_date`, `end_date` | Schema không liệt kê giá trị hợp lệ |
| Priority ngoài 1..5 | Q-08 |
| Thứ tự start/end, due trong quá khứ bị từ chối hay không | Q-24 |
| Lặp Default trên task đã quá hạn | Nguồn không nói dời mấy chu kỳ (câu hỏi 4) |
| Thùng rác, Undo, toast, hộp thoại xác nhận | Q-01, Q-25 |
| Default due time (TSK-R14), API v1 | Ngoài phạm vi |
