# Spec test: PBI 002, Quản lý sách trên giao diện (lớp ui)

## 1. Phạm vi và ngoài phạm vi
**Trong phạm vi:** trang chủ `/`: thêm sách, báo lỗi khi bỏ trống tiêu đề, số sách trên đề mục, làm trống form, xóa sách (AC1 đến AC5). Thêm ba ca ngoài AC lấy từ kịch bản (thiếu tác giả, biên dưới của năm).

**Ngoài phạm vi:** tìm kiếm, đăng nhập, sửa sách (theo `pbi.md`). Không lập ca lớp api.

**Lưu ý về tính độc lập:** `server.ts` và `index.html` được đọc để hiểu hệ thống có chứa nhánh và chú thích mô tả lỗi cài sẵn. Việc chọn ca vì thế không mù với đáp án. Không dùng plan này để đo đạc. `bugs.json` không được đọc.

## 2. Quy tắc nghiệp vụ suy ra

| Mã | Quy tắc | Nguồn |
|---|---|---|
| BR1 | Sách có năm hiện dòng dạng `Dune — Frank Herbert (1965)` (dấu gạch dài) | AC1; feature "Add a book with title, author and year" |
| BR2 | Không nhập năm thì dòng không có phần trong ngoặc | AC1; feature "Add a book without a year" |
| BR3 | Bỏ trống tiêu đề thì hiện lỗi về tiêu đề và không thêm sách | AC2; feature "Adding a book without a title is refused" |
| BR4 | Tiêu đề trang hoặc đề mục cho biết đúng số sách trên kệ; số nằm cạnh chữ "Books" | AC3; feature "Counting books"; `bookshelf-free.txt` dòng 1 |
| BR5 | Thêm thành công thì ô Title và Author trống lại | AC4; feature "The form is cleared after adding a book" |
| BR6 | Xóa một sách thì sách đó biến mất, sách khác còn nguyên | AC5; feature "Deleting the second book keeps the first one" |
| BR7 | Thiếu tác giả thì hiện lỗi và không thêm sách (không có trong AC) | `bookshelf-free.txt` dòng 2; OpenAPI `BookInput.required` |
| BR8 | Năm 1000 được nhận, năm 999 bị báo lỗi về năm (không có trong AC) | feature "Year validation"; OpenAPI `BookInput.year.minimum` |

## 3. Bảng truy vết

| AC | TC-ID |
|---|---|
| AC1 | 002-ui-01, 002-ui-02 |
| AC2 | 002-ui-03, 002-ui-04 |
| AC3 | 002-ui-05, 002-ui-06, 002-ui-07 |
| AC4 | 002-ui-08 |
| AC5 | 002-ui-09, 002-ui-10, 002-ui-11 |
| Ngoài tiêu chí (BR7, BR8) | 002-ui-12, 002-ui-13, 002-ui-14 |

## 4. Nghi lệch giữa đặc tả và mã
Chỉ đọc mã, chưa chạy ca nào.

1. **Hơn 100 sách:** `benchmarks/bookshelf/public/index.html:30` chỉ tải `/books?limit=100`, còn số đếm lấy từ `total`. Từ sách thứ 101, danh sách không hiện sách mới (có thể trái AC1) và số đếm lệch số dòng.
2. **Ô Year chỉ gồm khoảng trắng:** `benchmarks/bookshelf/public/index.html:57` đổi giá trị này thành số 0 nên server từ chối. Nếu coi đây là "không nhập năm" thì trái AC1; đặc tả không nói rõ.

## 5. Giả định
- Mỗi ca bắt đầu từ kệ rỗng (feature, Background) và tự tạo dữ liệu. `seed` trong config chỉ được engine dùng khi chụp snapshot.
- App chạy không bật biến `BUGS`: config chỉ đặt `PORT`, và engine không chuyển biến môi trường ngoài danh sách cho phép (`plugin/engine/src/server.ts`).
- Đặc tả không cho nguyên văn thông báo lỗi. "Lỗi về tiêu đề / tác giả / năm" được nhận biết bằng từ `title` / `author` / `year`, không phân biệt hoa thường (002-ui-03, 12, 14).
- "Biến mất" ở AC5 được hiểu là xóa bền vững, tải lại trang vẫn không thấy (002-ui-10).
- Không ca nào kiểm thứ tự danh sách vì đặc tả không quy định.

## 6. Câu hỏi cần làm rõ
1. Thiếu tác giả và giới hạn năm có thuộc PBI 002 không? Nếu có nên bổ sung AC; nếu không thì bỏ 002-ui-12 đến 14.
2. Tiêu đề chỉ gồm khoảng trắng có bị coi là bỏ trống không?
3. Sau khi thêm thành công, ô Year có phải trống lại không? AC4 chỉ nêu Title và Author.
4. Khi thêm thất bại, dữ liệu đã nhập có phải được giữ lại không? Thông báo lỗi cũ có phải mất sau lần thêm thành công kế tiếp không?
5. Nguyên văn thông báo lỗi và ngôn ngữ hiển thị là gì?
6. Nhập năm không phải số nguyên (`abc`, `1965.5`) hoặc chỉ khoảng trắng thì giao diện phải phản ứng thế nào?
7. Kệ có phải hiển thị hơn 100 sách không?
8. Xóa có cần xác nhận không, và xóa thất bại thì phải báo gì?

## 7. Nhận xét của reviewer chưa xử lý
Chưa phản biện.
