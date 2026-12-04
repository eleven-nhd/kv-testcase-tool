# Chưa rõ: mâu thuẫn trong nguồn, tài liệu không đề cập

[Mục lục](index.md) · [Project](nghiep-vu-project.md) · [Task](nghiep-vu-task.md) · [Môi trường](chay-va-du-lieu.md)

Mọi mục ở đây là **[Chưa rõ]**. Không tự kết luận là lỗi, không lấp bằng hiểu biết ngoài nguồn.

## B. Tài liệu mâu thuẫn hoặc có thể mới hơn 2.7.0

- **Q-01** Thùng rác. [help/trash](raw/help_trash.html), help/projects, help/tasks nói xóa là vào trash 30 ngày, có Undo, task xóa không hỏi; chính các trang đó ghi tính năng này không có ở 2.7.0. Đặc tả 2.7.0 không có endpoint trash/restore nhưng trường `deleted_at` lại mô tả giữ 30 ngày. Không dùng bất cứ câu nào về trash làm kỳ vọng.
- **Q-06** `repeat_mode`: mô tả v1 ghi "3 = repeats from the current date", enum v1 là 0,1,2, đặc tả v2 ghi 2.
- **Q-08** Priority: help/filters ghi 1..5; đặc tả v1 ghi "Can be anything you want". Không kỳ vọng từ chối. Tên mức: quick-add ghi 1 (low)..5 (urgent); bảng tên-số đầy đủ không có trong tài liệu đã dùng.
- **Q-12** Quy tắc gắn "(v2)" lấy từ đặc tả `/api/v2` của chính app. Trang api-v2 nói v2 bao phủ mọi thứ của v1, nhưng không cam kết từng ràng buộc áp dụng y hệt cho v1/UI. Mã HTTP khác nhau (v2: tạo 201, xóa 204, lỗi validate 422 theo docs/api-v2). Wiki này chưa chạy thử API v2 (giao diện 2.7.0 có gọi v2, ENV-O09).
- **Q-14** Tài liệu trực tuyến không đánh phiên bản theo trang; vài mục ghi là chỉ có từ bản sau 2.7.0 (trash, lưu trang web thành task, liên kết tài khoản). Mục không ghi phiên bản vẫn có thể mới hơn 2.7.0. Câu "hộp thoại cho biết số sub-project và task sẽ bị xóa" nằm trong đoạn viết theo trash nên không gắn [Tài liệu].
- **Q-19** Thiếu quyền: docs/errors có mã 3004 và 4005; chưa rõ thao tác nào trả mã nào.

## C. Tài liệu không đề cập (không có kỳ vọng)

- **Q-13** Project archive: UI phải ẩn hay khóa nút sửa nào; có xóa được project đã archive không; project con có bị archive theo không.
- **Q-15** "Overdue được làm nổi bật": không nói bằng cách nào.
- **Q-16** Title chỉ gồm khoảng trắng (project, task, label) có hợp lệ không, có cắt khoảng trắng không.
- **Q-17** Duplicate project: tên, identifier của bản sao, mặc định có chép shares không.
- **Q-18** Gỡ label không còn trên task; gắn label của người khác: tài liệu không nói mã lỗi.
- **Q-20** Reset: không nói id có đặt lại, phiên đăng nhập và bộ đếm giới hạn tốc độ có bị xóa không.
- **Q-21** Sửa task với `title:""`: TSK-R01 không nói rõ cho thao tác cập nhật qua API.
- **Q-22** Độ dài tối đa title task (đặc tả chỉ có tối thiểu 1).
- **Q-23** Trùng tên project, label, task có bị cấm không.
- **Q-24** Due date trong quá khứ; end date trước start date.
- **Q-25** Nội dung toast, hộp thoại xác nhận, thông báo validate trên UI.
- **Q-26** Giờ mặc định khi chọn ngày mà chưa đặt Default due time (tài liệu chỉ nói "usual nearest time of day").
- **Q-27** Response của thao tác cập nhật phải đủ những trường nào.
- **Q-28** Chuyển task vào project đã archive; xóa label thì task thay đổi gì qua API; xóa task thì label còn không.
