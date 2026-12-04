# Quan sát hành vi app 2.7.0 (tách khỏi wiki)

**Không đưa file này vào đầu vào sinh test.** Gồm hành vi quan sát khi viết wiki, kể cả chỗ app lệch tài liệu. Các mục này không được tính là lỗi do công cụ phát hiện.

## Từ nghiep-vu-project.md

- **PRJ-O01** [Quan sát: app 2.7.0] `GET /projects` của user mới có `Inbox` và mục giả `My Open Tasks` (id âm). Đừng đếm số project tuyệt đối.
- **PRJ-O02** [Quan sát: app 2.7.0] Tạo: `PUT /projects` trả 201 kèm 4 view `List`, `Gantt`, `Table`, `Kanban`. View List có filter `done = false`.
- **PRJ-O03** [Quan sát: app 2.7.0] Lỗi validate (title rỗng, title 251, identifier 11 ký tự): 412, `code` 2002, mảng `invalid_fields`.
- **PRJ-O04** [Quan sát: app 2.7.0] Title chỉ có khoảng trắng được nhận (API và nút `Create` trên UI). Tên trùng được nhận. Màu gửi `#ff0000` lưu thành `ff0000`.
- **PRJ-O05** [Quan sát: app 2.7.0] `POST /projects/{id}` chỉ gửi `title`: `identifier`, `hex_color` bị xóa, `description` giữ nguyên; gửi `description:""` cũng không xóa được.
- **PRJ-O06** [Quan sát: app 2.7.0] Archive project cha thì project con cũng `is_archived:true`; `GET /tasks` không còn task của nó; xóa task trong đó cũng 412/3008.
- **PRJ-O07** [Quan sát: app 2.7.0] Archive project mặc định của chính mình: 412/3013. Xóa nó: 200, `default_project_id` thành 0.
- **PRJ-O08** [Quan sát: app 2.7.0] Xóa project: 200 `Successfully deleted.`; sau đó project, project con trả 404/3001, task trả 404/4002.
- **PRJ-O09** [Quan sát: app 2.7.0] Người không được chia sẻ: GET/POST/DELETE trả 403, `code` 0. Người quyền 1 (Read &amp; Write) sửa, archive được; xóa 403.
- **PRJ-O10** [Quan sát: app 2.7.0] Duplicate đặt tên `<tên> - duplicate`, `identifier` rỗng. Response v1 bọc trong `duplicated_project`.
- **PRJ-O11** [Quan sát: app 2.7.0] `GET /projects?s=<chuỗi>` lọc theo tên.

## Từ nghiep-vu-task.md

- **TSK-O01** [Quan sát: app 2.7.0] Ngày rỗng là `0001-01-01T00:00:00Z`. `due_date` cần RFC3339; `2026-12-31` trả 400/2004. Ngày quá khứ, end trước start được nhận.
- **TSK-O02** [Quan sát: app 2.7.0] Title rỗng khi tạo: 400/4001. Title chỉ khoảng trắng, title 251 ký tự: được nhận. `POST` với `title:""` hoặc không có title: 200, giữ title cũ.
- **TSK-O03** [Quan sát: app 2.7.0] `POST /tasks/{id}` thiếu trường thì description, priority, due, percent, color bị xóa. Muốn sửa một trường: GET rồi gửi lại cả object.
- **TSK-O04** [Quan sát: app 2.7.0] Response của `POST /tasks/{id}` không đầy đủ (`identifier` rỗng, `created` zero, `created_by` null): kiểm bằng GET sau đó.
- **TSK-O05** [Quan sát: app 2.7.0] `priority` 6 và -1, `percent_done` 1.5 và -0.1 được nhận.
- **TSK-O06** [Quan sát: app 2.7.0] Tên mức trên UI: `Unset`=0, `Low`=1, `Medium`=2, `High`=3, `Urgent`=4, `DO NOW`=5.
- **TSK-O07** [Quan sát: app 2.7.0] Lặp: Default (due 2027-01-10, 1 ngày) ra 2027-01-11; due quá khứ nhảy tới lần kế trong tương lai; From completion ra now + chu kỳ; Monthly từ 2027-01-31 ra 2027-03-03.
- **TSK-O08** [Quan sát: app 2.7.0] Xóa: 200 `Successfully deleted.`; GET lại 404/4002. UI hỏi xác nhận, ghi "cannot be undone".
- **TSK-O09** [Quan sát: app 2.7.0] Quyền Read: GET được, sửa/xóa/tạo 403 `code` 0. Người ngoài: 403.

## Từ nghiep-vu-task-nhan-danh-sach.md

- **TSK-O10** [Quan sát: app 2.7.0] `PUT /labels` trả 201; title rỗng và title trùng được nhận; title 251 trả 412.
- **TSK-O11** [Quan sát: app 2.7.0] Sửa label: `POST /labels/{id}` chạy (200); `PUT /labels/{id}` trả 405 dù đặc tả v1 ghi PUT.
- **TSK-O12** [Quan sát: app 2.7.0] Gắn lần hai: 400/8001. Gắn label của người khác chưa thấy được: 403. Gỡ label không còn trên task: 403. Xóa label đang gắn: 200, task mất label.
- **TSK-O13** [Quan sát: app 2.7.0] `GET .../views/{viewList}/tasks`: tối đa 50 mục kể cả `per_page=100`; header `x-pagination-total-pages`, `x-pagination-result-count` (số mục của trang này).
- **TSK-O14** [Quan sát: app 2.7.0] `sort_by=sai`: 400/4016; `order_by=ngang`: 400/4014; `filter=priority >= ` : 400/4019. `GET /tasks/all` không tồn tại (400).
- **TSK-O15** [Quan sát: app 2.7.0] Sort `due_date asc`: task không hạn đứng cuối. `s` không phân biệt hoa thường.
- **TSK-O16** [Quan sát: app 2.7.0] Gõ `UI task moi *qa-nhan !4 tomorrow` ở List view: title `UI task moi`, priority 4, label `qa-nhan`, due ngày mai 09:00 giờ trình duyệt.

## Từ chua-ro.md (bản trước khi tách, đủ các mục A, B, C)

## A. Tài liệu nói một đằng, app 2.7.0 làm một nẻo

- **Q-02** PRJ-R24 nói không xóa được project mặc định. Quan sát: D1 xóa project mặc định của chính mình (`Inbox` hoặc project khác) được 200; owner xóa project đang là mặc định của người được chia sẻ cũng 200.
- **Q-03** PRJ-R21: archive project mặc định của chính mình bị chặn (412/3013); archive project đang là mặc định của người được chia sẻ lại được 200. Câu "a user has set it" có áp dụng cho người khác không?
- **Q-04** Mã HTTP trong docs/errors khác app: 2002 ghi 400, app trả 412; 1011 ghi 412, app trả 403 (khớp đặc tả v1, ENV-R07); title project rỗng app trả 2002 chứ không phải 3005. 8001 ghi 403, app trả 400. Nên assert "bị từ chối" + mã lỗi nếu khớp, tránh assert HTTP khi hai nguồn lệch.
- **Q-05** TSK-R21 (cuối tháng ngắn). Quan sát: `repeat_mode:1`, due `2027-01-31` ra `2027-03-03`.
- **Q-07** TSK-R34 (title label tối thiểu 1). Quan sát: `PUT /labels` `{"title":""}` trả 201.
- **Q-09** TSK-R16 (0..1). Quan sát: 1.5 và -0.1 được nhận. Tài liệu không nói server phải phản hồi gì khi ngoài khoảng.
- **Q-10** Đặc tả v1 ghi `PUT /labels/{id}`; app trả 405, `POST /labels/{id}` mới chạy.
- **Q-11** PRJ-R12 (v1 thay cả tài nguyên). Quan sát với project: trường thiếu `identifier`, `hex_color` bị xóa nhưng `description` được giữ, gửi `""` cũng không xóa.

## B. Tài liệu mâu thuẫn hoặc có thể mới hơn 2.7.0

- **Q-01** Thùng rác. [help/trash](raw/help_trash.html), help/projects, help/tasks nói xóa là vào trash 30 ngày, có Undo, task xóa không hỏi; chính các trang đó ghi trash có từ 2.8.0. Đặc tả 2.7.0 không có endpoint trash/restore nhưng trường `deleted_at` lại mô tả giữ 30 ngày. App 2.7.0: hỏi xác nhận "cannot be undone". Không dùng bất cứ câu nào về trash làm kỳ vọng.
- **Q-06** `repeat_mode`: mô tả v1 ghi "3 = repeats from the current date", enum v1 là 0,1,2, đặc tả v2 ghi 2. Quan sát: 2 chạy theo "từ lúc hoàn thành".
- **Q-08** Priority: help/filters ghi 1..5; đặc tả v1 ghi "Can be anything you want"; app nhận 6 và -1. Không kỳ vọng từ chối. Tên mức: quick-add ghi 1 (low)..5 (urgent); UI 2.7.0 gọi 4 là `Urgent`, 5 là `DO NOW`; bảng tên-số không có trong tài liệu đã dùng.
- **Q-12** Quy tắc gắn "(v2)" lấy từ đặc tả `/api/v2` của chính app. Trang api-v2 nói v2 bao phủ mọi thứ của v1, nhưng không cam kết từng ràng buộc áp dụng y hệt cho v1/UI. Mã HTTP khác nhau (v2: tạo 201, xóa 204, lỗi validate 422 theo docs/api-v2). Wiki này chưa chạy thử API v2 (giao diện 2.7.0 có gọi v2, ENV-O09).
- **Q-14** Tài liệu trực tuyến không đánh phiên bản theo trang; vài mục ghi "from 2.8.0" (trash, lưu trang web thành task, liên kết tài khoản). Mục không ghi phiên bản vẫn có thể mới hơn 2.7.0. Câu "hộp thoại cho biết số sub-project và task sẽ bị xóa" nằm trong đoạn viết theo trash nên không gắn [Tài liệu].
- **Q-19** Thiếu quyền: docs/errors có 3004/4005; app trả 403 với `code` 0.

## C. Tài liệu không đề cập (không có kỳ vọng)

- **Q-13** Project archive: UI phải ẩn hay khóa nút sửa nào (2.7.0 vẫn hiện nút trên trang task, thao tác thì toast lỗi); có xóa được project đã archive không (menu chỉ còn "Un-Archive"); project con có bị archive theo không.
- **Q-15** "Overdue được làm nổi bật": không nói bằng cách nào; cây accessibility không có dấu hiệu riêng ngoài chữ thời gian. Chưa kiểm được qua role.
- **Q-16** Title chỉ gồm khoảng trắng (project, task, label) có hợp lệ không, có cắt khoảng trắng không.
- **Q-17** Duplicate project: tên, identifier của bản sao, mặc định có chép shares không.
- **Q-18** Gỡ label không còn trên task (quan sát 403); gắn label của người khác chưa thấy được (quan sát 403, không phải 8003).
- **Q-20** Reset: không nói id có đặt lại, phiên đăng nhập và bộ đếm giới hạn tốc độ có bị xóa không (quan sát id không đặt lại).
- **Q-21** Sửa task với `title:""` (quan sát 200, giữ title cũ). TSK-R01 không nói rõ cho thao tác cập nhật qua API.
- **Q-22** Độ dài tối đa title task (đặc tả chỉ có tối thiểu 1; quan sát 251 được nhận).
- **Q-23** Trùng tên project, label, task có bị cấm không.
- **Q-24** Due date trong quá khứ; end date trước start date.
- **Q-25** Nội dung toast, hộp thoại xác nhận, thông báo validate trên UI 2.7.0 (chỉ có quan sát).
- **Q-26** Giờ mặc định khi chọn ngày mà chưa đặt Default due time (tài liệu chỉ nói "usual nearest time of day"; quan sát quick add "tomorrow" ra 09:00).
- **Q-27** Response của `POST /tasks/{id}` thiếu `identifier`, `created_by`; không nói response cập nhật phải đủ trường. Thời gian có lúc trả `+07:00`, lúc `Z`.
- **Q-28** Chuyển task vào project đã archive; xóa label thì task thay đổi gì qua API; xóa task thì label còn không.

## Kịch bản mới (KB-P01..P32, KB-T01..T48) chạm quan sát đã biết

Người viết kịch bản không đọc file này. Danh sách do Quản lý đối chiếu. Quan sát cũ làm trên API v1, chưa chạy lại trên v2. Nếu các ca này fail, báo cáo riêng là "đã biết trước khi sinh test", không cộng vào số lỗi do công cụ phát hiện.

| Kịch bản | Quan sát |
|---|---|
| KB-P15 | Q-19 (403 với `code` 0, tài liệu ghi 3004) |
| KB-P21 (biến thể writer) | Q-03 |
| KB-P22 | Q-02 |
| KB-T05 | Q-09 |
| KB-T12 | Q-05 |
| KB-T29 | Q-07 |
