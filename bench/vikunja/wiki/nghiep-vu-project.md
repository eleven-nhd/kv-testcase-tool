# Nghiệp vụ: Project

[Mục lục](index.md) · [Màn hình](man-hinh.md) · [Kịch bản](kich-ban.md) · [Chưa rõ](chua-ro.md)

Chỉ mục **PRJ-R** ([Tài liệu]) được làm kỳ vọng của test. **PRJ-O** ([Quan sát]) chỉ để biết cách thao tác.
Nguồn "v2" là đặc tả `/api/v2`, nguồn "v1" là `/api/v1`; khác nhau về verb và mã HTTP (xem [Q-12](chua-ro.md)).

## Tạo và cấu trúc

- **PRJ-R01** [Tài liệu] Project là nơi chứa task; tạo được nhiều project và xếp phân cấp.
  [raw](raw/help_projects.html) · https://vikunja.io/help/projects · «You can create as many projects as you need and arrange them in a hierarchy.»
- **PRJ-R02** [Tài liệu] (v2) Người tạo trở thành owner.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (projects-create) · «Creates a project; the authenticated user becomes its owner.»
- **PRJ-R03** [Tài liệu] (v2) Tạo project con cần quyền ghi trên project cha.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (projects-create) · «When parent_project_id is set, the caller needs write access to that parent.»
- **PRJ-R04** [Tài liệu] (v2) Project mới tự có các view mặc định và một bucket backlog.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (projects-create) · «Default views and a backlog bucket are created automatically.»
- **PRJ-R05** [Tài liệu] (v2) `title` dài 1..250 ký tự.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Project) · «"title":{"description":"The title of the project. You'll see this in the overview.","maxLength":250,"minLength":1,"type":"string"}»
- **PRJ-R06** [Tài liệu] Title rỗng bị từ chối (mã lỗi 3005).
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>3005</td><td>400</td><td>The project title cannot be empty.</td>»
- **PRJ-R07** [Tài liệu] (v2) `identifier` dài tối đa 10 ký tự, dùng để tạo mã task (vd PROJ-123).
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Project) · «Used to build task identifiers (e.g. PROJ-123).","maxLength":10,"minLength":0»
- **PRJ-R08** [Tài liệu] Identifier là duy nhất giữa mọi project.
  [raw](raw/help_projects.html) · https://vikunja.io/help/projects · «They are globally unique across all projects.»
- **PRJ-R09** [Tài liệu] Trùng identifier trả lỗi 3007.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>3007</td><td>400</td><td>A project with this identifier already exists.</td>»
- **PRJ-R10** [Tài liệu] (v2) `hex_color` tối đa 7 ký tự, không gồm dấu `#`.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Project) · «"hex_color":{"description":"The hex color of this project, without the leading #.","maxLength":7,"type":"string"}»
- **PRJ-R11** [Tài liệu] (v1) `PUT /projects` thành công trả 201.
  [raw](raw/api-v1-docs.json.txt) · http://localhost:3457/api/v1/docs.json (PUT /projects) · «"description": "The created project."»

## Sửa, quan hệ cha con

- **PRJ-R12** [Tài liệu] (v1) Cập nhật thay cả tài nguyên: client phải lấy về, trộn, gửi lại đủ.
  [raw](raw/docs_api-v2.html) · https://vikunja.io/docs/api-v2 · «In v1, updates replace the whole resource, so clients have to fetch, merge and send everything back.»
- **PRJ-R13** [Tài liệu] (v2) Sửa cần quyền ghi; đổi cha hoặc xóa cần quyền admin.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (projects-update) · «Requires write access (admin to reparent or delete).»
- **PRJ-R14** [Tài liệu] Project không thể là con của chính nó (3010).
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>3010</td><td>412</td><td>This project cannot be a child of itself.</td>»
- **PRJ-R15** [Tài liệu] Không được tạo vòng cha con (3011).
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>3011</td><td>412</td><td>This project cannot have a cyclic relationship to a parent project.</td>»
- **PRJ-R16** [Tài liệu] Project không tồn tại trả 404, mã 3001.
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>3001</td><td>404</td><td>The project does not exist.</td>»

## Lưu trữ

- **PRJ-R17** [Tài liệu] Archive ẩn project khỏi các view làm việc chính và làm nó chỉ đọc.
  [raw](raw/help_projects.html) · https://vikunja.io/help/projects · «Archiving hides a project from the main working views and makes it read-only.»
- **PRJ-R18** [Tài liệu] Bỏ lưu trữ được từ cùng menu.
  [raw](raw/help_projects.html) · https://vikunja.io/help/projects · «You can unarchive it later from the same menu.»
- **PRJ-R19** [Tài liệu] Thao tác ghi trên project đã lưu trữ và task của nó bị từ chối (3008, 412).
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «<td>3008</td><td>412</td><td>The project is archived and can therefore only be accessed read only. This is also true for all tasks associated with this project.</td>»
- **PRJ-R20** [Tài liệu] (v2) Danh sách project loại project đã lưu trữ, trừ khi `is_archived=true`.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (projects-list) · «Archived projects are excluded unless is_archived=true.»
- **PRJ-R21** [Tài liệu] Không archive được project đang là project mặc định của một người dùng (3013).
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «This project cannot be archived because a user has set it as their default project.»

## Xóa, quyền, khác

- **PRJ-R22** [Tài liệu] (v2) Chỉ admin của project được xóa.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (projects-delete) · «Only project admins may delete it.»
- **PRJ-R23** [Tài liệu] (v2) Xóa project xóa luôn task, view, bucket và project con.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (projects-delete) · «Deletes a project together with its tasks, views, buckets and child projects.»
- **PRJ-R24** [Tài liệu] Không xóa được project đang là project mặc định của một người dùng (3012).
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «This project cannot be deleted because a user has set it as their default project.»
- **PRJ-R25** [Tài liệu] Quyền Read only: xem mọi thứ, không thay đổi được.
  [raw](raw/help_permissions.html) · https://vikunja.io/help/permissions · «The person or team can view everything in the project (tasks, labels, etc.) but cannot make any changes.»
- **PRJ-R26** [Tài liệu] Quyền Read &amp; Write: xem và sửa project, tạo/sửa/xóa task.
  [raw](raw/help_permissions.html) · https://vikunja.io/help/permissions · «The person or team can view and edit the project. They can create, update, and delete tasks, add labels»
- **PRJ-R27** [Tài liệu] Thiếu quyền đọc project: mã 3004, 403. Xem [Q-19](chua-ro.md).
  [raw](raw/docs_errors.html) · https://vikunja.io/docs/errors · «The user needs to have read permissions on that project to perform that action.»
- **PRJ-R28** [Tài liệu] Duplicate tạo project mới có bản sao task, view, project con và cài đặt.
  [raw](raw/help_projects.html) · https://vikunja.io/help/projects · «Vikunja creates a new project with copies of its tasks, views, sub-projects, and settings.»
- **PRJ-R29** [Tài liệu] Project được đánh dấu yêu thích hiện ở đầu sidebar.
  [raw](raw/help_projects.html) · https://vikunja.io/help/projects · «Favorited projects appear at the top of the sidebar.»

API liên quan (v1): `GET/PUT /projects`, `GET/POST/DELETE /projects/{id}`, `PUT /projects/{projectID}/duplicate`, `PUT /projects/{id}/users`.
