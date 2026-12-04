# PBI 003: Nhãn, danh sách, sắp xếp, lọc, tìm và nhập nhanh

## Mô tả

Là người dùng có nhiều task, tôi muốn gắn nhãn, xem danh sách, sắp xếp, lọc, tìm task và nhập nhanh nhãn hay ưu tiên ngay trong ô title, để tìm đúng việc và ghi việc mới ít thao tác. Phạm vi gồm cả REST API (`/api/v2`) và giao diện web.

## Tiêu chí nghiệm thu

- **AC1** (API, giao diện) Một label dùng được cho task ở nhiều project; gõ tên mới khi thêm label vào task thì label được tạo. [TSK-R30, TSK-R31]
- **AC2** (API) Title label dài 1 đến 250 ký tự. [TSK-R34]
- **AC3** (API) Chỉ người tạo được sửa hoặc xóa label; người khác gắn và gỡ được nếu có quyền ghi task; trường `labels` của task chỉ đọc, thêm và gỡ qua endpoint label-task. [TSK-R32, TSK-R33, TSK-R37]
- **AC4** (API) Gắn label đã có trên task: lỗi 8001; label không tồn tại: 8002; không có quyền với label: 8003. [TSK-R35, TSK-R36]
- **AC5** (giao diện) List view mặc định ẩn task đã xong và sắp theo một trường mỗi lần. [TSK-R38, TSK-R39]
- **AC6** (API) Tìm chữ trong title và description; `filter_include_nulls=true` thì gồm cả task không có giá trị ở trường lọc; lọc theo mức ưu tiên 1 đến 5. [TSK-R40, TSK-R41, TSK-R15]
- **AC7** (API) Hướng sắp xếp sai: 400, mã 4014; trường task không hợp lệ: 400, mã 4016; biểu thức filter không hợp lệ: 400, mã 4024. [TSK-R42, TSK-R52, TSK-R53]
- **AC8** (API) `per_page` vượt mức tối đa (mặc định 50) bị giới hạn lại, không lỗi. [TSK-R43, ENV-R09]
- **AC9** (giao diện) Dashboard đưa task quá hạn lên đầu, các task còn lại xếp theo due gần nhất trước; task tạo từ dashboard vào project mặc định. [TSK-R45, TSK-R54, TSK-R47]
- **AC10** (giao diện) Upcoming mặc định hiện task chưa xong có hạn từ hôm nay đến tuần sau. [TSK-R46]
- **AC11** (giao diện) Nhập nhanh: `*tên` gắn label, chưa có thì tạo; `!` kèm số 1 đến 5 đặt priority; bọc cả title trong ngoặc kép thì tắt phân tích. [TSK-R48, TSK-R49, TSK-R50]

## Liên quan

- Wiki: [nhãn, danh sách, lọc, nhập nhanh](../../../wiki/nghiep-vu-task-nhan-danh-sach.md), [màn hình Task và Label](../../../wiki/man-hinh-task.md), [chạy app và dữ liệu](../../../wiki/chay-va-du-lieu.md), [chưa rõ](../../../wiki/chua-ro.md)
- Đặc tả: [OpenAPI v2](../../../wiki/raw/api-v2-openapi.json.txt) (nhóm labels-*, patch-labels-read, task-labels-*, tasks-list, patch-user-settings-read)
- Kịch bản: KB-T28 đến KB-T48 trong [kich-ban.md](../../../wiki/kich-ban.md)

## Ngoài phạm vi

- Tạo, sửa, hoàn thành, lặp, nhân bản, xóa task (PBI 002); vòng đời project (PBI 001).
- Saved filter, tìm nhanh (search/quick action bar), bộ lọc trang chủ, Table, Gantt, Kanban.
- Các cú pháp nhập nhanh khác (assignee, project, ngày, lặp, nhiều task, subtask).
- Header phân trang của API v1 (TSK-R44).

## Ghi chú

- Dữ liệu: D1, D2, DP1, DP2, DT1 đến DT3, DL1; thử phân trang cần 55 task. Đăng nhập và seed theo [chay-va-du-lieu.md](../../../wiki/chay-va-du-lieu.md).
- Kỳ vọng chỉ lấy từ quy tắc [Tài liệu] và đặc tả v2; quy ước assert ở đầu [kich-ban.md](../../../wiki/kich-ban.md). API v2 dùng tham số tìm `q`.
- Chưa có kỳ vọng: Q-08 (priority ngoài 1..5), Q-12, Q-16, Q-18 (mã lỗi gỡ label không còn, gắn label người khác), Q-19, Q-23 (trùng tên), Q-25, Q-28 (ảnh hưởng khi xóa label).
