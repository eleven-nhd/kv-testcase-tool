# PBI 005: Đơn mua và điều chỉnh tồn kho

## Mô tả

Là người phụ trách mua hàng và kho, tôi muốn lập đơn mua, phát hành, nhận hàng vào kho, kết thúc đơn, và điều chỉnh tồn kho (thêm, bớt, đếm, chuyển, gộp, đổi trạng thái, quản lý serial), để số liệu tồn đúng và truy vết được. Phạm vi gồm cả REST API (`/api`) và giao diện web.

## Tiêu chí nghiệm thu

- **AC1** (API, giao diện) Đơn mua chỉ lập được cho nhà cung cấp, Reference không trùng; dòng hàng chỉ nhận supplier part của nhà cung cấp đó và còn hoạt động. [INV-R01, INV-R02, INV-R03, INV-R11] Kịch bản KB-I01, KB-I02, KB-I21, KB-I22.
- **AC2** (API) Thành tiền, chiết khấu 0 đến 100, dòng phụ và tổng đơn tính đúng; dòng trùng được gộp theo mặc định; Auto Pricing lấy giá theo mức giá. [INV-R04, INV-R05, INV-R06, INV-R07, INV-R08] Kịch bản KB-I03, KB-I04.
- **AC3** (API, giao diện) Đơn phát hành, tạm giữ, hủy được. [INV-R12, INV-R19, INV-R36] Kịch bản KB-I05, KB-I23, KB-I24.
- **AC4** (API, giao diện) Nhận hàng tạo stock item đúng số lượng, giá, tiền tệ (kể cả theo gói) và đúng vị trí; chỉ người có quyền thêm trên đơn mua nhận được. [INV-R09, INV-R10, INV-R13, INV-R14, INV-R15, INV-R16] Kịch bản KB-I06, KB-I07, KB-I08, KB-I10, KB-I23.
- **AC5** (API, giao diện) Đơn tự hoàn tất khi nhận đủ, hoàn tất tay được khi chưa đủ; quá Target Date mà chưa hoàn tất thì overdue; nhân bản đơn giữ nhà cung cấp và dòng hàng. [INV-R18, INV-R20, INV-R36] Kịch bản KB-I06, KB-I11, KB-I12, KB-I25, KB-I26.
- **AC6** (API, giao diện) Thêm, bớt, đếm, chuyển tồn cho số lượng và vị trí đúng, có lịch sử ghi người thực hiện; item bật Delete on Deplete bị xóa khi về 0. [INV-R21, INV-R22, INV-R23, INV-R24, INV-R25, INV-R26, INV-R27] Kịch bản KB-I13, KB-I14, KB-I27, KB-I28.
- **AC7** (API, giao diện) Gộp tồn cộng đúng số lượng; bị từ chối khi tự gộp, khác part, có serial, hoặc khác trạng thái hay supplier part mà không cho phép. [INV-R28, INV-R29, INV-R30] Kịch bản KB-I15, KB-I16, KB-I17, KB-I29.
- **AC8** (API, giao diện) Stock item mới có trạng thái OK, đổi được trạng thái; chỉ OK, Attention needed, Damaged, Returned được tính là available. [INV-R31, INV-R32] Kịch bản KB-I18, KB-I30.
- **AC9** (API) Serial sinh đúng theo mẫu nhập (kể cả lúc nhận hàng), không trùng trong một part, sửa được theo cùng quy tắc. [INV-R17, INV-R33, INV-R34] Kịch bản KB-I09, KB-I20.
- **AC10** (API) Thêm tồn thủ công cho supplier part có pack size khác 1 phải khai `use_pack_size`, và số lượng, giá quy đổi đúng theo cờ. [INV-R10, INV-R35] Kịch bản KB-I19.

## Liên quan

- Wiki: [mục lục](../../../wiki/index.md), [đơn mua](../../../wiki/nghiep-vu-don-mua.md), [tồn kho](../../../wiki/nghiep-vu-ton-kho.md), [chạy app và dữ liệu](../../../wiki/chay-va-du-lieu.md), [chưa rõ](../../../wiki/chua-ro.md)
- Đặc tả: [OpenAPI 1.7.0](../../../wiki/raw/api-openapi.json.txt)
- Kịch bản: KB-I01 đến KB-I30 trong [kich-ban.md](../../../wiki/kich-ban.md)

## Ngoài phạm vi

- Đơn bán, đơn trả hàng, lệnh sản xuất, chuyển kho theo đơn (transfer order).
- Tháo rời hàng bộ, lắp và tháo item cài trong item khác, hết hạn tồn, kiểm thử tồn kho.
- Nhập dòng hàng từ file, lịch và xuất ICS, trạng thái tùy biến.
- Quản lý part, BOM, nhà sản xuất; quy đổi tỷ giá.

## Ghi chú

- Dữ liệu và người dùng (`manager`, `buyer`, `viewer`) theo [chay-va-du-lieu.md](../../../wiki/chay-va-du-lieu.md).
- Kỳ vọng chỉ lấy từ quy tắc [Tài liệu] và OpenAPI; quy ước assert ở đầu [kich-ban.md](../../../wiki/kich-ban.md).
- Chưa có kỳ vọng đáng kể: Q-03 (tạm giữ), Q-04 (chuyển trạng thái bị cấm), Q-05 (nhận vượt), Q-13 (bớt quá tồn, số âm), Q-16 (item nguồn sau khi gộp), Q-17 (mẫu serial `~+n`).
- Giả định: KB-I05 tạm giữ đơn đã phát hành rồi hủy đơn đang giữ, nguồn không liệt kê chuyển trạng thái được phép (Q-03, Q-04); KB-I11 coi việc đóng đơn chưa đủ mà không có `accept_incomplete` là bị từ chối, suy từ mô tả của cờ.
- Giả định: mã trạng thái đơn mua không có trong nguồn nên đọc qua `status_text` (Q-01); hành vi tự hoàn tất không phụ thuộc đổi cài đặt (Q-02); lịch sử tồn kho dựa vào audit log đang bật (Q-20).

## Trạng thái duyệt

Đã duyệt (2026-12-05): Claude duyệt theo uỷ quyền của người thực hiện, không có người xem.
