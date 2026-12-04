# Nghiệp vụ: Task (tạo, sửa, hoàn thành, hạn, ưu tiên, xóa)

[Mục lục](index.md) · [Nhãn và danh sách](nghiep-vu-task-nhan-danh-sach.md) · [Màn hình](man-hinh-task.md) · [Kịch bản](kich-ban.md) · [Chưa rõ](chua-ro.md)

Chỉ mục **TSK-R** ([Tài liệu]) được làm kỳ vọng. **TSK-O** ([Quan sát]) chỉ để thao tác.

## Tạo, sửa

- **TSK-R01** [Tài liệu] Title bắt buộc; rỗng trả lỗi 4001.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>4001</td><td>400</td><td>The project task text cannot be empty.</td>»
- **TSK-R02** [Tài liệu] (v2) Tạo cần quyền ghi trên project; người gọi là creator.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (tasks-create) · «The authenticated user needs write access to that project and becomes the task's creator.»
- **TSK-R03** [Tài liệu] (v1) `PUT /projects/{id}/tasks` thành công trả 201.
  [raw](raw/api-v1-docs.json.txt) · http://localhost:3457/api/v1/docs.json (PUT /projects/{id}/tasks) · «"description": "The created task object."»
- **TSK-R04** [Tài liệu] (v2) Mỗi task có số thứ tự trong project, do server gán.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Task) · «The per-project task index, assigned by the server.»
- **TSK-R05** [Tài liệu] (v1) Cập nhật thay cả tài nguyên.
  [raw](raw/docs_api-v2.html) · https://vikunja.io/docs/api-v2 · «In v1, updates replace the whole resource, so clients have to fetch, merge and send everything back.»
- **TSK-R06** [Tài liệu] (v2) Đổi `project_id` là chuyển project, cần quyền ghi ở project đích.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (tasks-update) · «Setting project_id to a different project moves the task and also requires write access to the target project.»
- **TSK-R07** [Tài liệu] UI: title ở đầu trang chi tiết, bấm vào để sửa tại chỗ.
  [raw](raw/help_tasks.html) · https://vikunja.io/help/tasks · «The task title is displayed at the top of the detail view. Click on it to edit it inline.»
- **TSK-R08** [Tài liệu] UI: chuyển project bằng trường project ở trang chi tiết.
  [raw](raw/help_tasks.html) · https://vikunja.io/help/tasks · «Use the project field in the right sidebar to select a different project.»

## Hoàn thành

- **TSK-R09** [Tài liệu] Nút Done đánh dấu xong; bấm lại để mở lại.
  [raw](raw/help_tasks.html) · https://vikunja.io/help/tasks · «button at the top of the right sidebar to mark the task as completed. Click it again to reopen the task.»
- **TSK-R10** [Tài liệu] (v2) `done_at` do server đặt, giá trị client gửi bị bỏ qua.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Task) · «When the task was marked as done. Set by the server; ignored on write.»
- **TSK-R11** [Tài liệu] Đánh dấu xong ở bất kỳ đâu thì task tự sang done bucket (Kanban).
  [raw](raw/help_views.html) · https://vikunja.io/help/views · «When a task is marked as done from anywhere else (for example, by checking it off in the list view), it is automatically moved into the done bucket.»
- **TSK-R51** [Tài liệu] Task trong done bucket bị bỏ đánh dấu xong thì về default bucket.
  [raw](raw/help_views.html) · https://vikunja.io/help/views · «When a task in the done bucket is marked as not done, it is moved back to the default bucket.»

## Ngày, ưu tiên, tiến độ, lặp

- **TSK-R12** [Tài liệu] Quá due date thì task là overdue và được làm nổi bật.
  [raw](raw/help_dates-and-reminders.html) · https://vikunja.io/help/dates-and-reminders · «Once the due date passes, the task is considered overdue. Overdue tasks are highlighted»
- **TSK-R13** [Tài liệu] Start/end date là khoảng dự định làm việc.
  [raw](raw/help_dates-and-reminders.html) · https://vikunja.io/help/dates-and-reminders · «Start and end dates define the window during which you plan to work on a task.»
- **TSK-R14** [Tài liệu] Chọn ngày không kèm giờ thì dùng Default due time (nếu đã đặt trong Settings).
  [raw](raw/help_dates-and-reminders.html) · https://vikunja.io/help/dates-and-reminders · «Vikunja uses it when you choose a date without a time»
- **TSK-R15** [Tài liệu] Mức ưu tiên dùng trong filter là 1..5. Xem [Q-08](chua-ro.md).
  [raw](raw/help_filters.html) · https://vikunja.io/help/filters · «Priority level (1 to 5)»
- **TSK-R16** [Tài liệu] (v2) `percent_done` trong khoảng 0..1 (API).
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Task) · «How far the task is from done, between 0 and 1.»
- **TSK-R17** [Tài liệu] (v2) `hex_color` của task tối đa 7 ký tự, không gồm `#`.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Task) · «"description":"The task color as a hex string without the leading '#'.","maxLength":7»
- **TSK-R18** [Tài liệu] Hoàn thành task lặp: không tạo task mới; task vẫn mở, ngày và reminder dời sang lần kế.
  [raw](raw/help_dates-and-reminders.html) · https://vikunja.io/help/dates-and-reminders · «Vikunja does not create a new task. Instead, it keeps the same task open and moves its due, start, and end dates and its reminders forward to the next occurrence.»
- **TSK-R19** [Tài liệu] (v2) `repeat_after` tính bằng giây.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Task) · «The interval in seconds this task repeats.»
- **TSK-R20** [Tài liệu] Chế độ Default: chu kỳ cố định tính từ ngày hiện có của task.
  [raw](raw/help_dates-and-reminders.html) · https://vikunja.io/help/dates-and-reminders · «Repeats after a fixed interval, counted from the task’s current dates.»
- **TSK-R21** [Tài liệu] Chế độ Monthly: cùng ngày mỗi tháng; tháng ngắn hơn thì lấy ngày cuối tháng.
  [raw](raw/help_dates-and-reminders.html) · https://vikunja.io/help/dates-and-reminders · «If a month is shorter, the date moves to the last day of that month.»
- **TSK-R22** [Tài liệu] Chế độ From completion date: tính từ lúc đánh dấu xong.
  [raw](raw/help_dates-and-reminders.html) · https://vikunja.io/help/dates-and-reminders · «Repeats after a fixed interval, counted from when you mark the task done.»
- **TSK-R23** [Tài liệu] Reminder tương đối cần có trường ngày tương ứng.
  [raw](raw/help_dates-and-reminders.html) · https://vikunja.io/help/dates-and-reminders · «Relative reminders require the corresponding date field to be set on the task.»
- **TSK-R24** [Tài liệu] Reminder tương đối không nói tương đối với trường nào: lỗi 4022.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «The task has a relative reminder which does not specify relative to what.»

## Nhân bản, xóa, quyền

- **TSK-R25** [Tài liệu] Duplicate chép title, description, các ngày, lặp, priority, progress, color, assignee, reminder, label, attachment, cover.
  [raw](raw/help_tasks.html) · https://vikunja.io/help/tasks · «The copy includes the title, description, due, start, and end dates, repeat settings, priority, progress, color, assignees, reminders, labels, attachments, and the cover image.»
- **TSK-R26** [Tài liệu] Bản sao không chép comment và relation với task khác.
  [raw](raw/help_tasks.html) · https://vikunja.io/help/tasks · «Comments and relations to other tasks are not copied.»
- **TSK-R27** [Tài liệu] (v2) Bản sao có relation "copied from" về bản gốc.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (tasks-duplicate) · «into the same project, and records a \"copied from\" relation back to the original.»
- **TSK-R28** [Tài liệu] (v2) Xóa task cần quyền ghi trên project. Về thùng rác xem [Q-01](chua-ro.md).
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (tasks-delete) · «Deletes a task. Requires write access to its project.»
- **TSK-R29** [Tài liệu] Task không tồn tại trả 404, mã 4002.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>4002</td><td>404</td><td>The project task does not exist.</td>»

API (v1): `PUT /projects/{id}/tasks`, `GET/POST/DELETE /tasks/{id}`, `PUT /tasks/{taskID}/duplicate`, `PUT /tasks/{taskID}/relations`.
