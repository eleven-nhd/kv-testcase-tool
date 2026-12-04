# Nghiệp vụ: Task (nhãn, danh sách, lọc, nhập nhanh)

[Mục lục](index.md) · [Task chính](nghiep-vu-task.md) · [Màn hình](man-hinh-task.md) · [Kịch bản](kich-ban.md) · [Chưa rõ](chua-ro.md)

## Label

- **TSK-R30** [Tài liệu] Một label dùng được cho task ở nhiều project.
  [raw](raw/help_labels.html) · https://vikunja.io/help/labels · «so the same label can be used on tasks in different projects.»
- **TSK-R31** [Tài liệu] Gõ tên mới khi thêm label vào task thì label được tạo.
  [raw](raw/help_labels.html) · https://vikunja.io/help/labels · «When adding a label to a task, you can type a new label name and Vikunja will create it for you if it does not already exist.»
- **TSK-R32** [Tài liệu] Chỉ người tạo được sửa hoặc xóa label.
  [raw](raw/help_labels.html) · https://vikunja.io/help/labels · «Only the creator can edit or delete a label.»
- **TSK-R33** [Tài liệu] Người khác gắn/gỡ label được nếu có quyền ghi task.
  [raw](raw/help_labels.html) · https://vikunja.io/help/labels · «Everyone else can add it to tasks and remove it from tasks, as long as they have write access to those tasks»
- **TSK-R34** [Tài liệu] (v2) Title label dài 1..250.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Label) · «"title":{"description":"The title of the label. You'll see this one on tasks associated with it.","maxLength":250,"minLength":1,"type":"string"}»
- **TSK-R35** [Tài liệu] Gắn label đã có trên task: lỗi 8001.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>8001</td><td>403</td><td>This label already exists on that task.</td>»
- **TSK-R36** [Tài liệu] Label không tồn tại: 8002; không có quyền với label: 8003.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>8002</td><td>404</td><td>The label does not exist.</td></tr><tr><td>8003</td><td>403</td><td>The user does not have access to this label.</td>»
- **TSK-R37** [Tài liệu] (v2) Trường `labels` của task chỉ đọc; thêm/gỡ qua endpoint label-task.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Task) · «The labels on this task. Read-only here; use the label-task endpoints to add or remove labels.»

## Danh sách, sắp xếp, lọc, tìm

- **TSK-R38** [Tài liệu] List view mặc định ẩn task đã xong.
  [raw](raw/help_views.html) · https://vikunja.io/help/views · «By default, done tasks are hidden in the list view. You can change that by editing the view filter.»
- **TSK-R39** [Tài liệu] List view sắp theo một trường mỗi lần.
  [raw](raw/help_views.html) · https://vikunja.io/help/views · «The list view sorts by one field at a time.»
- **TSK-R40** [Tài liệu] (v1) API: `s` tìm chữ trong title và description, không dùng chung với `filter`.
  [raw](raw/docs_filters.html) · https://vikunja.io/docs/filters · «<td><code>s</code></td><td>Simple text search across task titles and descriptions. Cannot be combined with <code>filter</code>.</td>»
- **TSK-R41** [Tài liệu] API: `filter_include_nulls=true` thì gồm cả task không có giá trị ở trường lọc.
  [raw](raw/docs_filters.html) · https://vikunja.io/docs/filters · «<td><code>filter_include_nulls</code></td><td>When <code>true</code>, includes tasks where the filtered field has no value set.»
- **TSK-R42** [Tài liệu] Hướng sắp xếp sai: lỗi 400, mã 4014.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>4014</td><td>400</td><td>The task sort order is invalid.</td></tr>»
- **TSK-R52** [Tài liệu] Trường task không hợp lệ: lỗi 400, mã 4016.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>4016</td><td>400</td><td>Invalid task field.</td>»
- **TSK-R53** [Tài liệu] Biểu thức filter không hợp lệ: lỗi 400, mã 4024.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>4024</td><td>400</td><td>The provided filter expression is invalid.</td>»
- **TSK-R54** [Tài liệu] Dashboard: các task còn lại (không quá hạn) xếp theo due gần nhất trước.
  [raw](raw/help_dashboard.html) · https://vikunja.io/help/dashboard · «Remaining tasks are sorted with the closest due date on top.»
- **TSK-R43** [Tài liệu] (v2) `per_page` vượt `max_items_per_page` bị giới hạn lại, không lỗi.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (tasks-list) · «silently capped at it; asking for more is not an error.»
- **TSK-R44** [Tài liệu] (v1) Endpoint phân trang trả header số trang và số mục.
  [raw](raw/api-v1-docs.json.txt) · http://localhost:3457/api/v1/docs.json (info) · «Every endpoint capable of pagination will return two headers:»
- **TSK-R45** [Tài liệu] Dashboard sắp theo due date: task quá hạn lên đầu.
  [raw](raw/help_dashboard.html) · https://vikunja.io/help/dashboard · «<li><strong>Overdue tasks</strong> appear first.</li>»
- **TSK-R46** [Tài liệu] Upcoming mặc định hiện task chưa xong có hạn từ hôm nay đến tuần sau.
  [raw](raw/help_dashboard.html) · https://vikunja.io/help/dashboard · «By default it displays incomplete tasks due between today and next week.»
- **TSK-R47** [Tài liệu] Tạo task từ dashboard thì vào project mặc định.
  [raw](raw/help_dashboard.html) · https://vikunja.io/help/dashboard · «Tasks created from the dashboard are added to your <strong>default project</strong>.»

## Quick Add Magic (ô nhập title trên UI)

- **TSK-R48** [Tài liệu] `*tên` gắn label; chưa có thì tạo.
  [raw](raw/help_quick-add-magic.html) · https://vikunja.io/help/quick-add-magic · «If the label doesn’t exist yet, Vikunja creates it for you.»
- **TSK-R49** [Tài liệu] `!` kèm số 1..5 đặt priority.
  [raw](raw/help_quick-add-magic.html) · https://vikunja.io/help/quick-add-magic · «Set a priority by typing <code>!</code> followed by a number from 1 (low) to 5 (urgent).»
- **TSK-R50** [Tài liệu] Bọc cả title trong ngoặc kép để tắt phân tích.
  [raw](raw/help_quick-add-magic.html) · https://vikunja.io/help/quick-add-magic · «wrap the entire title in quotes to disable parsing:»

API (v1): `GET /tasks`, `GET /projects/{id}/views/{view}/tasks`, `GET/PUT /labels`, `GET/POST/DELETE /labels/{id}`, `GET/PUT /tasks/{task}/labels`, `DELETE /tasks/{task}/labels/{label}`.
