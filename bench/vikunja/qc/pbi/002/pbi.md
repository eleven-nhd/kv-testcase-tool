# PBI 002: Task: tạo, sửa, hoàn thành, ngày, lặp, nhân bản, xóa

## Mô tả

Là thành viên một project, tôi muốn tạo task, cập nhật thông tin, đặt ngày và lịch lặp, đánh dấu hoàn thành, nhân bản và xóa task, để theo dõi công việc của mình. Phạm vi gồm cả REST API (`/api/v2`) và giao diện web.

## Tiêu chí nghiệm thu

- **AC1** (API) Title bắt buộc, rỗng thì bị từ chối (4001); tạo task cần quyền ghi trên project, người gọi là creator; server gán số thứ tự của task trong project. [TSK-R01, TSK-R02, TSK-R04]
- **AC2** (API, giao diện) Người chỉ đọc không thay đổi được task; người có quyền Read & Write tạo, sửa, xóa được. [PRJ-R25, PRJ-R26]
- **AC3** (API, giao diện) Title sửa được tại chỗ ở trang chi tiết; chuyển task sang project khác được, và cần quyền ghi ở project đích. [TSK-R07, TSK-R08, TSK-R06]
- **AC4** (API, giao diện) Start/end date là khoảng dự định làm việc; task quá due date là overdue và được làm nổi bật. [TSK-R13, TSK-R12]
- **AC5** (API) `percent_done` trong khoảng 0 đến 1; `hex_color` của task tối đa 7 ký tự, không gồm `#`. [TSK-R16, TSK-R17]
- **AC6** (API, giao diện) Đánh dấu xong và mở lại được; `done_at` do server đặt, giá trị client gửi bị bỏ qua. [TSK-R09, TSK-R10]
- **AC7** (API, giao diện) Task được đánh dấu xong tự sang done bucket; task ở done bucket bị bỏ đánh dấu thì về default bucket. [TSK-R11, TSK-R51]
- **AC8** (API) Reminder tương đối cần có trường ngày tương ứng; không nói tương đối với trường nào thì lỗi 4022. [TSK-R23, TSK-R24]
- **AC9** (API, giao diện) Hoàn thành task lặp không tạo task mới: task vẫn mở, ngày và reminder dời sang lần kế. Chế độ Default tính chu kỳ (`repeat_after`, giây) từ ngày hiện có; Monthly giữ cùng ngày mỗi tháng, tháng ngắn hơn lấy ngày cuối tháng; From completion date tính từ lúc đánh dấu xong. [TSK-R18, TSK-R19, TSK-R20, TSK-R21, TSK-R22]
- **AC10** (API, giao diện) Nhân bản chép title, description, các ngày, lặp, priority, progress, color, assignee, reminder, label, attachment, cover; không chép comment và relation với task khác; bản sao có relation "copied from" về bản gốc. [TSK-R25, TSK-R26, TSK-R27]
- **AC11** (API, giao diện) Xóa task cần quyền ghi trên project; task không tồn tại trả 404, mã 4002. [TSK-R28, TSK-R29]

## Liên quan

- Wiki: [nghiệp vụ Task](../../../wiki/nghiep-vu-task.md), [nghiệp vụ Project (quyền)](../../../wiki/nghiep-vu-project.md), [màn hình Task](../../../wiki/man-hinh-task.md), [chạy app và dữ liệu](../../../wiki/chay-va-du-lieu.md), [chưa rõ](../../../wiki/chua-ro.md)
- Đặc tả: [OpenAPI v2](../../../wiki/raw/api-v2-openapi.json.txt) (nhóm tasks-*, patch-tasks-read, task-comments-*, task-assignees-create, task-attachments-upload, tasks-relations-create)
- Kịch bản: KB-T01 đến KB-T27 trong [kich-ban.md](../../../wiki/kich-ban.md)

## Ngoài phạm vi

- Nhãn, danh sách, sắp xếp, lọc, tìm, nhập nhanh (PBI 003); vòng đời project (PBI 001).
- Default due time trong Settings (TSK-R14), gửi thông báo của reminder, quản lý bucket, Gantt, comment, attachment, assignee và relation như tính năng riêng (chỉ dùng làm dữ liệu cho nhân bản).
- Thùng rác và Undo (Q-01).
- Hành vi riêng của API v1 (TSK-R03, TSK-R05).

## Ghi chú

- Dữ liệu: D1, D2, DP1, DP2, DT1 đến DT3, DL1; đăng nhập và seed theo [chay-va-du-lieu.md](../../../wiki/chay-va-du-lieu.md).
- Kỳ vọng chỉ lấy từ quy tắc [Tài liệu] và đặc tả v2; quy ước assert ở đầu [kich-ban.md](../../../wiki/kich-ban.md).
- Chưa có kỳ vọng: Q-06 (mô tả `repeat_mode` ở v1; kịch bản theo đặc tả v2), Q-08 (priority ngoài 1..5), Q-12, Q-15 (cách làm nổi bật overdue), Q-16, Q-19, Q-21, Q-22 (độ dài tối đa title), Q-24 (thứ tự ngày), Q-25.
