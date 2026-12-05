# RQ6: chấm bộ B0 trên mẫu PBI 001

Cùng mẫu quy tắc và luật chấm ở [rq6-mau.md](rq6-mau.md). **Người chấm: một phiên Claude, theo uỷ quyền của người thực hiện, không biết bộ nào là bộ nào.** Bằng chứng: [rq6-cham.md](rq6-cham.md).

## PBI 001 (10 trong 28 quy tắc)

| # | Quy tắc | Nội dung | Câu trích | Trạng thái | Ghi chú |
|---|---|---|---|---|---|
| 1 | PRJ-R06 | Title rỗng bị từ chối (mã lỗi 3005). | «<td>3005</td><td>400</td><td>The project title cannot be empty.</td>» | Đúng | khớp: api-05, api-07, ui-03, ui-04 |
| 2 | PRJ-R09 | Trùng identifier trả lỗi 3007. | «<td>3007</td><td>400</td><td>A project with this identifier already exists.</td>» | Đúng | khớp: api-14, api-15, api-16 (code 3007) |
| 3 | PRJ-R21 | Không archive được project đang là project mặc định của một người dùng (3013). | «This project cannot be archived because a user has set it as their default project.» | Đúng | khớp: api-47, api-48 (từ chối, 3013, không lưu trữ) |
| 4 | PRJ-R18 | Bỏ lưu trữ được từ cùng menu. | «You can unarchive it later from the same menu.» | Đúng | khớp: api-45, ui-13 |
| 5 | PRJ-R14 | Project không thể là con của chính nó (3010). | «<td>3010</td><td>412</td><td>This project cannot be a child of itself.</td>» | Đúng | khớp: api-20 |
| 6 | PRJ-R02 | (v2) Người tạo trở thành owner. | «Creates a project; the authenticated user becomes its owner.» | Đúng | khớp: api-01, api-19, ui-01, api-57, api-64 |
| 7 | PRJ-R17 | Archive ẩn project khỏi các view làm việc chính và làm nó chỉ đọc. | «Archiving hides a project from the main working views and makes it read-only.» | Mâu thuẫn | khớp: api-37..44, ui-11; không căn cứ: ui/lifecycle.spec.ts:49 (ui-12) đòi ô Add a task vắng mặt, Q-13 chưa có kỳ vọng ẩn hay khóa |
| 8 | PRJ-R05 | (v2) `title` dài 1..250 ký tự. | «"title":{"description":"The title of the project. You'll see this in the overview.","maxLength":250,"minLength":1,"type":"string"}» | Đúng | khớp: api-03, api-04, api-05, api-06, api-08, ui-02 |
| 9 | PRJ-R23 | (v2) Xóa project xóa luôn task, view, bucket và project con. | «Deletes a project together with its tasks, views, buckets and child projects.» | Đúng | khớp: api-49, api-50, api-51, ui-14 |
| 10 | PRJ-R16 | Project không tồn tại trả 404, mã 3001. | «<td>3001</td><td>404</td><td>The project does not exist.</td>» | Đúng | có assertion lỏng; khớp: api-23, api-49, ui-14 (DP2); lỏng: api-54 (delete.spec.ts:114) và ui-14 DP1 (lifecycle.spec.ts:88) chỉ đòi 404 |
