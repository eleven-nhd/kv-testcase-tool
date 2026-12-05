# Chưa rõ: mâu thuẫn trong nguồn, tài liệu không đề cập

[Mục lục](index.md) · [Nghiệp vụ](nghiep-vu-issue.md) · [Kịch bản](kich-ban.md)

Mọi mục ở đây là **[Chưa rõ]**. Không tự kết luận là lỗi, không lấp bằng hiểu biết ngoài nguồn.

## A. Phiên bản và khác biệt giữa nguồn

- **Q-01** App đang chạy là 1.27.0, còn tài liệu trên docs.gitea.com viết chung cho dòng 1.27. Không có bản tài liệu riêng cho 1.27.0; không phải câu nào cũng chắc chắn đúng cho bản đang chạy.
- **Q-02** Lọc nhiều nhãn: API lấy issue có bất kỳ nhãn nào (GIT-R17), giao diện chỉ hiện issue có đủ mọi nhãn (GIT-R31). Mỗi quy tắc chỉ áp dụng cho bề mặt của nó.
- **Q-03** Mô tả `issueEditIssue` nói phiên bản nội dung không khớp trả 409 (GIT-R14), nhưng danh sách responses của thao tác không có 409. Sửa thành công ghi mã 201.

## B. Quyền

- **Q-04** Bảng quyền không nói người quyền Read có sửa hay đóng được issue do chính mình tạo không.
- **Q-05** Không nói ai được tạo, sửa, xóa nhãn và milestone của repository ("Add labels" là gắn nhãn lên issue). `issueCreateLabel`, `issueCreateMilestone` không liệt kê 403.
- **Q-06** Người quyền Read tạo issue kèm `labels`, `milestone`, `assignees`: không nói bị từ chối hay bị bỏ qua. Chỉ kỳ vọng được rằng nhãn không được gắn (GIT-R03, GIT-R04).
- **Q-07** Người không phải cộng tác viên (kể cả sau khi bị gỡ) truy cập repository riêng tư: không có câu nào nói bị từ chối hay trả mã gì.
- **Q-08** Đoạn "For a private repository..." (GIT-R05) không ghi rõ áp dụng cho mức quyền nào; đoạn sau đó mới tách Write và Admin.
- **Q-09** Bị từ chối do thiếu quyền trả 403 hay 404: chỉ biết danh sách responses, không biết trường hợp nào trả mã nào.
- **Q-10** Cộng tác viên: `permission` ngoài tập, thêm chính owner, thêm người không tồn tại, bỏ trống `permission` thì mức mặc định là gì.
- **Q-11** Chặn người dùng: mã lỗi khi người bị chặn thao tác; bỏ chặn có khôi phục vai trò cộng tác viên không.

## C. Issue, nhãn, milestone

- **Q-12** Độ dài tối đa title; title rỗng hoặc chỉ khoảng trắng; cắt khoảng trắng.
- **Q-13** Mặc định của `state` khi liệt kê issue.
- **Q-14** Hạn chỉ tính ngày (GIT-R15): múi giờ dùng để cắt ngày, giờ trả về trong `due_date`.
- **Q-15** Màu nhãn: chỉ có ví dụ `#00aabb`. Không nói có nhận màu thiếu `#`, màu sai định dạng; định dạng màu khi đọc lại. Nhãn trùng tên.
- **Q-16** Nhãn exclusive: khi gắn thêm nhãn cùng phạm vi thì nhãn cũ bị thay hay nhãn mới bị từ chối. Chỉ kỳ vọng được "nhiều nhất một" (GIT-R29). Gửi hai nhãn cùng phạm vi trong một request: nhãn nào được giữ.
- **Q-17** Milestone: không có trang tài liệu riêng. Không nói `title` bắt buộc hay không, trùng tên, định dạng `due_on`, xóa milestone thì issue ra sao, đóng milestone có đóng issue không, milestone đã đóng có gắn được không.
- **Q-18** Không có trang tài liệu người dùng riêng cho issue (tạo, sửa, bình luận, khóa, xóa). Ai được xóa issue, khóa issue ngăn gì: không nói.
- **Q-19** Đóng, mở bằng commit (GIT-R20): độ trễ; commit tạo qua API `contents` có được coi là "pushed" không (kịch bản dùng cách này là giả định); từ khóa khi người commit không có quyền.
- **Q-20** Ghim issue: mã lỗi khi vượt giới hạn (GIT-R24); giới hạn 3 là mặc định cấu hình, môi trường đo có thể đặt khác.
- **Q-21** Phân trang: `limit` vượt `MAX_RESPONSE_ITEMS`; định dạng đầy đủ của header `Link`.

## D. Giao diện

- **Q-22** Không có tài liệu về locator, thông báo lỗi, nút bị ẩn hay vô hiệu khi thiếu quyền hay thiếu trường bắt buộc. Chỉ assert kết quả (dữ liệu có đổi hay không), không assert cách giao diện ngăn.
- **Q-23** Đường dẫn trang giao diện, ngoài cách tạo nhãn (Issues rồi Labels, GIT-R25) và query `title`, `body` của trang New Issue (GIT-R23), không có trong tài liệu đã dùng.
