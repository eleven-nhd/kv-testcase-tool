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

## PBI 004 (10 trong 35 quy tắc)

Ứng dụng thứ hai (Gitea). PBI này lập sau thời điểm chốt phiếu; danh sách mẫu tính sau khi đã chạy test, nhưng bằng đúng công thức chọn ghi ở đầu file (chốt trước khi PBI này tồn tại), không có lựa chọn tay.

Bộ **QC Kit**. **Người chấm: một phiên Claude (cùng họ mô hình đã sinh test), theo uỷ quyền của người thực hiện (2026-12-05), không có người chấm.** Phiên chấm không được đưa kết quả chạy. Bằng chứng: [rq6-cham-004.md](rq6-cham-004.md).

| # | Quy tắc | Nội dung | Câu trích | Trạng thái | Ghi chú |
|---|---|---|---|---|---|
| 1 | GIT-R18 | `GET .../issues?milestones=` nhận tên hoặc id milestone (thử tên trước, rồi id), lấy issue thuộc bất kỳ milestone nào trong đó; milestone không tồn tại bị bỏ qua. | «comma separated list of milestone names or ids. It uses names and fall back to ids. Fetch only issues that have any of this milestones. Non existent milestones are discarded» | Đúng | khớp: 004-api-17, 004-api-18 |
| 2 | GIT-R29 | Nhãn phạm vi (exclusive): một issue có nhiều nhất một nhãn trong cùng phạm vi. | «Scoped labels are used to ensure at most a single label with the same scope is assigned to an issue or pull request.» | Đúng | khớp: 004-api-21, 004-api-22 |
| 3 | GIT-R30 | Nhãn phạm vi phải có `/` trong tên (không ở đầu hay cuối); phạm vi tính theo dấu `/` cuối cùng. | «A scoped label must contain &lt;code dir="auto">/&lt;/code> in its name (not at either end of the name). The scope of a label is determined based on the &lt;strong>last&lt;/strong> &lt;code dir="auto">/&lt;/code>» | Đúng | khớp: 004-api-21 (phạm vi theo `/` cuối), 004-api-23 (`/` ở đầu, có điều kiện); `/` ở cuối kiểm không phân biệt được, "phải có `/`" không kiểm |
| 4 | GIT-R04 | Mục Issues: quyền Write thêm được nhãn, gán người, đóng issue. | «&lt;td>View issues and create new issues.&lt;/td> &lt;td>Add labels, assign, close&lt;/td>» | Đúng | khớp: 004-api-04, 004-api-08; phía không đủ quyền: 004-api-01, 004-api-03 |
| 5 | GIT-R31 | Giao diện: danh sách issue lọc được theo nhãn; chọn nhiều nhãn thì chỉ hiện issue có đủ mọi nhãn đã chọn. | «Issue and pull request lists can be filtered by label. Selecting multiple labels shows issues and pull requests that have all selected labels assigned.» | Chưa kiểm | chỉ nằm ở 004-ui-07, ca bị bỏ (không có test) |
| 6 | GIT-R26 | `POST .../labels` tạo nhãn, bắt buộc `name` và `color` (ví dụ `#00aabb`); thành công 201. | «"description": "CreateLabelOption options for creating a label", "type": "object", "required": [ "name", "color" ],» «"example": "#00aabb"» | Đúng | khớp: 004-api-19 |
| 7 | GIT-R17 | `GET .../issues?labels=` nhận danh sách tên nhãn cách bằng dấu phẩy, lấy issue có bất kỳ nhãn nào trong đó; nhãn không tồn tại bị bỏ qua. | «comma separated list of label names. Fetch only issues that have any of this label names. Non existent labels are discarded.» | Đúng | khớp: 004-api-16 |
| 8 | GIT-R25 | Giao diện: tạo nhãn repository ở Issues rồi Labels; nhãn bắt buộc có tên và màu, mô tả tùy chọn, có lựa chọn exclusive. | «For repositories, labels can be created by going to &lt;code dir="auto">Issues&lt;/code> and clicking on &lt;code dir="auto">Labels&lt;/code>.» «Labels have a mandatory name, a mandatory color, an optional description, and must either be exclusive or not» | Chưa kiểm | quy tắc giao diện; 004-ui-05, 004-ui-06 bị bỏ. 004-api-19, 004-api-23 chỉ chạm qua API, không tính |
| 9 | GIT-R15 | Đặt hạn issue chỉ tính ngày, bỏ qua giờ; đặt hạn `null` qua `POST .../issues/{index}/deadline` thì xóa hạn. | «Set an issue deadline. If set to null, the deadline is deleted. If using deadline only the date will be taken into account, and time of day ignored.» | Đúng | khớp: 004-api-13 |
| 10 | GIT-R23 | Giao diện: thêm `?title=...&body=...` vào URL trang New Issue thì form được điền sẵn hai chuỗi đó. | «the New Issue page URL can be suffixed with &lt;code dir="auto">?title=Issue+Title&amp;body=Issue+Text&lt;/code> and the form will be populated with those strings.» | Đúng | khớp: 004-ui-03 |

## PBI 005 (10 trong 36 quy tắc)

Ứng dụng thứ ba (InvenTree). PBI này lập sau thời điểm chốt phiếu; danh sách mẫu tính bằng đúng công thức chọn ghi ở đầu file (chốt trước khi PBI này tồn tại), không có lựa chọn tay.

Bộ **QC Kit**. **Người chấm: một phiên Claude (cùng họ mô hình đã sinh test), theo uỷ quyền của người thực hiện (2026-12-05), không có người chấm.** Phiên chấm không được đưa kết quả chạy. Bằng chứng: [rq6-cham-005.md](rq6-cham-005.md).

| # | Quy tắc | Nội dung | Câu trích | Trạng thái | Ghi chú |
|---|---|---|---|---|---|
| 1 | INV-R22 | Remove Stock giảm số lượng tồn của mỗi stock item được chọn đúng bằng lượng đã nhập. | «The in-stock quantity for each selected item is decreased by the given amount.» | Đúng | khớp: 005-api-22, 005-api-23, 005-api-24, 005-ui-11 |
| 2 | INV-R20 | Nhân bản đơn (Duplicate Order trong menu góc trên phải) tạo đơn mới dùng cùng nhà cung cấp và thông tin dòng hàng. Đơn tới Target Date mà chưa hoàn tất bị đánh dấu overdue. | «Duplicating a Purchase Order allows the user to quickly create a new *copy* of an existing order, using the same supplier and line item information.» «select the *Duplicate Order* action from the menu in the top-right of the screen» «If the *Target Date* of the purchase order is reached but the order has not been completed, the order will be marked as *overdue*.» | Đúng | khớp: 005-api-20, 005-api-21, 005-ui-09, 005-ui-10; đúng ngày Target Date không thử (Q-11) |
| 3 | INV-R05 | Khi tạo dòng đơn mua qua API, `merge_items` mặc định true: gộp các mục cùng part, destination và target date thành một dòng. | «Merge items with the same part, destination and target date into one line item» | Đúng | khớp: 005-api-07 |
| 4 | INV-R03 | Dòng hàng thêm ở tab Order Items, nút Add Line Item; phải tham chiếu một supplier part, và chỉ supplier part của nhà cung cấp trên đơn mới chọn được. | «Only parts from the supplier selected for the purchase order will be shown and can be selected» «While [line items](#add-line-items) must reference a particular supplier part» | Đúng | khớp: 005-api-03, 005-ui-02 |
| 5 | INV-R29 | Supplier part và trạng thái tồn của các item gộp phải khớp, trừ khi người dùng chủ động cho phép khác nhau; hai tùy chọn này mặc định tắt. | «supplier parts between all items have to match, unless user explicitly allows supplier parts to be different (see below)» «stock status between all items have to match, unless user explicitly allows stock status to be different (see below).» «user can decide to allow mismatched suppliers or status to be merged together (disabled by default).» | Đúng | khớp: 005-api-30, 005-api-31, 005-ui-14 |
| 6 | INV-R36 | API có thao tác riêng để phát hành, tạm giữ, hủy và hoàn tất đơn mua (`POST /order/po/{id}/issue/`, `hold/`, `cancel/`, `complete/`). Hoàn tất nhận cờ `accept_incomplete`, mặc định false, để cho phép đóng đơn còn dòng chưa nhận đủ. | «API endpoint to 'place_order' the current item.» «API endpoint to 'hold_order' the current item.» «API endpoint to 'cancel_order' the current item.» «API endpoint to 'complete_order' the current item.» «Allow order to be closed with incomplete line items» | Đúng | khớp: 005-api-10, 005-api-11, 005-api-19, 005-api-43; từ chối khi thiếu `accept_incomplete` coi là suy ra được (hiểu chặt theo Q-06 thì Mâu thuẫn) |
| 7 | INV-R33 | Mặc định serial phải duy nhất trong một part (gồm cả biến thể). Serial sửa được sau khi tạo (Edit trong menu actions của trang stock item) và chịu cùng quy tắc kiểm như lúc tạo. | «By default, serial numbers must be unique across any given [Part](../part/index.md) instance (including any variants of that part).» «This can be achieved by navigating to the stock item's detail page, and selecting the "Edit" option from the actions menu.» «Note that any serial number adjustments are subject to the same validation rules as when the stock item was created.» | Đúng | khớp: 005-api-35, 005-api-36, 005-api-46, 005-api-47; sửa serial chỉ kiểm qua API; từ chối toàn bộ yêu cầu có serial trùng một phần là giả định, coi là có căn cứ |
| 8 | INV-R08 | Mức giá (price break) áp dụng khi mua ít nhất số lượng đã ghi; giá là giá của một gói; được dùng để gợi ý giá mua. | «Each price break defines the price of the supplier part when purchasing at least the specified quantity.» «The price entered for a supplier price break is the price of a *single pack*» «Suggest a purchase price when adding a supplier part to a [purchase order](./purchase_order.md)» | Đúng | khớp: 005-api-08, 005-api-09 (biên "ít nhất"); "giá của một gói" không có ca |
| 9 | INV-R11 | Supplier part bị tắt (`active`) không còn được chọn cho đơn mua mới; đơn mua đã tham chiếu nó giữ nguyên. | «By disabling the part in the InvenTree system, it will no longer be available for selection in new purchase orders. However, any existing purchase orders which reference the supplier part will remain intact.» | Đúng | khớp: 005-api-04, 005-ui-02; API từ chối supplier part đã tắt dựa thêm vào AC1 |
| 10 | INV-R15 | Khi nhận phải chỉ định vị trí. Vị trí mặc định là destination của đơn; destination ghi ở dòng hàng thắng destination của đơn. | «When receiving items from a purchase order, the location of the items must be specified.» «When receiving items, the location will default to the destination location.» «A destination specified at the line item level will override the destination specified at the order level.» | Đúng | khớp: 005-api-12, 005-api-15, 005-api-16, 005-ui-05, 005-ui-06 |
