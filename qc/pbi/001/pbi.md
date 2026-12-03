# PBI 001: Quản lý danh sách sách

## Mô tả
Là thủ thư, tôi muốn thêm sách vào kệ và xem danh sách theo trang để quản lý kho sách.

## Tiêu chí nghiệm thu
- **AC1.** Thêm sách thành công khi có tiêu đề và tác giả. Hệ thống trả về sách vừa tạo kèm mã số và thời điểm tạo.
- **AC2.** Tiêu đề và tác giả là bắt buộc. Thiếu hoặc để trống thì bị từ chối kèm thông báo lỗi.
- **AC3.** Năm xuất bản là tùy chọn, nếu có thì phải nằm trong khoảng cho phép của hệ thống.
- **AC4.** Xem danh sách theo trang. Mỗi trang không vượt quá số lượng người dùng yêu cầu, và hệ thống cho biết tổng số sách.
- **AC5.** Danh sách hiển thị sách mới thêm lên đầu.
- **AC6.** Xóa một sách thì sau đó không còn xem được sách đó nữa.

## Liên quan
- API: `POST /books`, `GET /books`, `DELETE /books/{id}`
- Màn hình: trang chủ của app

## Ngoài phạm vi
- Tìm kiếm sách
- Đăng nhập, phân quyền
- Nhập sách hàng loạt

## Ghi chú
File này là ví dụ để thử skill `/qc:analyze`. AC5 cố ý nói chưa rõ so với đặc tả OpenAPI; skill nên nêu thành câu hỏi, không tự bịa quy tắc.
