# PBI 004: Issue, nhãn, milestone và quyền cộng tác viên trên repository

## Mô tả

Là người quản lý một repository, tôi muốn theo dõi công việc bằng issue, phân loại bằng nhãn và milestone, và kiểm soát cộng tác viên được làm gì, để nhóm làm việc có trật tự và an toàn. Phạm vi gồm cả REST API (`/api/v1`) và giao diện web.

## Tiêu chí nghiệm thu

- **AC1** (API, giao diện) Cộng tác viên quyền Read xem và tạo được issue, bình luận được, nhưng không gắn, gỡ nhãn và không đóng issue của người khác. [GIT-R03, GIT-R04, GIT-R05] Kịch bản KB-G05, KB-G06, KB-G27.
- **AC2** (API, giao diện) Cộng tác viên quyền Write gắn nhãn, gán người, đóng issue; người gán được là người có quyền ghi. [GIT-R04, GIT-R10] Kịch bản KB-G04, KB-G07, KB-G28.
- **AC3** (API) Owner thêm, đổi mức (Read, Write, Admin), kiểm và gỡ cộng tác viên; Admin sửa được cài đặt repository; người không phải owner không xóa được repository. [GIT-R01, GIT-R02, GIT-R06, GIT-R07, GIT-R08, GIT-R09] Kịch bản KB-G01, KB-G02, KB-G03.
- **AC4** (API, giao diện) Tạo issue bắt buộc title; sửa nội dung với `content_version` cũ bị từ chối 409; hạn chỉ tính ngày và xóa được; trang New Issue điền sẵn từ URL. [GIT-R13, GIT-R14, GIT-R15, GIT-R23] Kịch bản KB-G08, KB-G09, KB-G10, KB-G26.
- **AC5** (API) Danh sách issue lọc được theo trạng thái, nhãn (bất kỳ nhãn nào), milestone (tên hoặc id), bỏ qua giá trị không tồn tại, và phân trang được. [GIT-R16, GIT-R17, GIT-R18, GIT-R19] Kịch bản KB-G11, KB-G12, KB-G13.
- **AC6** (API, giao diện) Nhãn bắt buộc tên và màu; trên issue thêm (theo id hoặc tên), thay, gỡ một, gỡ hết được. [GIT-R25, GIT-R26, GIT-R27, GIT-R28] Kịch bản KB-G14, KB-G15, KB-G22, KB-G23.
- **AC7** (API, giao diện) Một issue có nhiều nhất một nhãn exclusive trong một phạm vi (tính theo `/` cuối); trên giao diện lọc nhiều nhãn lấy issue có đủ mọi nhãn, Alt bấm để loại nhãn. [GIT-R29, GIT-R30, GIT-R31, GIT-R32] Kịch bản KB-G16, KB-G24, KB-G25.
- **AC8** (API) Milestone có trạng thái mở, đóng (danh sách mặc định chỉ gồm mở), đếm đúng số issue mở và đóng, đọc được theo id hoặc tên. [GIT-R33, GIT-R34, GIT-R35] Kịch bản KB-G17.
- **AC9** (API, giao diện) Commit trên nhánh chính có từ khóa thì đóng, mở lại issue; nhánh khác mặc định không đóng; `#số` trong bình luận thành link và để lại ghi chú ở issue được nhắc. [GIT-R20, GIT-R21, GIT-R22] Kịch bản KB-G18, KB-G19, KB-G29.
- **AC10** (API) Người bị chặn bị gỡ khỏi cộng tác viên, không mở được issue và không bình luận được; mỗi repository mặc định ghim tối đa 3 issue. [GIT-R11, GIT-R12, GIT-R24] Kịch bản KB-G20, KB-G21.

## Liên quan

- Wiki: [mục lục](../../../wiki/index.md), [nghiệp vụ](../../../wiki/nghiep-vu-issue.md), [chạy app và dữ liệu](../../../wiki/chay-va-du-lieu.md), [chưa rõ](../../../wiki/chua-ro.md)
- Đặc tả: [swagger 1.27.0](../../../wiki/raw/api-swagger.json.txt)
- Kịch bản: KB-G01 đến KB-G29 trong [kich-ban.md](../../../wiki/kich-ban.md)

## Ngoài phạm vi

- Pull request, wiki, release, package, Actions, project board.
- Repository của tổ chức, team.
- Khóa issue, đính kèm, reaction, theo dõi thời gian, phụ thuộc giữa issue, mẫu issue.
- Thông báo và email.

## Ghi chú

- Dữ liệu và người dùng (`owner`, `writer`, `reader`) theo [chay-va-du-lieu.md](../../../wiki/chay-va-du-lieu.md).
- Kỳ vọng chỉ lấy từ quy tắc [Tài liệu] và swagger; quy ước assert ở đầu [kich-ban.md](../../../wiki/kich-ban.md).
- Chưa có kỳ vọng đáng kể: Q-05 (ai tạo nhãn, milestone), Q-07 (người ngoài repository riêng tư), Q-09 (403 hay 404), Q-16 (nhãn exclusive nào được giữ), Q-17 (milestone), Q-22 (giao diện khi thiếu quyền).
- Giả định: KB-G18, KB-G19 dùng commit tạo qua API (Q-19); KB-G21 dựa vào giới hạn mặc định (Q-20).

## Trạng thái duyệt

Đã duyệt (2026-12-05): Claude duyệt theo uỷ quyền của người thực hiện, không có người xem.
