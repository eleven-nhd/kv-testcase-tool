status: approved
pbi: 005
layer: all

# Plan test PBI 005: Đơn mua và điều chỉnh tồn kho

Chi tiết từng ca (given, when, then, nguồn) ở `plan.json`. Cột "GĐ": `*` là ca có kỳ vọng không suy chắc được từ nguồn (`assumption: true`), xem mục Giả định trong `spec.md`.

## Bảng ca API

| TC-ID | Lớp | Loại | Tiêu đề | Ưu tiên | Nguồn | GĐ |
|---|---|---|---|---|---|---|
| 005-api-01 | api | negative | Đơn mua chỉ lập được cho nhà cung cấp | P1 | AC1; INV-R01 | |
| 005-api-02 | api | negative | Reference không trùng (tạo và sửa) | P1 | AC1; INV-R02 | |
| 005-api-03 | api | negative | Dòng hàng chỉ nhận supplier part đúng nhà cung cấp | P1 | AC1; INV-R03 | |
| 005-api-04 | api | state | Supplier part bị tắt: đơn mới không thêm được, đơn cũ giữ nguyên | P1 | AC1; INV-R11 | * |
| 005-api-05 | api | business-rule | Thành tiền, chiết khấu, dòng phụ, tổng đơn | P1 | AC2; INV-R04, R06 | |
| 005-api-06 | api | boundary | Chiết khấu chỉ từ 0 đến 100 | P1 | AC2; INV-R06 | |
| 005-api-07 | api | business-rule | Gộp dòng trùng và các trường hợp không gộp | P1 | AC2; INV-R05 | |
| 005-api-08 | api | boundary | Auto Pricing theo mức giá; mặc định tắt | P1 | AC2; INV-R07, R08 | |
| 005-api-09 | api | business-rule | Auto Pricing: không đặt giá tay, tính lại theo số lượng | P2 | AC2; INV-R07 | * |
| 005-api-10 | api | state | Phát hành, tạm giữ, hủy | P1 | AC3; INV-R12, R19, R36 | * |
| 005-api-11 | api | state | Hủy đơn chưa phát hành và đã phát hành | P2 | AC3; INV-R19 | |
| 005-api-12 | api | happy | Nhận từng phần: số lượng, giá, tiền tệ, vị trí, trạng thái; đủ thì tự hoàn tất | P1 | AC4, AC5, AC8; INV-R13, R15, R16, R18, R31 | |
| 005-api-13 | api | business-rule | Nhận theo gói: số lượng, giá, tiền tệ của dòng | P1 | AC4; INV-R09, R10, R16 | |
| 005-api-14 | api | business-rule | Dòng không khai tiền tệ lấy tiền tệ đơn | P2 | AC4; INV-R09 | * |
| 005-api-15 | api | business-rule | Thứ tự vị trí nhận | P1 | AC4; INV-R15 | |
| 005-api-16 | api | negative | Nhận không có vị trí bị từ chối | P2 | AC4; INV-R15 | * |
| 005-api-17 | api | negative | Quyền nhận hàng: viewer và buyer | P1 | AC4; INV-R14 | |
| 005-api-18 | api | state | Chỉ tự hoàn tất khi mọi dòng nhận đủ | P1 | AC5; INV-R18 | |
| 005-api-19 | api | state | Hoàn tất tay đơn chưa đủ với accept_incomplete | P1 | AC5; INV-R18, R36 | |
| 005-api-20 | api | boundary | Overdue theo Target Date | P1 | AC5; INV-R20 | |
| 005-api-21 | api | happy | Nhân bản đơn | P1 | AC5; INV-R20 | * |
| 005-api-22 | api | happy | Thêm, bớt nhiều item | P1 | AC6; INV-R21, R22 | |
| 005-api-23 | api | business-rule | Lịch sử thêm, bớt, đếm ghi đúng người thực hiện | P1 | AC6; INV-R26 | * |
| 005-api-24 | api | boundary | Delete on Deplete khi bớt về 0 | P1 | AC6; INV-R27 | |
| 005-api-25 | api | business-rule | Đếm tồn, có và không có Location | P1 | AC6; INV-R23, R24 | |
| 005-api-26 | api | happy | Chuyển nhiều item; thiếu vị trí bị từ chối | P1 | AC6; INV-R25 | |
| 005-api-27 | api | happy | Gộp ba item | P1 | AC7; INV-R28 | |
| 005-api-28 | api | negative | Không gộp chính nó, khác part | P1 | AC7; INV-R28 | |
| 005-api-29 | api | negative | Không gộp item có serial | P1 | AC7; INV-R30 | |
| 005-api-30 | api | business-rule | Gộp khác trạng thái | P1 | AC7; INV-R29 | |
| 005-api-31 | api | business-rule | Gộp khác supplier part | P1 | AC7; INV-R29 | |
| 005-api-32 | api | state | Trạng thái mặc định, đổi trạng thái, mã lạ | P2 | AC8; INV-R31 | |
| 005-api-33 | api | business-rule | Trạng thái nào tính là available | P1 | AC8; INV-R32 | |
| 005-api-34 | api | happy | Sinh serial theo mẫu | P1 | AC9; INV-R34 | |
| 005-api-35 | api | negative | Serial không trùng trong part và biến thể | P1 | AC9; INV-R33 | |
| 005-api-36 | api | state | Sửa serial | P1 | AC9; INV-R33 | |
| 005-api-37 | api | business-rule | Serial lúc nhận hàng, có và không có | P1 | AC9, AC4; INV-R17, R34 | |
| 005-api-38 | api | business-rule | Cờ use_pack_size | P1 | AC10; INV-R35, R10 | |
| 005-api-39 | api | boundary | Pack 0.5 và pack để trống | P2 | AC10; INV-R35 | |
| 005-api-40 | api | boundary | Pack quantity phải lớn hơn 0 | P2 | AC10; INV-R10 | |
| 005-api-41 | api | business-rule | Nhận một phần theo gói | P1 | AC4, AC5; INV-R10, R18 | * |
| 005-api-42 | api | business-rule | Tiền tệ lấy theo nhà cung cấp | P2 | AC4; INV-R09 | * |
| 005-api-43 | api | negative | Hoàn tất thiếu accept_incomplete bị từ chối | P1 | AC5; INV-R36 | * |
| 005-api-44 | api | business-rule | Chuyển nhiều item ghi lịch sử từng item | P1 | AC6; INV-R25, R26 | * |
| 005-api-45 | api | negative | Không gộp item đã gán khách | P1 | AC7; INV-R30 | * |
| 005-api-46 | api | negative | Yêu cầu có serial trùng bị từ chối toàn bộ | P2 | AC9; INV-R33 | * |
| 005-api-47 | api | negative | Nhận hàng với serial đã tồn tại | P1 | AC9; INV-R33 | * |

## Bảng ca giao diện

| TC-ID | Lớp | Loại | Tiêu đề | Ưu tiên | Nguồn | GĐ |
|---|---|---|---|---|---|---|
| 005-ui-01 | ui | business-rule | Form đơn mua chỉ cho chọn nhà cung cấp | P1 | AC1; INV-R01 | |
| 005-ui-02 | ui | business-rule | Danh sách supplier part khi thêm dòng | P1 | AC1; INV-R03, R11 | |
| 005-ui-03 | ui | state | Phát hành đơn | P1 | AC3; INV-R12 | |
| 005-ui-04 | ui | state | Hủy đơn | P1 | AC3; INV-R19 | |
| 005-ui-05 | ui | happy | Nhận đủ dòng, đơn tự hoàn tất | P1 | AC4, AC5; INV-R13, R15, R18 | |
| 005-ui-06 | ui | business-rule | Vị trí mặc định khi nhận, nhận một phần | P2 | AC4; INV-R15 | |
| 005-ui-07 | ui | negative | Viewer không nhận được hàng | P2 | AC4; INV-R14 | * |
| 005-ui-08 | ui | state | Hoàn tất tay | P1 | AC5; INV-R18 | |
| 005-ui-09 | ui | happy | Nhân bản đơn | P1 | AC5; INV-R20 | |
| 005-ui-10 | ui | state | Hiển thị overdue | P3 | AC5; INV-R20 | * |
| 005-ui-11 | ui | happy | Thêm, bớt tồn | P1 | AC6; INV-R21, R22 | |
| 005-ui-12 | ui | happy | Đếm tồn | P1 | AC6; INV-R23, R24 | |
| 005-ui-13 | ui | happy | Chuyển nhiều item | P2 | AC6; INV-R25 | |
| 005-ui-14 | ui | happy | Gộp, tùy chọn mặc định tắt | P1 | AC7; INV-R28, R29 | |
| 005-ui-15 | ui | state | Đổi trạng thái sang Quarantined | P1 | AC8; INV-R31, R32 | |
| 005-ui-16 | ui | business-rule | Panel History ghi thêm, bớt và người thực hiện | P1 | AC6; INV-R26 | * |
| 005-ui-17 | ui | boundary | Bớt hết thì item Delete on Deplete bị xóa | P2 | AC6; INV-R27 | |

## Dữ liệu và môi trường cần có

- App InvenTree 1.7.0 theo `qc/qc.config.json`; engine khởi động, reset, seed. Không có worker.
- Hai điều kiện đang dựa vào, không kiểm được từ nguồn: audit log bật (Q-20) và tự hoàn tất đơn bật (Q-02).
- Người dùng: `manager` (mặc định), `buyer` (005-api-17, 23), `viewer` (005-api-17, 005-ui-07).
- Seed dùng: `warehouseId`, `shelfId`, `componentId`, `assemblyId`, `supplierId`, `customerId`, `supplierPartId`, `componentStockId`, `assemblyStockId`, `purchaseOrderId`, `purchaseLineId`, `managerToken`.
- Test tự tạo bằng API (tiền tố `KB`): công ty thứ hai và công ty tiền tệ GBP, supplier part (tắt, khác, có pack), price break, part trackable, part template và biến thể, vị trí `KB Bin`, các stock item.
- Quy ước: "bị từ chối" = 4xx và đọc lại thấy dữ liệu không đổi, không assert mã cụ thể (Q-08). Số thập phân so theo giá trị. Trạng thái đơn đọc qua `status_text`, không phân biệt hoa thường (Q-01). GET danh sách kèm `limit`.
- Ca UI: đăng nhập theo `auth.ui`; locator lấy từ `snapshots/ui.md` (đã chụp trang chủ, danh sách đơn mua, chi tiết đơn, tab dòng hàng, bảng stock item, chi tiết stock item). Form và hộp thoại chưa có trong bản chụp.

## Ca không làm và lý do

| Không làm | Lý do |
|---|---|
| Tạm giữ trên giao diện; thoát khỏi trạng thái giữ | Tài liệu không mô tả (Q-03). Tạm giữ chỉ có ca API 005-api-10 |
| Chuyển trạng thái bị cấm (nhận khi chưa phát hành, phát hành đơn rỗng, thao tác trên đơn đã hủy hoặc hoàn tất) | Q-04 |
| Nhận vượt, nhận 0 hoặc âm | Q-05 |
| Bớt quá tồn, thêm hoặc bớt 0 hoặc âm, đếm âm; về 0 khi Delete on Deplete tắt | Q-13, Q-14 |
| Đếm ra 0 trên item bật Delete on Deplete | Để giữ plan gọn; INV-R27 đã phủ qua đường bớt |
| Dòng phụ có chặn tự hoàn tất hay không | INV-R18 chỉ nói dòng hàng được nhận; chưa đặt ca |
| Gộp chỉ một item | Giá trị bắt lỗi thấp, kỳ vọng phải suy từ "hai item trở lên" |
| Dòng hàng quantity âm | Chưa đặt ca; OpenAPI có `minimum: 0`, có thể bổ sung nếu cần |
| Số phận item nguồn sau khi gộp; mẫu serial `~+n` | Q-16, Q-17 |
| Quyền issue, hold, cancel, complete và quyền điều chỉnh tồn bị từ chối | Q-07, Q-21 |
| Gộp item đang cài, đang chứa item khác, gán đơn bán, đang sản xuất | Cần dữ liệu thuộc phần ngoài phạm vi (đơn bán, lắp item, lệnh sản xuất) |
| Overdue đúng ngày Target Date | Q-11 |
| Quy đổi tiền tệ, làm tròn khi chia pack | Ngoài phạm vi, Q-12 |
| Reference trùng trên form giao diện | Để giữ plan gọn; quy tắc đã phủ ở 005-api-02. AC1 gắn cả giao diện nên người duyệt có thể yêu cầu thêm |
| Gộp bị từ chối trên giao diện | Để giữ plan gọn; đã phủ ở API (005-api-28 đến 31, 45) |
| Nhận cả đơn bằng nút trên khung đơn | Để giữ plan gọn; INV-R13 nêu hai cách, 005-ui-05 chỉ đi cách theo dòng. Người duyệt có thể yêu cầu thêm |
| Giao diện cho AC2, AC9, AC10 | PBI ghi các AC này chỉ ở API |
