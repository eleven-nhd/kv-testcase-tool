status: approved
pbi: 002
layer: ui

# Plan test: PBI 002

## Bảng ca

| TC-ID | Lớp | Loại | Tiêu đề | Ưu tiên | AC | Giả định |
|---|---|---|---|---|---|---|
| 002-ui-01 | ui | happy | Thêm sách có năm thì danh sách hiện đúng dòng kèm năm | P1 | AC1 | không |
| 002-ui-02 | ui | business-rule | Thêm sách không năm thì dòng không có phần trong ngoặc | P1 | AC1 | không |
| 002-ui-03 | ui | negative | Bỏ trống tiêu đề thì hiện lỗi về tiêu đề | P1 | AC2 | có |
| 002-ui-04 | ui | state | Bỏ trống tiêu đề thì không có sách nào được thêm | P1 | AC2 | không |
| 002-ui-05 | ui | happy | Thêm hai sách thì đề mục cho biết 2 | P1 | AC3 | không |
| 002-ui-06 | ui | state | Xóa một trong hai sách thì đề mục cho biết 1 | P1 | AC3 | không |
| 002-ui-07 | ui | boundary | Kệ có 21 sách thì đề mục cho biết 21 | P2 | AC3 | không |
| 002-ui-08 | ui | state | Thêm thành công thì ô Title và Author trống lại | P1 | AC4 | không |
| 002-ui-09 | ui | happy | Xóa sách thứ hai thì chỉ còn sách thứ nhất | P1 | AC5 | không |
| 002-ui-10 | ui | state | Sách đã xóa không xuất hiện lại sau khi tải lại trang | P2 | AC5 | có |
| 002-ui-11 | ui | business-rule | Xóa sách ở giữa thì hai sách còn lại vẫn còn | P2 | AC5 | không |
| 002-ui-12 | ui | negative | Bỏ trống tác giả thì bị từ chối kèm lỗi về tác giả | P2 | (ngoài tiêu chí) | có |
| 002-ui-13 | ui | boundary | Năm 1000 được nhận | P3 | (ngoài tiêu chí) | không |
| 002-ui-14 | ui | boundary | Năm 999 bị báo lỗi về năm | P2 | (ngoài tiêu chí) | có |

## Dữ liệu và môi trường cần có
- App theo `qc/qc.config.json` (mode `managed`, cổng 3199), không bật `BUGS`.
- Reset bằng `POST /__reset` trước mỗi ca; mỗi ca tự tạo dữ liệu, không dựa vào `seed`.
- 002-ui-07 tạo 21 sách qua `POST /books` rồi mới mở trang. Các ca khác nhập qua form.
- Khi thêm nhiều sách, chờ sách trước hiện ra rồi mới thêm sách sau.
- Ca kiểm "không thêm" hoặc "không xuất hiện lại" phải chờ một tín hiệu dương (một sách còn lại hiện ra sau khi tải lại) rồi mới khẳng định.

## Ca không làm và lý do

| Ca | Lý do |
|---|---|
| Kệ rỗng cho biết 0 sách | Trang có thể hiện sẵn 0 trước khi tải dữ liệu, ca dễ đạt giả |
| Thêm sách không năm ngay sau sách có năm | Phụ thuộc việc ô Year có được làm trống không, đặc tả chưa nói (câu hỏi 3) |
| Xóa một trong hai sách trùng tiêu đề | Đặc tả không nói trùng tiêu đề có được phép không |
| Năm 2100 / 2101, tiêu đề 101 ký tự | Ràng buộc chỉ có trong OpenAPI, ngoài tiêu chí; hợp với lớp api hơn |
| Hơn 100 sách | Chưa rõ quy mô kệ cần hỗ trợ (câu hỏi 7) |
| Năm không phải số, tiêu đề toàn khoảng trắng, xóa thất bại | Đặc tả không quy định kỳ vọng |
| Tìm kiếm, đăng nhập, sửa sách | Ngoài phạm vi theo PBI |
