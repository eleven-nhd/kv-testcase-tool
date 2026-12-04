# PBI 001: Vòng đời project và phân quyền

## Mô tả

Là người quản lý công việc, tôi muốn tạo, sắp xếp phân cấp, sửa, lưu trữ, nhân bản và xóa project, và kiểm soát ai được xem hay thay đổi nó, để công việc được tổ chức gọn và an toàn. Phạm vi gồm cả REST API (`/api/v2`) và giao diện web.

## Tiêu chí nghiệm thu

- **AC1** (API, giao diện) Người tạo project là owner; project mới có bốn view mặc định và một bucket backlog. [PRJ-R02, PRJ-R04, GEN-R04]
- **AC2** (API, giao diện) Title dài 1 đến 250 ký tự; title rỗng bị từ chối. [PRJ-R05, PRJ-R06]
- **AC3** (API) Identifier tối đa 10 ký tự, dùng để tạo mã task, duy nhất giữa mọi project, trùng thì báo lỗi 3007; `hex_color` tối đa 7 ký tự, không gồm `#`. [PRJ-R07, PRJ-R08, PRJ-R09, PRJ-R10]
- **AC4** (API) Project chứa task và xếp được phân cấp; tạo project con cần quyền ghi trên project cha. [PRJ-R01, PRJ-R03]
- **AC5** (API) Project không là con của chính nó (3010), không tạo vòng cha con (3011); project không tồn tại trả 404, mã 3001. [PRJ-R14, PRJ-R15, PRJ-R16]
- **AC6** (API, giao diện) Quyền Read only xem được mọi thứ nhưng không thay đổi; Read & Write xem, sửa project và tạo, sửa, xóa task; sửa cần quyền ghi, đổi cha cần quyền admin; thiếu quyền đọc trả 403, mã 3004. [PRJ-R25, PRJ-R26, PRJ-R13, PRJ-R27]
- **AC7** (API, giao diện) Lưu trữ ẩn project khỏi các view làm việc chính và làm nó chỉ đọc; ghi lên project hoặc task của nó bị từ chối (3008); danh sách project không gồm project đã lưu trữ trừ khi `is_archived=true`. [PRJ-R17, PRJ-R19, PRJ-R20]
- **AC8** (API, giao diện) Bỏ lưu trữ được; trên giao diện thực hiện từ cùng menu. [PRJ-R18]
- **AC9** (API) Project đang là project mặc định của một người dùng thì không lưu trữ được (3013) và không xóa được (3012). [PRJ-R21, PRJ-R24]
- **AC10** (API, giao diện) Chỉ admin của project được xóa; xóa project xóa luôn task, view, bucket và project con. [PRJ-R22, PRJ-R13, PRJ-R23]
- **AC11** (API, giao diện) Nhân bản tạo project mới có bản sao task, view, project con và cài đặt. [PRJ-R28]
- **AC12** (giao diện) Project được đánh dấu yêu thích hiện ở đầu sidebar. [PRJ-R29]

## Liên quan

- Wiki: [nghiệp vụ Project](../../../wiki/nghiep-vu-project.md), [tổng quan và vai trò](../../../wiki/tong-quan.md), [màn hình Project](../../../wiki/man-hinh.md), [chạy app và dữ liệu](../../../wiki/chay-va-du-lieu.md), [chưa rõ](../../../wiki/chua-ro.md)
- Đặc tả: [OpenAPI v2](../../../wiki/raw/api-v2-openapi.json.txt) (nhóm projects-*, project-users-*, project-views-list)
- Kịch bản: KB-P01 đến KB-P32 trong [kich-ban.md](../../../wiki/kich-ban.md)

## Ngoài phạm vi

- Thao tác chi tiết trên task (PBI 002), nhãn, danh sách và lọc (PBI 003).
- Chia sẻ theo team, link share, saved filter, quản lý bucket Kanban, background, webhook, subscription.
- Thùng rác và khôi phục (Q-01).
- Hành vi riêng của API v1 (PRJ-R11, PRJ-R12).

## Ghi chú

- Dữ liệu: D1, D2, DP1, DP2, DT1 đến DT3, DL1; đăng nhập và seed theo [chay-va-du-lieu.md](../../../wiki/chay-va-du-lieu.md).
- Kỳ vọng chỉ lấy từ quy tắc [Tài liệu] và đặc tả v2; quy ước assert ở đầu [kich-ban.md](../../../wiki/kich-ban.md).
- Chưa có kỳ vọng: Q-12 (khác biệt v1, v2), Q-13 (chi tiết project đã lưu trữ), Q-17 (tên, identifier bản sao), Q-19 (mã lỗi khi thiếu quyền), Q-25 (nội dung thông báo, hộp thoại).
