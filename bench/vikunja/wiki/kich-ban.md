# Kịch bản Given/When/Then

[Mục lục](index.md) · [Dữ liệu D*, DP*, DT*](chay-va-du-lieu.md) · [Màn hình](man-hinh.md) · [Màn hình task](man-hinh-task.md) · [Chưa rõ](chua-ro.md)

**Then** chỉ lấy từ quy tắc [Tài liệu] (mã trong ngoặc vuông) hoặc đặc tả [raw/api-v2-openapi.json.txt](raw/api-v2-openapi.json.txt) (tên operationId, schema). "Chưa có kỳ vọng": không assert phần đó.

## Quy ước

- Given mặc định: reset + seed, đăng nhập D1; đăng nhập và seed làm như [chay-va-du-lieu.md](chay-va-du-lieu.md). `owner`, `writer`, `reader` = qa_owner, qa_writer, qa_reader. Id lấy từ response.
- [api]: gọi `/api/v2`, header `Authorization: Bearer <token>`; PATCH dùng `Content-Type: application/merge-patch+json`. `{p}`, `{p2}`, `{t1}`..`{t3}`, `{l}` = id của DP1, DP2, DT1..DT3, DL1. [ui]: thao tác trên giao diện, được kiểm lại bằng GET.
- Mã thành công lấy theo operationId (tạo, nhân bản 201; đọc, sửa 200; xóa 204).
- **Bị từ chối** = status không phải 2xx và owner đọc lại thấy dữ liệu không đổi, không có gì được tạo. `code` (schema VikunjaErrorModel) chỉ assert khi Then ghi; HTTP lỗi chỉ assert khi Then ghi (400/403/404). 412 của bảng lỗi không assert trên v2, mã lỗi quyền không ghi thì không assert ([Q-12, Q-19](chua-ro.md)).
- **Biên ràng buộc dữ liệu** (độ dài, khoảng giá trị): mép hợp lệ được nhận và đọc lại đúng; ngay ngoài mép bị từ chối. Không assert HTTP và `code`, kể cả title rỗng (3005, 4001) vì ràng buộc schema có thể chặn trước (Q-12). Ngoại lệ chỉ khi quy tắc nói khác (TSK-R43). Priority 1..5 là miền của filter và cú pháp nhập nhanh: ngoài miền chưa có kỳ vọng ([Q-08](chua-ro.md)).

## Project (quy tắc PRJ: [nghiep-vu-project.md](nghiep-vu-project.md))

- **KB-P01** [api] Tạo project. Given D1. When `POST /projects` `{"title":"KB moi","identifier":"KB1"}`; GET project, `/projects/{id}/views`, buckets của view kanban; tạo một task trong đó.
  - Then 201 (projects-create); owner là qa_owner [PRJ-R02]; có bốn view [GEN-R04, PRJ-R04]; view kanban có ít nhất một bucket [PRJ-R04]; `identifier` của task là `KB1-<index>` [PRJ-R07, schema Task].
- **KB-P02** [api] Biên title. When tạo với title `""`, `"a"`, `"a"×250`, `"a"×251`; PATCH DP1 với `""` và `"a"×251`.
  - Then 1 và 250 ký tự được nhận; rỗng và 251 bị từ chối, DP1 giữ title [PRJ-R05, PRJ-R06].
- **KB-P03** [api] Biên identifier. When tạo các project với identifier `""`, `"ABCDEFGHIJ"`, `"ABCDEFGHIJK"`.
  - Then rỗng và 10 ký tự được nhận; 11 ký tự bị từ chối [PRJ-R07, schema Project].
- **KB-P04** [api] Biên màu. When tạo với `hex_color` `"abcdef1"` (7), rồi `"abcdef12"` (8).
  - Then 7 được nhận; 8 bị từ chối [PRJ-R10].
- **KB-P05** [api] Trùng identifier. Given DP1 (`QA`). When owner tạo `{"title":"Trung","identifier":"QA"}`; reader tạo project riêng cùng identifier; owner PATCH DP2 `{"identifier":"QA"}`.
  - Then cả ba bị từ chối, `code` 3007 [PRJ-R08, PRJ-R09].
- **KB-P06** [api] Phân cấp. Given DP1, DP2. When `POST /projects` `{"title":"KB chau","parent_project_id":{p2}}`; tạo task trong đó; `GET /projects`.
  - Then 201 cho cả hai; `parent_project_id` = DP2; danh sách có đủ ba cấp [PRJ-R01, projects-list].
- **KB-P07** [api] Quyền tạo project con. Given D2. When reader, rồi writer `POST /projects` với `parent_project_id:{p}`.
  - Then reader bị từ chối; writer được 201 [PRJ-R03].
- **KB-P08** [api] Cha con sai. Given DP1, DP2, project "KB chau" là con DP2. When PATCH DP1 `parent_project_id` = DP1; = DP2; = "KB chau".
  - Then lần 1 `code` 3010 [PRJ-R14]; lần 2 và 3 `code` 3011 [PRJ-R15]; DP1 vẫn ở cấp gốc.
- **KB-P09** [api] Không tồn tại. When `GET /projects/999999999`.
  - Then 404, `code` 3001 [PRJ-R16].
- **KB-P10** [api] Sửa project. Given DP1. When GET rồi `PUT /projects/{p}` cả object, đổi `title:"QA Du an sua"`; sau đó PATCH `{"description":"mo ta moi"}`.
  - Then 200 (projects-update, patch-projects-read); GET thấy title và description mới, `identifier` giữ nguyên.
- **KB-P11** [api] Quyền sửa. Given D2. When reader PATCH title DP1; writer PATCH title DP1.
  - Then reader bị từ chối [PRJ-R25, PRJ-R13]; writer được 200 [PRJ-R26, PRJ-R13].
- **KB-P12** [api] Đổi cha cần admin. Given owner tạo "KB cha", chia sẻ cho writer quyền 1. When writer PATCH DP1 `parent_project_id` = "KB cha"; owner nâng writer lên quyền 2 ở cả DP1 và "KB cha" (project-users-update); writer làm lại.
  - Then lần đầu bị từ chối; lần sau 200 và cha đã đổi [PRJ-R13].
- **KB-P13** [api] Chỉ đọc. Given D2, reader. When GET DP1, DT1, `/tasks/{t1}/labels`; rồi tạo task trong DP1, PATCH DT1, DELETE DT1, gắn DL1 vào DT2, DELETE DP1.
  - Then ba lệnh GET được 200; mọi thay đổi bị từ chối [PRJ-R25, TSK-R02, TSK-R28, PRJ-R22].
- **KB-P14** [api] Đọc và ghi. Given D2, writer. When PATCH description DP1; tạo task, PATCH task đó, gắn DL1, xóa task đó.
  - Then lần lượt 200, 201, 200, 201, 204 [PRJ-R26, operationId tương ứng].
- **KB-P15** [api] Không được chia sẻ. Given owner tạo "KB rieng" không chia sẻ. When reader GET project đó.
  - Then 403, `code` 3004 [PRJ-R27].
- **KB-P16** [api] Quyền xóa. Given D2. When reader, writer `DELETE /projects/{p}`; owner nâng writer lên quyền 2; writer xóa lại.
  - Then hai lần đầu bị từ chối; lần sau 204 [PRJ-R22, PRJ-R13, projects-delete].
- **KB-P17** [api] Xóa kèm nội dung. Given thêm task "KB viec con" trong DP2. When `DELETE /projects/{p}`; GET DP1, DP2, DT1..DT3, "KB viec con", views của DP1.
  - Then 204; DP1, DP2 trả 404/3001 [PRJ-R23, PRJ-R16]; các task trả 404/4002 [PRJ-R23, TSK-R29]; GET views không trả 2xx [PRJ-R23]. Chưa có kỳ vọng: thùng rác ([Q-01](chua-ro.md)).
- **KB-P18** [api] Lưu trữ. Given DP1. When PATCH `{"is_archived":true}`; `GET /projects`; `GET /projects?is_archived=true`; GET DP1, DT1.
  - Then 200; danh sách mặc định không có DP1, có khi `is_archived=true` [PRJ-R17, PRJ-R20]; DP1, DT1 vẫn đọc được [PRJ-R17].
- **KB-P19** [api] Ghi lên project đã lưu trữ. Given DP1 đã lưu trữ. When tạo task; PATCH title DT1; PATCH DT3 `done:false`; DELETE DT1; gắn DL1 vào DT2; PATCH title DP1.
  - Then mỗi lệnh bị từ chối, `code` 3008 [PRJ-R19, PRJ-R17]. Chưa có kỳ vọng: xóa project đã lưu trữ, project con DP2 ([Q-13](chua-ro.md)).
- **KB-P20** [api] Bỏ lưu trữ. Given DP1 đã lưu trữ. When PATCH `{"is_archived":false}`; `GET /projects`; tạo task; PATCH DT1.
  - Then 200 và DP1 trở lại danh sách [PRJ-R18, PRJ-R20]; tạo 201, sửa 200 [PRJ-R18].
- **KB-P21** [api] Lưu trữ project mặc định. Given owner `PATCH /user/settings/general` `{"default_project_id":{p}}`. When owner lưu trữ DP1. Làm lại từ seed với writer là người đặt DP1 làm mặc định.
  - Then bị từ chối, `code` 3013, DP1 không lưu trữ [PRJ-R21].
- **KB-P22** [api] Xóa project mặc định. Given như KB-P21 (cả hai biến thể). When owner `DELETE /projects/{p}`.
  - Then bị từ chối, `code` 3012; DP1, DT1 vẫn đọc được [PRJ-R24].
- **KB-P23** [api] Nhân bản. Given DP1, DP2, DT1..DT3. When `POST /projects/{p}/duplicate` `{}`; lần khác `{"duplicate_shares":true}`.
  - Then 201, `duplicated_project` có id mới; bản sao có task cùng title, bốn view, project con [PRJ-R28]; chia sẻ writer, reader chỉ được chép khi `duplicate_shares:true` (projects-duplicate); DP1 không đổi. Chưa có kỳ vọng: tên, identifier bản sao ([Q-17](chua-ro.md)).
- **KB-P24** [api] Quyền nhân bản. Given D2, reader. When duplicate DP1 `{}`; duplicate DP1 với `parent_project_id:{p}`.
  - Then lần 1 được 201, owner bản sao là qa_reader; lần 2 bị từ chối (projects-duplicate).
- **KB-P25** [ui] Tạo project. Given D1. When `/projects` > "New project", Title `UI Du an moi`, "Create".
  - Then project xuất hiện, owner qa_owner [PRJ-R02]; đầu trang project có bốn tab view [GEN-R04, PRJ-R04].
- **KB-P26** [ui] Title rỗng khi sửa. Given DP1. When `/projects/{p}/settings/edit`, xóa Title, "Save".
  - Then title DP1 không đổi [PRJ-R06]. Chưa có kỳ vọng: thông báo ([Q-25](chua-ro.md)).
- **KB-P27** [ui] Writer sửa. Given writer. When sửa Title DP1 thành `QA writer sua`, "Save".
  - Then title mới được lưu và hiển thị [PRJ-R26].
- **KB-P28** [ui] Reader. Given reader. When mở DP1; thử đổi title, thêm task, đánh dấu xong DT1 bằng những gì giao diện cho phép.
  - Then thấy DT1, DT2; không thay đổi nào được lưu [PRJ-R25]. Chưa có kỳ vọng: nút ẩn hay khóa, thông báo.
- **KB-P29** [ui] Lưu trữ rồi bỏ. Given DP1. When menu "Archive" > "Do it!"; thử thêm task; menu "Un-Archive" > "Do it!"; thêm task `sau bo luu tru`.
  - Then khi lưu trữ DP1 không còn ở sidebar và không thêm được task [PRJ-R17, PRJ-R19]; bỏ lưu trữ từ cùng menu được, DP1 trở lại, task được tạo [PRJ-R18].
- **KB-P30** [ui] Xóa. Given DP1, DP2. When menu "Delete" > "Do it!".
  - Then DP1, DP2 không còn ở sidebar; API trả 404/3001 [PRJ-R23, PRJ-R16].
- **KB-P31** [ui] Nhân bản. Given DP1, DP2, DT1. When menu "Duplicate" > "Duplicate".
  - Then có project mới chứa bản sao task, view, project con [PRJ-R28]. Chưa có kỳ vọng: tên ([Q-17](chua-ro.md)).
- **KB-P32** [ui] Yêu thích. Given thêm project "KB yeu thich" (tạo sau DP1). When bấm "Mark this project as favorite" của nó ở sidebar.
  - Then project hiện ở đầu sidebar, phía trên DP1 [PRJ-R29].

## Task (quy tắc TSK: [nghiep-vu-task.md](nghiep-vu-task.md), [nhãn và danh sách](nghiep-vu-task-nhan-danh-sach.md))

- **KB-T01** [api] Tạo task. Given DP1. When `POST /projects/{p}/tasks` `{"title":"KB task"}`, rồi `{"title":"KB task 2"}`.
  - Then 201 (tasks-create); `created_by` là qa_owner [TSK-R02]; mỗi task có `index` do server gán, khác nhau và khác DT1..DT3 [TSK-R04].
- **KB-T02** [api] Biên title task. When tạo title `""`, `"a"`; PATCH DT1 `{"title":""}`.
  - Then 1 ký tự được nhận; rỗng bị từ chối khi tạo và sửa, DT1 giữ title [TSK-R01, schema Task, TaskReadOneBody]. Chưa có kỳ vọng: độ dài tối đa, chỉ khoảng trắng ([Q-22, Q-16](chua-ro.md)).
- **KB-T03** [api] Quyền tạo. Given D2, "KB rieng" của owner. When reader tạo task trong DP1; writer tạo trong DP1; writer tạo trong "KB rieng".
  - Then reader bị từ chối [TSK-R02, PRJ-R25]; writer trong DP1 được 201, là `created_by` [TSK-R02, PRJ-R26]; "KB rieng" bị từ chối [TSK-R02].
- **KB-T04** [api] Tạo đủ trường. When tạo `{"title":"KB du","description":"<p>x</p>","start_date":"2030-02-01T09:00:00Z","end_date":"2030-02-05T17:00:00Z","due_date":"2030-02-06T09:00:00Z","priority":4,"percent_done":0.5,"hex_color":"1a2b3c"}`; GET.
  - Then 201; các giá trị đọc lại đúng, gồm khoảng start/end [TSK-R13, schema Task]. Chưa có kỳ vọng: end trước start ([Q-24](chua-ro.md)).
- **KB-T05** [api] Biên tiến độ. When PATCH DT1 `percent_done` = 0; 1; -0.01; 1.01.
  - Then 0 và 1 được nhận; -0.01 và 1.01 bị từ chối [TSK-R16].
- **KB-T06** [api] Biên màu task. When PATCH DT1 `hex_color` = `"abcdef1"` (7); `"abcdef12"` (8).
  - Then 7 được nhận; 8 bị từ chối [TSK-R17].
- **KB-T07** [api] Sửa task. Given DT1, D2. When owner GET rồi `PUT /tasks/{t1}` cả object, đổi title; reader PATCH title; writer PATCH title.
  - Then owner 200, title mới, `due_date`, `priority`, `description` giữ nguyên (tasks-update); reader bị từ chối [PRJ-R25]; writer 200 [PRJ-R26].
- **KB-T08** [api] Chuyển project. Given "KB rieng" của owner. When writer PATCH DT1 `project_id` = "KB rieng"; owner làm cùng lệnh.
  - Then writer bị từ chối, DT1 vẫn ở DP1; owner được 200, `project_id` mới [TSK-R06].
- **KB-T09** [api] Hoàn thành, mở lại. Given DT1. When PATCH `{"done":true,"done_at":"2000-01-01T00:00:00Z"}`; GET; PATCH `{"done":false}`.
  - Then `done` true, `done_at` không phải giá trị đã gửi mà gần lúc gọi [TSK-R10]; mở lại được, `done` false [TSK-R09].
- **KB-T10** [api] Done bucket. Given view kanban của DP1 (`done_bucket_id`, `default_bucket_id`; 0 thì bucket trái nhất, schema ProjectView). When PATCH DT1 `done:true`; GET `?expand=buckets`; PATCH `done:false`; GET lại.
  - Then lần 1 DT1 ở done bucket [TSK-R11]; lần 2 ở default bucket [TSK-R51].
- **KB-T11** [api] Lặp mặc định. Given task mới: due `2030-01-10T10:00:00Z`, start `2030-01-08T10:00:00Z`, end `2030-01-09T10:00:00Z`, `repeat_after:604800`, `repeat_mode:0`, reminder tuyệt đối `2030-01-09T08:00:00Z`. When PATCH `done:true`.
  - Then số task trong DP1 không tăng, cùng task vẫn mở [TSK-R18]; due `01-17`, start `01-15`, end `01-16`, reminder `01-16T08:00` [TSK-R18, TSK-R19, TSK-R20].
- **KB-T12** [api] Lặp hằng tháng. Given các task `repeat_mode:1`, due (10:00Z) `2030-01-31`, `2028-01-31`, `2030-03-31`, `2030-03-15`, `2030-12-15`. When đánh dấu xong từng task.
  - Then due mới lần lượt `2030-02-28`, `2028-02-29`, `2030-04-30`, `2030-04-15`, `2031-01-15` [TSK-R21].
- **KB-T13** [api] Lặp từ ngày hoàn thành. Given task due `2030-01-10T10:00:00Z`, `repeat_mode:2`, `repeat_after:86400` (schema Task). When PATCH `done:true` lúc T.
  - Then task vẫn mở [TSK-R18]; due mới bằng T + 1 ngày, sai số 5 phút [TSK-R22, TSK-R19].
- **KB-T14** [api] Reminder tương đối hợp lệ. When tạo task có `due_date` và `reminders:[{"relative_to":"due_date","relative_period":-3600}]`.
  - Then 201, đọc lại còn reminder với `relative_to`, `relative_period` đã gửi [TSK-R23, schema TaskReminder]. Chưa có kỳ vọng: kết quả khi thiếu trường ngày tương ứng.
- **KB-T15** [api] Reminder thiếu mốc. When tạo task có `due_date` và `reminders:[{"relative_period":-3600}]`.
  - Then bị từ chối, `code` 4022 [TSK-R24].
- **KB-T16** [api] Nhân bản đầy đủ. Given task "KB goc" có description, start/end/due, `repeat_after:86400`, priority 4, percent_done 0.5, hex_color, reminder, assignee writer, DL1, một ảnh đính kèm đặt làm cover. When `POST /tasks/{id}/duplicate`.
  - Then 201, `duplicated_task` có id mới, cùng project (tasks-duplicate); có đủ title, description, ngày, lặp, priority, progress, màu, assignee, reminder, label, attachment, cover [TSK-R25]; có relation `copiedfrom` về bản gốc [TSK-R27].
- **KB-T17** [api] Không chép comment, relation. Given DT1 có một comment và relation `related` với DT2. When duplicate DT1.
  - Then bản sao không có comment, không có relation tới DT2 [TSK-R26]; chỉ thêm `copiedfrom` [TSK-R27]; DT1 còn comment và relation.
- **KB-T18** [api] Quyền nhân bản. Given D2. When reader, writer duplicate DT1.
  - Then reader bị từ chối; writer được 201 (tasks-duplicate).
- **KB-T19** [api] Xóa task. Given DT2, D2. When reader DELETE; writer DELETE; GET; DELETE lần nữa.
  - Then reader bị từ chối, writer 204 [TSK-R28]; GET và xóa lại trả 404/4002 [TSK-R29]. Chưa có kỳ vọng: thùng rác ([Q-01](chua-ro.md)).
- **KB-T20** [ui] Sửa title tại chỗ. Given DT1. When ở trang chi tiết bấm title, đổi `UI title moi`, Enter; tải lại.
  - Then title mới được giữ [TSK-R07].
- **KB-T21** [ui] Done và mở lại. Given DT1. When "Mark task done!", rồi "Mark as undone".
  - Then task chuyển xong rồi mở lại [TSK-R09]; khi xong có `done_at` [TSK-R10].
- **KB-T22** [ui] Kanban. Given DT1. When đánh dấu xong ở List view; mở Kanban; mở chi tiết "Mark as undone"; mở lại Kanban.
  - Then thẻ ở bucket done [TSK-R11]; sau đó về default bucket [TSK-R51].
- **KB-T23** [ui] Chuyển project. Given DT1. When ở trang chi tiết dùng "Move" chọn "QA Con".
  - Then DT1 thuộc DP2, không còn ở list DP1 [TSK-R08, TSK-R06].
- **KB-T24** [ui] Quá hạn. Given DT1 (hạn 2030), DT2 (hạn 2020). When mở List view DP1.
  - Then DT2 được làm nổi bật là quá hạn, DT1 không [TSK-R12]. Chưa có kỳ vọng: cách thể hiện ([Q-15](chua-ro.md)).
- **KB-T25** [ui] Đặt lặp. Given task mới due `2030-01-10`. When "Set Repeating Interval": mode "From completion date", 1 ngày; đánh dấu xong.
  - Then task vẫn mở [TSK-R18]; due mới khoảng lúc đánh dấu + 1 ngày [TSK-R22].
- **KB-T26** [ui] Nhân bản. Given DT1 có một comment. When "Duplicate".
  - Then bản sao có title, description, due, priority, label [TSK-R25]; không có comment [TSK-R26]; thể hiện quan hệ "copied from" [TSK-R27].
- **KB-T27** [ui] Writer xóa task. Given writer, DT2. When "Delete" > "Do it!".
  - Then DT2 không còn trong list [PRJ-R26, TSK-R28]; API trả 404/4002 [TSK-R29]. Chưa có kỳ vọng: hộp thoại, Undo (Q-01, Q-25).
- **KB-T28** [api] Label nhiều project. Given DL1 ở DT1, một task mới trong DP2. When `POST /tasks/{id}/labels` `{"label_id":{l}}`.
  - Then 201; cả hai task có DL1 [TSK-R30].
- **KB-T29** [api] Biên title label. When `POST /labels` title `""`, `"a"`, `"a"×250`, `"a"×251`; PATCH DL1 với `""`, `"a"×251`.
  - Then 1 và 250 được nhận; rỗng và 251 bị từ chối [TSK-R34].
- **KB-T30** [api] Chỉ người tạo. Given DL1, D2. When writer PATCH, DELETE DL1; owner PATCH, DELETE; GET DL1.
  - Then writer bị từ chối; owner 200, 204 [TSK-R32]; GET trả `code` 8002 [TSK-R36].
- **KB-T31** [api] Người khác gắn, gỡ. Given DL1 ở DT1 và DT2, D2. When writer gắn DL1 vào DT3, gỡ khỏi DT1; reader gỡ khỏi DT2.
  - Then writer 201, 204 [TSK-R33]; reader bị từ chối [TSK-R33, PRJ-R25]. Chưa có kỳ vọng: gỡ label không còn trên task ([Q-18](chua-ro.md)).
- **KB-T32** [api] Gắn trùng. Given DL1 đã ở DT1. When `POST /tasks/{t1}/labels` `{"label_id":{l}}`.
  - Then bị từ chối, `code` 8001 [TSK-R35].
- **KB-T33** [api] Label không có, không quyền. Given owner tạo label "kb-rieng" không gắn đâu. When `GET /labels/999999999`; writer GET "kb-rieng".
  - Then `code` 8002; `code` 8003 [TSK-R36].
- **KB-T34** [api] `labels` chỉ đọc. When PATCH DT2 `{"labels":[{"id":{l}}]}`; PATCH DT1 `{"labels":[]}`.
  - Then DT2 không được thêm DL1, DT1 không mất DL1 [TSK-R37]. Chưa có kỳ vọng: status.
- **KB-T35** [api] Tìm chữ. Given DT1..DT3. When `GET /tasks?q=mo%20ta%20mau`; `GET /tasks?q=qua%20han` (v2 dùng `q`, tasks-list).
  - Then lần 1 có DT1 (khớp description), không có DT2, DT3; lần 2 có DT2 (khớp title) [TSK-R40]. Chưa có kỳ vọng: dùng `q` cùng `filter`.
- **KB-T36** [api] Lọc và giá trị trống. When `GET /tasks?filter=due_date > now` (URL encode); thêm `filter_include_nulls=true`.
  - Then lần 1 có DT1, không có DT2, DT3; lần 2 có DT1, DT3, không có DT2 [TSK-R41, tasks-list].
- **KB-T37** [api] Lọc ưu tiên. Given thêm task "KB p1" priority 1. When `filter=priority = 1`; `filter=priority = 5`.
  - Then lần lượt trả "KB p1"; DT2 [TSK-R15, tasks-list]. Chưa có kỳ vọng: priority ngoài 1..5 ([Q-08](chua-ro.md)).
- **KB-T38** [api] Sắp xếp và tham số sai. When `sort_by=priority` với `order_by=desc`, `asc`; `order_by=ngang`; `sort_by=khong_co`; `filter=priority >`.
  - Then desc: DT2, DT1, DT3; asc: ngược lại (tasks-list); tiếp theo 400/4014 [TSK-R42]; 400/4016 [TSK-R52]; 400/4024 [TSK-R53].
- **KB-T39** [api] Biên phân trang. Given thêm 52 task (tổng 55). When `GET /tasks?per_page=50`; `per_page=51`; `per_page=50&page=2`.
  - Then 200; lần 1 và 2 trả 50 mục, `per_page` 50, không lỗi [TSK-R43, ENV-R09]; `total` 55, `total_pages` 2; trang 2 có 5 mục (schema PaginatedTask).
- **KB-T40** [ui] List ẩn task xong. Given DT1..DT3. When mở List view DP1; đánh dấu xong DT1; tải lại.
  - Then ban đầu thấy DT1, DT2, không thấy DT3; sau đó không thấy DT1 [TSK-R38].
- **KB-T41** [ui] Sắp theo một trường. Given DT1, DT2. When Sort "Title (A–Z)", Apply; rồi "Priority (Highest first)", Apply.
  - Then lần 1 DT1 trước DT2; lần 2 chỉ theo ưu tiên: DT2 trước DT1 [TSK-R39].
- **KB-T42** [ui] Thứ tự dashboard. Given thêm "KB han gan" due `2029-01-15T09:00:00Z`. When mở `/`.
  - Then thứ tự DT2 (quá hạn), "KB han gan", DT1 [TSK-R45, TSK-R54].
- **KB-T43** [ui] Tạo từ dashboard. Given Default project của owner là DP2 (đặt như KB-P21). When `/` nhập `tu dashboard`, Enter.
  - Then task nằm trong DP2 [TSK-R47].
- **KB-T44** [ui] Upcoming mặc định. Given task "KB sap toi" due hôm nay + 2 ngày, "KB xa" due + 30 ngày, "KB xong" due + 2 ngày đã xong. When mở `/tasks/by/upcoming`, không đổi tùy chọn.
  - Then thấy "KB sap toi"; không thấy "KB xa", "KB xong" [TSK-R46]. Chưa có kỳ vọng: task đúng ở mép "next week".
- **KB-T45** [ui] Tạo label khi gắn. Given DT2. When ở combobox "Type to add a label…" gõ `kb-moi`, chọn tạo mới; sau đó gắn `kb-moi` cho một task ở DP2.
  - Then label được tạo và gắn [TSK-R31]; dùng được ở project khác [TSK-R30].
- **KB-T46** [ui] Nhập nhanh label. Given DL1. When List view DP1 thêm `KB nhanh *kb-qam`; thêm `KB nhanh 2 *qa-nhan`.
  - Then `kb-qam` được tạo và gắn; task thứ hai được gắn DL1 [TSK-R48].
- **KB-T47** [ui] Nhập nhanh ưu tiên. When thêm `KB uu tien 1 !1`; `KB uu tien 5 !5`.
  - Then priority lần lượt 1 và 5 [TSK-R49]. Chưa có kỳ vọng: `!0`, `!6`.
- **KB-T48** [ui] Tắt phân tích. When thêm title có ngoặc kép bao ngoài: `"Buy milk tomorrow *kb-x !5"`.
  - Then title giữ nguyên chữ bên trong; không đặt due, priority, label [TSK-R50]. Chưa có kỳ vọng: dấu ngoặc có được lưu không.

## Quy tắc chưa có kịch bản

| Quy tắc | Lý do |
|---|---|
| PRJ-R11 | quy tắc v1 (mã 201 của `PUT /projects`); kịch bản dùng v2, mã lấy từ projects-create |
| PRJ-R12 | quy tắc v1 (cập nhật thay cả tài nguyên); v2 kiểm theo projects-update ở KB-P10 |
| TSK-R03 | quy tắc v1; v2 lấy mã từ tasks-create |
| TSK-R05 | quy tắc v1; v2 kiểm theo tasks-update ở KB-T07 |
| TSK-R14 | cần đặt Default due time trong Settings: module ngoài phạm vi, wiki chưa có locator, đặc tả v2 không có trường riêng |
| TSK-R44 | quy tắc v1 (header phân trang); v2 dùng envelope, kiểm ở KB-T39 |
