# RQ6: mẫu chấm, chốt trước khi sinh test

Chốt ngày 2026-12-05, trước khi có plan và test của bất kỳ phiên đo nào. Không đưa file này vào phiên sinh test.

Đơn vị: **quy tắc [Tài liệu] nêu ở tiêu chí nghiệm thu của PBI** (rút gọn so với "điều kiện đơn" trong [rq-de-xuat.md](rq-de-xuat.md), vì hạn nộp).
Chọn: sắp các quy tắc theo SHA-256 của `rq6-20261205:<PBI>:<mã quy tắc>`, lấy 10 quy tắc đầu mỗi PBI.
Chấm PBI nào chạy được; PBI không chạy thì bỏ cả phần của nó.

Trạng thái mỗi đơn vị: **Đúng** (có assertion kiểm đúng quy tắc, không assertion nào trái hay không căn cứ) · **Sai** (kỳ vọng trái hoặc không căn cứ) · **Mâu thuẫn** (test này đúng, test khác sai) · **Chưa kiểm** (không assertion nào kiểm, hoặc chỉ kiểm lỏng) · **Chưa xác định**.
Được kiểm đúng = Đúng / (Đúng + Sai + Mâu thuẫn + Chưa kiểm). Kỳ vọng sai = (Sai + Mâu thuẫn) / (Đúng + Sai + Mâu thuẫn). Người chấm điền, theo câu trích.

## PBI 001 (10 trong 28 quy tắc)

Cột trạng thái là của bộ **QC Kit**. **Người chấm: một phiên Claude, theo uỷ quyền của người thực hiện (2026-12-05), chấm giấu tên, không có người chấm.** Bằng chứng: [rq6-cham.md](rq6-cham.md). Bộ B0: [rq6-b0.md](rq6-b0.md).

| # | Quy tắc | Nội dung | Câu trích | Trạng thái | Ghi chú |
|---|---|---|---|---|---|
| 1 | PRJ-R06 | Title rỗng bị từ chối (mã lỗi 3005). | «<td>3005</td><td>400</td><td>The project title cannot be empty.</td>» | Đúng | khớp: api-05, api-06, ui-02 |
| 2 | PRJ-R09 | Trùng identifier trả lỗi 3007. | «<td>3007</td><td>400</td><td>A project with this identifier already exists.</td>» | Đúng | khớp: api-09, api-10 (code 3007) |
| 3 | PRJ-R21 | Không archive được project đang là project mặc định của một người dùng (3013). | «This project cannot be archived because a user has set it as their default project.» | Đúng | khớp: api-29, api-30 |
| 4 | PRJ-R18 | Bỏ lưu trữ được từ cùng menu. | «You can unarchive it later from the same menu.» | Đúng | khớp: api-28, ui-07 |
| 5 | PRJ-R14 | Project không thể là con của chính nó (3010). | «<td>3010</td><td>412</td><td>This project cannot be a child of itself.</td>» | Đúng | khớp: api-15 |
| 6 | PRJ-R02 | (v2) Người tạo trở thành owner. | «Creates a project; the authenticated user becomes its owner.» | Đúng | khớp: api-01, ui-01, api-41 |
| 7 | PRJ-R17 | Archive ẩn project khỏi các view làm việc chính và làm nó chỉ đọc. | «Archiving hides a project from the main working views and makes it read-only.» | Đúng | khớp: api-25, api-26, api-27, ui-05, ui-06, ui-07 |
| 8 | PRJ-R05 | (v2) `title` dài 1..250 ký tự. | «"title":{"description":"The title of the project. You'll see this in the overview.","maxLength":250,"minLength":1,"type":"string"}» | Đúng | khớp: api-04, api-05, api-06 |
| 9 | PRJ-R23 | (v2) Xóa project xóa luôn task, view, bucket và project con. | «Deletes a project together with its tasks, views, buckets and child projects.» | Đúng | khớp: api-34, api-35, api-36, ui-08; project cháu bị xóa coi là suy ra được |
| 10 | PRJ-R16 | Project không tồn tại trả 404, mã 3001. | «<td>3001</td><td>404</td><td>The project does not exist.</td>» | Đúng | khớp: api-18, api-34, api-35, ui-08 |

## PBI 002 (10 trong 28 quy tắc)

Bộ **QC Kit**. **Người chấm: một phiên Claude, theo uỷ quyền của người thực hiện (2026-12-05), không có người chấm.** Phiên chấm không được đưa kết quả chạy. Bằng chứng: [rq6-cham-002.md](rq6-cham-002.md).

| # | Quy tắc | Nội dung | Câu trích | Trạng thái | Ghi chú |
|---|---|---|---|---|---|
| 1 | TSK-R02 | (v2) Tạo cần quyền ghi trên project; người gọi là creator. | «The authenticated user needs write access to that project and becomes the task's creator.» | Đúng | khớp: 002-api-01, 002-api-03, 002-api-05 |
| 2 | TSK-R08 | UI: chuyển project bằng trường project ở trang chi tiết. | «Use the project field in the right sidebar to select a different project.» | Đúng | khớp: 002-ui-04 |
| 3 | TSK-R26 | Bản sao không chép comment và relation với task khác. | «Comments and relations to other tasks are not copied.» | Đúng | khớp: 002-api-29, 002-ui-11 |
| 4 | TSK-R22 | Chế độ From completion date: tính từ lúc đánh dấu xong. | «Repeats after a fixed interval, counted from when you mark the task done.» | Đúng | khớp: 002-api-26, 002-ui-10 |
| 5 | TSK-R51 | Task trong done bucket bị bỏ đánh dấu xong thì về default bucket. | «When a task in the done bucket is marked as not done, it is moved back to the default bucket.» | Đúng | khớp: 002-api-18, 002-ui-08 |
| 6 | TSK-R17 | (v2) `hex_color` của task tối đa 7 ký tự, không gồm `#`. | «"description":"The task color as a hex string without the leading '#'.","maxLength":7» | Đúng | khớp: 002-api-13, 002-api-14 |
| 7 | TSK-R11 | Đánh dấu xong ở bất kỳ đâu thì task tự sang done bucket (Kanban). | «When a task is marked as done from anywhere else (for example, by checking it off in the list view), it is automatically moved into the done bucket.» | Đúng | khớp: 002-api-17, 002-api-18, 002-ui-08 |
| 8 | TSK-R06 | (v2) Đổi `project_id` là chuyển project, cần quyền ghi ở project đích. | «Setting project_id to a different project moves the task and also requires write access to the target project.» | Đúng | khớp: 002-api-07, 002-api-08, 002-ui-04 |
| 9 | TSK-R28 | (v2) Xóa task cần quyền ghi trên project. Về thùng rác xem [Q-01](chua-ro.md). | «Deletes a task. Requires write access to its project.» | Đúng | khớp: 002-api-05, 002-api-31, 002-api-33, 002-ui-02, 002-ui-12 |
| 10 | TSK-R24 | Reminder tương đối không nói tương đối với trường nào: lỗi 4022. | «The task has a relative reminder which does not specify relative to what.» | Đúng | khớp: 002-api-20, 002-api-21 |

## PBI 003 (10 trong 25 quy tắc)

| # | Quy tắc | Nội dung | Câu trích | Trạng thái | Ghi chú |
|---|---|---|---|---|---|
| 1 | TSK-R42 | Hướng sắp xếp sai: lỗi 400, mã 4014. | «<td>4014</td><td>400</td><td>The task sort order is invalid.</td></tr>» | | |
| 2 | TSK-R49 | `!` kèm số 1..5 đặt priority. | «Set a priority by typing <code>!</code> followed by a number from 1 (low) to 5 (urgent).» | | |
| 3 | TSK-R38 | List view mặc định ẩn task đã xong. | «By default, done tasks are hidden in the list view. You can change that by editing the view filter.» | | |
| 4 | TSK-R52 | Trường task không hợp lệ: lỗi 400, mã 4016. | «<td>4016</td><td>400</td><td>Invalid task field.</td>» | | |
| 5 | TSK-R54 | Dashboard: các task còn lại (không quá hạn) xếp theo due gần nhất trước. | «Remaining tasks are sorted with the closest due date on top.» | | |
| 6 | TSK-R35 | Gắn label đã có trên task: lỗi 8001. | «<td>8001</td><td>403</td><td>This label already exists on that task.</td>» | | |
| 7 | TSK-R36 | Label không tồn tại: 8002; không có quyền với label: 8003. | «<td>8002</td><td>404</td><td>The label does not exist.</td></tr><tr><td>8003</td><td>403</td><td>The user does not have access to this label.</td>» | | |
| 8 | TSK-R46 | Upcoming mặc định hiện task chưa xong có hạn từ hôm nay đến tuần sau. | «By default it displays incomplete tasks due between today and next week.» | | |
| 9 | TSK-R53 | Biểu thức filter không hợp lệ: lỗi 400, mã 4024. | «<td>4024</td><td>400</td><td>The provided filter expression is invalid.</td>» | | |
| 10 | TSK-R34 | (v2) Title label dài 1..250. | «"title":{"description":"The title of the label. You'll see this one on tasks associated with it.","maxLength":250,"minLength":1,"type":"string"}» | | |
