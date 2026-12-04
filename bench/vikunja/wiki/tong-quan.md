# Tổng quan: khái niệm, thuật ngữ, vai trò

[Mục lục](index.md) · [Chạy và dữ liệu](chay-va-du-lieu.md)

App được test: **Vikunja v2.7.0** (quản lý công việc), web UI kèm REST API. Tên nút, trường, màn hình giữ nguyên tiếng Anh.

## Khái niệm

- **GEN-R01** [Tài liệu] Task là đơn vị cơ bản; mỗi việc nằm trong một project.
  [raw](raw/help_tasks.html) · https://vikunja.io/help/tasks · «Every to-do item, action item, or piece of work lives as a task inside a <a href="/help/projects">project</a>.»
- **GEN-R02** [Tài liệu] Inbox là project để ghi nhanh rồi chuyển task sang project khác.
  [raw](raw/help_projects.html) · https://vikunja.io/help/projects · «Use Inbox as a quick capture space, then move tasks into other projects later.»
- **GEN-R03** [Tài liệu] Saved filter khác project: là góc nhìn cá nhân gom task từ mọi project.
  [raw](raw/help_projects.html) · https://vikunja.io/help/projects · «is a personal view that shows matching tasks from across all your projects.»
- **GEN-R04** [Tài liệu] Mỗi project bắt đầu với bốn view mặc định, đổi bằng tab ở đầu project.
  [raw](raw/help_views.html) · https://vikunja.io/help/views · «Every project starts with four default views, and you switch between them using the tabs at the top of the project.»
- **GEN-R05** [Tài liệu] Label thuộc về người tạo, không thuộc project.
  [raw](raw/help_labels.html) · https://vikunja.io/help/labels · «Labels belong to the person who created them, not to a project.»

## Vai trò và quyền

- **GEN-R06** [Tài liệu] Quyền chia sẻ project là số nguyên: 0 Read only, 1 Read and write, 2 Admin.
  [raw](raw/docs_permissions.html) · https://vikunja.io/docs/permissions · «<td>0 (Default)</td><td>Read only. Anything which is shared with this permission cannot be edited.</td></tr><tr><td>1</td><td>Read and write. Projects shared with this permission can be read and written to by the team or user.</td></tr><tr><td>2</td><td>Admin.»
- **GEN-R07** [Tài liệu] Chia sẻ mặc định là Read only.
  [raw](raw/help_permissions.html) · https://vikunja.io/help/permissions · «This is the default when you share a project.»

Chi tiết quyền: PRJ-R22, PRJ-R25, PRJ-R26 trong [nghiep-vu-project.md](nghiep-vu-project.md).

## API

- **GEN-R08** [Tài liệu] v1 có cách dùng verb khác thường: `PUT` để tạo, `POST` để cập nhật.
  [raw](raw/docs_api-v2.html) · https://vikunja.io/docs/api-v2 · «v1 has an unusual verb mapping: <code>PUT</code> creates and <code>POST</code> updates.»
- **GEN-R09** [Tài liệu] Đặc tả v1 (Swagger) nằm ở `/api/v1/docs.json`.
  [raw](raw/docs_api-documentation.html) · https://vikunja.io/docs/api-documentation · «The specification is hosted at <code>/api/v1/docs.json</code>.»

## Thuật ngữ

| Tên trên app/đặc tả | Nghĩa |
|---|---|
| Project, Parent Project, sub-project | dự án, dự án cha, dự án con |
| Archive / Un-Archive | lưu trữ / bỏ lưu trữ |
| Project Identifier | mã ngắn của project (ghép số task: `QA-1`) |
| Task, Done | công việc, đã xong |
| Due Date / Start Date / End Date | hạn / ngày bắt đầu / ngày kết thúc |
| Priority | ưu tiên (`priority` số) |
| Progress | tiến độ (`percent_done`) |
| Label | nhãn |
| View: List, Gantt, Table, Kanban | các cách hiển thị task |
| Bucket | cột Kanban (`To-Do`, `Doing`, `Done` [Quan sát: app 2.7.0]) |

## Phạm vi

Sâu: **Project** (tạo, sửa, lưu trữ, xóa) và **Task** (tạo, sửa, hoàn thành, hạn, ưu tiên, nhãn, xóa, danh sách).

Chỉ liệt kê tên, chưa viết wiki: Sharing & Teams, Saved Filters, Kanban (quản lý bucket), Gantt, Comments, Attachments, Assignees, Reminders (UI), Task Relations, Subscriptions/Notifications, Search & quick actions (chỉ ghi cách mở), Settings, Two-factor authentication, Import & Export, API Tokens, Webhooks, CalDAV, Views (tùy biến), Background, Link shares, Desktop/Mobile, MCP.
