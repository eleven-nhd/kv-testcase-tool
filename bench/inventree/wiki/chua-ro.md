# Chưa rõ: mâu thuẫn trong nguồn, tài liệu không đề cập

[Mục lục](index.md) · [Đơn mua](nghiep-vu-don-mua.md) · [Tồn kho](nghiep-vu-ton-kho.md) · [Kịch bản](kich-ban.md)

Mọi mục ở đây là **[Chưa rõ]**. Không tự kết luận là lỗi, không lấp bằng hiểu biết ngoài nguồn.

## A. Chỗ nguồn không đủ

- **Q-01** Các trang tài liệu chèn bảng mã trạng thái và loại sự kiện bằng macro (`statuscodes`), bản trong gói không có giá trị. Mã số trạng thái chỉ lấy từ đặc tả khi đặc tả có ghi.
- **Q-02** Bảng cài đặt (`globalsetting`) cũng là macro: không biết giá trị mặc định của tự động hoàn tất đơn, gộp dòng trùng, sửa đơn đã hoàn tất, vị trí nhận mặc định, cho sửa serial. Wiki dựa vào hành vi mà phần văn xuôi mô tả.

## B. Đơn mua

- **Q-03** Tài liệu đơn mua không mô tả trạng thái tạm giữ (hold): vào từ trạng thái nào, thoát ra bằng cách nào, khi đang giữ được làm gì. Chỉ đặc tả có thao tác hold.
- **Q-04** Không nói chuyển trạng thái nào bị cấm: nhận hàng khi chưa phát hành, phát hành đơn không có dòng, hủy đơn đã hoàn tất, phát hành lại đơn đã hủy, thêm dòng sau khi phát hành hay hoàn tất. Không đặt kỳ vọng.
- **Q-05** Nhận vượt số đặt: câu về tự động hoàn tất nói "bằng hoặc vượt" nhưng không nói có được nhận vượt hay không. Nhận số lượng 0 hoặc âm không được nói.
- **Q-06** Hoàn tất khi còn dòng chưa nhận: không nói giao diện hay API có yêu cầu xác nhận hay cờ riêng.
- **Q-07** Chỉ nói quyền cần để nhận hàng (INV-R14). Quyền cần để phát hành, hủy, hoàn tất, tạm giữ không được nói riêng; trang quyền chỉ định nghĩa bốn mức View, Change, Add, Delete.
- **Q-08** Mã lỗi khi bị từ chối (supplier part khác nhà cung cấp, công ty không phải supplier, reference trùng, chiết khấu ngoài 0 đến 100, thiếu quyền) không có trong tài liệu.
- **Q-09** Trang đơn mua dẫn đường "Purchasing" rồi chọn "Build Orders" ở sidebar; trang nhà cung cấp lại gọi thẻ điều hướng là "Buy". Tên menu không dùng làm kỳ vọng.
- **Q-10** Nhân bản đơn: không liệt kê trường nào được chép, trạng thái và Reference của đơn mới. Hộp thoại chỉ minh họa bằng ảnh.
- **Q-11** Overdue: không nói đúng ngày Target Date đã tính quá hạn chưa. Kịch bản chỉ dùng ngày cách xa hôm nay.
- **Q-12** Quy đổi tiền tệ khi nhận phụ thuộc cài đặt Convert Currency (Q-02). Làm tròn đơn giá khi chia cho pack size không được nói.

## C. Tồn kho

- **Q-13** Bớt nhiều hơn số đang có, thêm hoặc bớt số 0 hay số âm, đếm ra số âm: không được nói.
- **Q-14** Số lượng về 0 khi `Delete on Deplete` tắt, và giá trị mặc định của cờ này, không được nói.
- **Q-15** Vị trí "structural" được mô tả là không gắn trực tiếp stock item, nhưng không có câu nào nói thao tác chuyển hay tạo tồn vào đó bị từ chối ra sao.
- **Q-16** Gộp: tài liệu nói tạo stock item mới; không nói item nguồn bị xóa hay giữ lại, item kết quả có dùng lại id cũ không, nhận serial, batch, giá của item nào. Chỉ kỳ vọng tổng số lượng, part, vị trí.
- **Q-17** Serial `a+n`: phần chữ của trang truy vết nói số sau dấu `+` là số lượng serial được sinh, bảng ví dụ lại cho `10+3` ra bốn giá trị (INV-R34 theo bảng). Với `~`, bảng ở trang truy vết cho `~+5` ra năm giá trị, trang part trackable cho `~+2` ra ba giá trị. Không đặt kỳ vọng cho `~+n`.
- **Q-18** Serial trùng hoặc sai dạng: chỉ nói có thông báo lỗi (ảnh), không nói mã hay nội dung.
- **Q-19** Đổi trạng thái: trang theo dõi tồn nói sửa stock item được ghi như cập nhật thường trong audit log, trang trạng thái chỉ nói đổi qua Edit. Loại sự kiện lịch sử của đổi trạng thái không đặt kỳ vọng.
- **Q-20** Lịch sử tồn kho phụ thuộc cài đặt audit log; mặc định của cài đặt này không có trong bản trong gói (Q-02).
- **Q-21** Không nói quyền Change của vai trò Stock có đủ cho thêm, bớt, đếm, chuyển, gộp hay cần thêm Add, Delete.
- **Q-22** Đặc tả có `GET /audit/` lọc theo `model_type`, `model_id` nhưng không nói giá trị `model_type` của stock item, cũng không liệt kê `event_type`. Kịch bản chỉ kỳ vọng có mục mới và người thực hiện.
