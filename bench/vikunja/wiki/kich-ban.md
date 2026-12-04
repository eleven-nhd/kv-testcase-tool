# Kịch bản Given/When/Then

[Mục lục](index.md) · [Dữ liệu D*, DP*, DT*](chay-va-du-lieu.md) · [Màn hình](man-hinh.md) · [Chưa rõ](chua-ro.md)

**Then** chỉ lấy từ quy tắc [Tài liệu] (mã trong ngoặc vuông, nguồn nằm tại quy tắc). "Chưa có kỳ vọng": không assert phần đó.
Mặc định Given: reset + seed, đăng nhập D1. API là v1 trừ khi ghi khác; Then lấy từ quy tắc "(v2)" xem [Q-12](chua-ro.md). `{p}` = id DP1.

## Project (quy tắc PRJ: [nghiep-vu-project.md](nghiep-vu-project.md))

**KB-P01 Tạo project.** Given D1. When `PUT /projects` `{"title":"KB moi","identifier":"KB1"}`.
- Then 201 [PRJ-R11]; owner là qa_owner [PRJ-R02]; có bốn view mặc định [GEN-R04].

**KB-P02 Title rỗng.** Given D1. When `PUT /projects` `{"title":""}`.
- Then bị từ chối, không tạo project [PRJ-R06]. Chưa có kỳ vọng: mã HTTP và mã lỗi chính xác.

**KB-P03 Biên title.** Given D1. When tạo với title `"a"×250`, rồi `"a"×251`.
- Then 250 được nhận, 251 bị từ chối [PRJ-R05].

**KB-P04 Biên identifier.** When tạo `{"title":"I10","identifier":"ABCDEFGHIJ"}`, rồi `{"title":"I11","identifier":"ABCDEFGHIJK"}`.
- Then 10 ký tự được nhận, 11 bị từ chối [PRJ-R07].

**KB-P05 Trùng identifier.** Given DP1 (`QA`). When tạo `{"title":"Trung","identifier":"QA"}`.
- Then lỗi mã 3007 [PRJ-R09, PRJ-R08].

**KB-P06 Sửa project.** Given DP1. When GET rồi `POST /projects/{p}` gửi cả object với `title:"QA Du an sua"`.
- Then GET thấy title mới; `identifier`, `description` giữ giá trị đã gửi [PRJ-R12].

**KB-P07 Cha con sai.** Given DP1, DP2. When đặt `parent_project_id` của DP1 = DP1; rồi = DP2.
- Then lỗi 3010 [PRJ-R14]; lỗi 3011 [PRJ-R15].

**KB-P08 Lưu trữ.** Given DP1, DT1. When `POST /projects/{p}` object DP1 với `is_archived:true`; rồi tạo task, sửa DT1.
- Then DP1 không còn ở danh sách project mặc định [PRJ-R17, PRJ-R20]; tạo và sửa task trả 412/3008 [PRJ-R19]. Chưa có kỳ vọng: UI phải ẩn/khóa nút nào ([Q-13](chua-ro.md)).

**KB-P09 Bỏ lưu trữ.** Given DP1 đã archive. When UI `/projects/{p}/settings/archive` bấm "Do it!"; rồi tạo task `{"title":"sau bo luu tru"}`.
- Then bỏ lưu trữ được [PRJ-R18]; task tạo được, 201 [TSK-R03].

**KB-P10 Archive project mặc định.** Given đặt DP1 làm Default project của D1. When archive DP1.
- Then bị từ chối, lỗi 3013 [PRJ-R21].

**KB-P11 Xóa project mặc định.** Given như KB-P10. When `DELETE /projects/{p}`.
- Then bị từ chối, lỗi 3012 [PRJ-R24].

**KB-P12 Xóa kèm con và task.** Given DP1, DP2, DT1. When `DELETE /projects/{p}`; GET DP1, DP2, DT1.
- Then project và project con bị xóa, GET trả 404/3001 [PRJ-R23, PRJ-R16]; DT1 trả 404/4002 [TSK-R29]. Chưa có kỳ vọng: thùng rác, Undo, nội dung hộp thoại ([Q-01](chua-ro.md)).

**KB-P13 Quyền.** Given D2. When qa_reader sửa DP1; qa_writer sửa DP1; qa_writer xóa DP1.
- Then reader bị từ chối [PRJ-R25]; writer sửa được [PRJ-R26]; writer xóa bị từ chối [PRJ-R22]. Chưa có kỳ vọng: mã lỗi ([Q-19](chua-ro.md)).

**KB-P14 Nhân bản.** Given DP1, DP2, DT1. When UI duplicate DP1, bấm "Duplicate".
- Then có project mới chứa bản sao task, view, project con [PRJ-R28]. Chưa có kỳ vọng: tên, identifier ([Q-17](chua-ro.md)).

## Task (quy tắc TSK: [nghiep-vu-task.md](nghiep-vu-task.md), [nhãn và danh sách](nghiep-vu-task-nhan-danh-sach.md))

**KB-T01 Tạo task.** Given DP1. When `PUT /projects/{p}/tasks` `{"title":"KB task"}`.
- Then 201 [TSK-R03]; creator là qa_owner [TSK-R02]; có `index` do server gán [TSK-R04].

**KB-T02 Title rỗng.** When tạo `{"title":""}`.
- Then lỗi 400/4001 [TSK-R01].

**KB-T03 Đánh dấu xong.** Given DT1. When trang chi tiết bấm "Mark task done!".
- Then task xong [TSK-R09]; `done_at` do server đặt [TSK-R10]; thẻ sang bucket Done ở Kanban [TSK-R11]; List view không còn hiện sau khi tải lại [TSK-R38].

**KB-T04 Mở lại.** Given DT3 (tạo xong). When bấm "Mark as undone".
- Then task mở lại [TSK-R09]; nếu đang ở done bucket thì về default bucket [TSK-R51].

**KB-T05 done_at giả.** When `POST /tasks/{DT1}` cả object, `done:true`, `done_at:"2000-01-01T00:00:00Z"`.
- Then `done_at` không phải giá trị đã gửi [TSK-R10].

**KB-T06 Quá hạn.** Given DT2 (hạn 2020). When mở List view.
- Then DT2 được coi là overdue [TSK-R12]. Chưa có kỳ vọng: chữ hoặc locator thể hiện nổi bật ([Q-15](chua-ro.md)).

**KB-T07 Lặp mặc định.** Given task `{"due_date":"2027-01-10T10:00:00Z","repeat_after":604800,"repeat_mode":0}`. When đánh dấu xong.
- Then không tạo task mới, task vẫn mở [TSK-R18]; due = `2027-01-17T10:00:00Z` [TSK-R19, TSK-R20].

**KB-T08 Lặp hằng tháng cuối tháng.** Given `{"due_date":"2027-01-31T10:00:00Z","repeat_mode":1}`. When đánh dấu xong.
- Then due rơi vào ngày `2027-02-28` [TSK-R21].

**KB-T09 Lặp từ ngày hoàn thành.** Given From completion date, 1 ngày, due 2027-01-10. When đánh dấu xong trên UI.
- Then due mới ≈ lúc đánh dấu + 1 ngày [TSK-R22].

**KB-T10 Reminder thiếu mốc.** When tạo `{"title":"rem","reminders":[{"relative_period":-3600}]}`.
- Then lỗi 400/4022 [TSK-R24].

**KB-T11 Gắn label hai lần.** Given DL1 đã ở DT1. When `PUT /tasks/{DT1}/labels` `{"label_id":DL1}`.
- Then lỗi 403/8001 [TSK-R35].

**KB-T12 Tạo label khi gắn.** Given DT2. When UI combobox "Type to add a label…" gõ `kb-moi`, chọn tạo mới.
- Then label mới được tạo và gắn [TSK-R31]; gắn được cho DT1 ở project khác [TSK-R30].

**KB-T13 Quyền label.** Given DL1, qa_writer. When writer sửa DL1; writer gỡ DL1 khỏi DT1.
- Then sửa bị từ chối [TSK-R32]; gỡ được [TSK-R33].

**KB-T14 Nhân bản task.** Given DT1 có 1 comment. When bấm "Duplicate".
- Then bản sao cùng project có title, description, due, priority, label [TSK-R25]; không có comment [TSK-R26]; có relation "copied from" [TSK-R27].

**KB-T15 Xóa task.** Given DT2. When `DELETE /tasks/{id}`, rồi GET.
- Then GET trả 404/4002 [TSK-R28, TSK-R29]. Chưa có kỳ vọng: hộp thoại xác nhận, Undo ([Q-01](chua-ro.md)).

**KB-T16 Người chỉ đọc.** Given qa_reader. When GET, sửa, xóa DT1.
- Then GET được, sửa và xóa bị từ chối [PRJ-R25, TSK-R28].

**KB-T17 Tìm và lọc.** Given DT1..DT3. When `GET /tasks?s=mo%20ta%20mau`; `GET /tasks?sort_by=priority&order_by=ngang`.
- Then lần 1 có DT1 [TSK-R40]; lần 2 lỗi 400/4014 [TSK-R42].

**KB-T18 Quick Add Magic.** When List view DP1 nhập `KB nhanh *kb-qam !2`, bấm "Add".
- Then label `kb-qam` được tạo và gắn [TSK-R48]; priority 2 [TSK-R49].

**KB-T19 Tắt phân tích.** When nhập `"Buy milk tomorrow"` (có ngoặc kép).
- Then title giữ nguyên chữ, không đặt due [TSK-R50].

**KB-T20 Dashboard.** Given Default project của D1. When `/` nhập `tu dashboard`, Enter.
- Then task nằm ở project mặc định [TSK-R47]; trong danh sách trang chủ DT2 (quá hạn) đứng trước DT1 [TSK-R45, TSK-R54].
