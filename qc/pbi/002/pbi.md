# PBI 002: Quản lý sách trên giao diện

## Mô tả
Là thủ thư, tôi muốn thêm và xóa sách ngay trên trang Bookshelf và nhìn thấy kệ sách cập nhật.

## Tiêu chí nghiệm thu
- **AC1.** Thêm một sách có tiêu đề, tác giả và năm thì danh sách hiện dòng dạng "Dune — Frank Herbert (1965)". Không nhập năm thì dòng đó không có phần trong ngoặc.
- **AC2.** Bỏ trống tiêu đề rồi bấm thêm thì hiện thông báo lỗi về tiêu đề và không có sách nào được thêm.
- **AC3.** Tiêu đề trang hoặc đề mục cho biết đúng số sách đang có trên kệ.
- **AC4.** Sau khi thêm thành công, các ô Title và Author trống trở lại.
- **AC5.** Xóa một sách thì sách đó biến mất khỏi danh sách, các sách khác vẫn còn.

## Liên quan
- Màn hình: trang chủ (`/`)
- Kịch bản: `benchmarks/bookshelf/scenarios/bookshelf.feature`

## Ngoài phạm vi
- Tìm kiếm, đăng nhập, sửa sách

## Ghi chú
Ví dụ để thử luồng test giao diện. Không dùng để đo đạc: app này có lỗi cài sẵn bật bằng biến môi trường.
