# Kịch bản Given/When/Then

[Mục lục](index.md) · [Đơn mua](nghiep-vu-don-mua.md) · [Tồn kho](nghiep-vu-ton-kho.md) · [Dữ liệu](chay-va-du-lieu.md) · [Chưa rõ](chua-ro.md)

**Then** chỉ lấy từ quy tắc [Tài liệu] (mã trong ngoặc vuông) hoặc đặc tả [raw/api-openapi.json.txt](raw/api-openapi.json.txt) (tên operationId, schema). "Chưa có kỳ vọng": không assert phần đó.

## Quy ước

- Given mặc định: reset + seed theo [chay-va-du-lieu.md](chay-va-du-lieu.md). Người dùng `manager`, `buyer`, `viewer`; không ghi người dùng thì là `manager`.
- [api]: gọi dưới `/api`, đăng nhập theo `auth.login` của config. [ui]: thao tác trên giao diện, kiểm lại bằng GET.
- Id lấy từ response hoặc tên đã lưu khi seed (`{supplierId}`, `{componentId}`...). Không ghi id cố định. Dữ liệu test tạo thêm có tiền tố `KB`.
- "Đơn mới": `POST /order/po/` `{"supplier":{supplierId},"description":"KB Ixx"}`. "Dòng": `POST /order/po-line/`. "Phát hành": `POST /order/po/{id}/issue/`. "Nhận": `POST /order/po/{id}/receive/` `{"items":[{"line_item":..,"quantity":..}],"location":..}`.
- "Item mới n": `POST /stock/` `{"part":{componentId},"quantity":n,"location":{warehouseId}}`, response là mảng.
- Mã thành công theo responses của operationId: tạo và mọi thao tác POST ở trên 201; đọc và PATCH 200.
- **Bị từ chối** = status 4xx và đọc lại thấy dữ liệu không đổi, không có gì được tạo. Mã lỗi cụ thể không assert (Q-08).
- Số thập phân so theo giá trị, không so chuỗi.
- Mã số trạng thái đơn mua không có trong nguồn (Q-01): đọc trạng thái qua `status_text` (không phân biệt hoa thường) và so `status` trước, sau.

## Đơn mua: API

- **KB-I01** [api] Nhà cung cấp và Reference. When tạo đơn với `supplier` = `{customerId}`; tạo đơn mới (supplier) ; đọc `reference` r; tạo đơn nữa với `reference` = r.
  - Then lần đầu bị từ chối [INV-R01]; lần hai 201 và `supplier` đúng [INV-R01, order_po_create]; lần ba bị từ chối, chỉ có một đơn mang r [INV-R02].
- **KB-I02** [api] Supplier part đúng nhà cung cấp. Given công ty mới `KB Supplier 2` (`is_supplier` true) và supplier part của nó cho `{componentId}`; đơn mới của `{supplierId}`. When thêm dòng với supplier part của Supplier 2; thêm dòng với `{supplierPartId}`.
  - Then lần đầu bị từ chối [INV-R03]; lần hai 201, đơn có đúng một dòng [INV-R03].
- **KB-I03** [api] Thành tiền, chiết khấu, dòng phụ, gộp dòng. Given đơn mới `order_currency` USD. When thêm dòng quantity 10, `purchase_price` 2.5, USD, không gửi discount; thêm dòng quantity 4, giá 5, discount 25, `merge_items` false; thêm dòng phụ quantity 1, `price` 7, USD; đọc đơn; thêm dòng discount -1 và dòng discount 101; thêm dòng quantity 2, giá 8, discount 100, `merge_items` false. Rồi trên một đơn mới khác thêm hai lần dòng `{supplierPartId}` (quantity 3, rồi 2), không gửi `merge_items`, destination, target date.
  - Then dòng 1 `discount` 0 [INV-R06]; `total_price` dòng 1 = 25, dòng 2 = 15 [INV-R06]; `total_price` đơn đầu = 47 [INV-R04]; discount -1 và 101 bị từ chối, dòng discount 100 có `total_price` 0 [INV-R06]; đơn thứ hai có một dòng quantity 5 [INV-R05].
- **KB-I04** [api] Auto pricing. Given hai price break cho `{supplierPartId}`: quantity 1 giá 2.00 USD, quantity 10 giá 1.50 USD (`POST /company/price-break/`); đơn mới USD. When thêm dòng quantity 20, `auto_pricing` true.
  - Then `purchase_price` = 1.50 [INV-R07, INV-R08]. Mặc định `auto_pricing` false [INV-R07].
- **KB-I05** [api] Phát hành, tạm giữ, hủy. Given đơn mới có một dòng; ghi `status` s0. When phát hành; `POST .../hold/`; `POST .../cancel/`.
  - Then phát hành 201, `status` khác s0 và `issue_date` có giá trị [INV-R12, INV-R36, PurchaseOrder.issue_date]; hold 201, `status_text` chứa "hold" [INV-R36]; cancel 201, `status_text` chứa "cancel" [INV-R19, INV-R36]; không có stock item nào mang `purchase_order` của đơn [INV-R13].
- **KB-I06** [api] Nhận từng phần rồi tự hoàn tất. Given đơn mới, dòng quantity 50 giá 2 USD, đã phát hành. When nhận 20 vào `{warehouseId}`; đọc dòng và đơn; nhận 30.
  - Then lần đầu 201, trả stock item quantity 20, `purchase_order` là đơn, `purchase_price` 2 USD, `status` 10 [INV-R13, INV-R16, INV-R31]; dòng `received` 20, đơn chưa "complete" [INV-R18]; sau lần hai `received` 50, `status_text` chứa "complete" [INV-R18].
- **KB-I07** [api] Nhận theo gói. Given supplier part mới của `{componentId}`, SKU `KB-PACK12`, `pack_quantity` "12"; đơn mới, dòng quantity 3, giá 24, `purchase_price_currency` EUR, đã phát hành. When nhận 3.
  - Then stock item quantity 36 [INV-R10, INV-R16]; `purchase_price` 2, tiền tệ EUR [INV-R09, INV-R16] (cài đặt quy đổi: Q-12).
- **KB-I08** [api] Vị trí nhận. Given đơn mới `destination` = `{warehouseId}`; dòng A quantity 2 không destination; dòng B quantity 3 `destination` = `{shelfId}`, `merge_items` false; phát hành. When nhận cả hai dòng, không gửi `location` nào.
  - Then 201; item của dòng A ở `{warehouseId}`, của dòng B ở `{shelfId}` [INV-R15].
- **KB-I09** [api] Serial khi nhận. Given part mới `KB Tracked` (`trackable`, `purchaseable`), supplier part, đơn có hai dòng quantity 3 (`merge_items` false), phát hành. When nhận dòng 1 với `serial_numbers` "101-103"; nhận dòng 2 không serial.
  - Then dòng 1 sinh ba stock item quantity 1, serial 101, 102, 103 [INV-R17, INV-R34]; dòng 2 sinh một stock item quantity 3 không serial [INV-R17].
- **KB-I10** [api] Quyền nhận hàng. Given `{purchaseOrderId}` đã được manager phát hành. When viewer nhận 5 của `{purchaseLineId}`; buyer nhận 5.
  - Then viewer bị từ chối, `received` vẫn 0 [INV-R14]; buyer 201, `received` 5 [INV-R14].
- **KB-I11** [api] Hoàn tất khi chưa đủ. Given `{purchaseOrderId}` đã phát hành, nhận 10/50. When `POST .../complete/` `{}`; rồi `{"accept_incomplete":true}`.
  - Then lần đầu bị từ chối [INV-R36]; lần hai 201, `status_text` chứa "complete", `complete_date` có giá trị, `received` vẫn 10 [INV-R18, INV-R36, PurchaseOrder.complete_date].
- **KB-I12** [api] Quá hạn. Given đơn A `target_date` `2020-01-15`, đơn B `target_date` `2099-01-15`, mỗi đơn có một dòng, cả hai đã phát hành. When đọc hai đơn và `GET /order/po/?overdue=true`.
  - Then A `overdue` true và có trong danh sách; B `overdue` false và không có [INV-R20, order_po_list]. Hoàn tất A (`accept_incomplete` true) rồi đọc lại: `overdue` false [INV-R20].

## Tồn kho: API

- **KB-I13** [api] Thêm, bớt, hết thì xóa. Given item mới 10; PATCH `delete_on_deplete` true. When `POST /stock/add/` `{"items":[{"pk":..,"quantity":"5"}],"notes":"KB I14"}`; `POST /stock/remove/` quantity 3; `GET /audit/` lọc theo item (Q-22); `POST /stock/remove/` quantity 12.
  - Then quantity lần lượt 15, 12 [INV-R21, INV-R22]; lịch sử có mục mới sau mỗi thao tác, người thực hiện qa_manager [INV-R26, audit_list]; sau lần bớt cuối `GET /stock/{id}/` trả 404 [INV-R27].
- **KB-I14** [api] Đếm và chuyển. Given item A mới 10 và item B mới 20. When `POST /stock/count/` A 7, B 25, không `location`; đếm lại A 6, B 25 với `location` = `{shelfId}`; `POST /stock/transfer/` cả hai (đủ số lượng) về `{warehouseId}`.
  - Then lần đầu quantity 7, 25, cả hai vẫn ở `{warehouseId}`, `stocktake_date` có giá trị [INV-R23, INV-R24]; lần hai quantity 6, 25, cả hai ở `{shelfId}` [INV-R24]; sau khi chuyển cả hai ở `{warehouseId}`, quantity không đổi, lịch sử mỗi item có mục mới (`GET /audit/`, Q-22) [INV-R25, INV-R26].
- **KB-I15** [api] Gộp. Given hai item mới 4 và 6 của `{componentId}`. When `POST /stock/merge/` `{"items":[{"item":a},{"item":b}],"location":{shelfId}}`.
  - Then 201; ở `{shelfId}` có stock item của `{componentId}` quantity 10; tổng tồn của part không đổi [INV-R28]. Id còn lại: chưa có kỳ vọng (Q-16).
- **KB-I16** [api] Gộp bị cấm. Given item mới a; `{assemblyStockId}`; part trackable mới `KB Serial` với hai item serial 1 và 2. When gộp a với a; a với `{assemblyStockId}`; hai item serial.
  - Then cả ba bị từ chối, số lượng các item không đổi [INV-R28, INV-R30].
- **KB-I17** [api] Khác trạng thái, khác supplier part. Given hai item mới 4 và 6, đổi item thứ hai sang status 55 (`POST /stock/change_status/`). When gộp không cờ; gộp với `allow_mismatched_status` true. Rồi hai item khác thuộc hai supplier part khác nhau của `{componentId}`: gộp không cờ; gộp với `allow_mismatched_suppliers` true.
  - Then hai lần không cờ bị từ chối [INV-R29]; hai lần có cờ 201, quantity gộp bằng tổng [INV-R28, INV-R29].
- **KB-I18** [api] Trạng thái và available. Given item mới 5. When đọc; `change_status` sang 70 (Lost); `GET /stock/?part={componentId}&available=true`; đổi sang 55 (Damaged); gọi lại.
  - Then ban đầu `status` 10 [INV-R31]; ở Lost item không có trong danh sách available [INV-R32]; ở Damaged item có [INV-R32].
- **KB-I19** [api] Cờ `use_pack_size`. Given supplier part `KB-PACK10` `pack_quantity` "10". When `POST /stock/` quantity 2, `supplier_part` đó, `purchase_price` 30 USD, không `use_pack_size`; gửi lại với true; gửi lại với false.
  - Then lần đầu bị từ chối [INV-R35]; true: quantity 20, giá 3 [INV-R35, INV-R10]; false: quantity 2, giá 30 [INV-R35].
- **KB-I20** [api] Serial duy nhất. Given part trackable mới `KB Serial`. When `POST /stock/` quantity 4, `serial_numbers` "10+3"; tạo thêm quantity 1 serial "11"; PATCH item serial 13 thành `serial` "12"; PATCH nó thành "20".
  - Then bốn item serial 10, 11, 12, 13 [INV-R34]; tạo trùng bị từ chối [INV-R33]; PATCH trùng bị từ chối [INV-R33]; PATCH "20" 200 [INV-R33].

## Giao diện

Đăng nhập theo `auth.ui`. Đường tới từng trang theo snapshot (Q-09).

- **KB-I21** [ui] Tạo đơn mua. When mở form New Purchase Order; mở danh sách chọn Supplier; chọn QA Supplier, nhập mô tả `KB I23`, Submit.
  - Then danh sách có QA Supplier, không có QA Customer [INV-R01]; đơn mới được tạo với đúng nhà cung cấp [INV-R01].
- **KB-I22** [ui] Thêm dòng, supplier part bị tắt. Given supplier part thứ hai `KB-OFF` của QA Supplier đã PATCH `active` false (API). When mở `{purchaseOrderId}`, tab Order Items, Add Line Item; mở danh sách supplier part; chọn QA-SUP-RES, quantity 7, Submit.
  - Then danh sách có QA-SUP-RES, không có KB-OFF [INV-R03, INV-R11]; đơn có thêm hàng vào dòng (API: tổng quantity các dòng = 57) [INV-R03, INV-R05]. Form có gộp dòng hay không: không assert số dòng (Q-02).
- **KB-I23** [ui] Phát hành rồi nhận một dòng. When mở `{purchaseOrderId}`, bấm Issue, xác nhận; bấm nút nhận trên dòng, nhận 50 vào QA Warehouse, xác nhận; mở tab Received Items.
  - Then đơn đã phát hành (`issue_date` có giá trị) [INV-R12]; Received Items có stock item quantity 50 [INV-R13, INV-R15]; đơn thành complete [INV-R18].
- **KB-I24** [ui] Hủy đơn. When mở `{purchaseOrderId}`, bấm Cancel, xác nhận.
  - Then `status_text` chứa "cancel", giao diện hiện trạng thái hủy [INV-R19].
- **KB-I25** [ui] Hoàn tất khi chưa nhận. Given `{purchaseOrderId}` đã phát hành (API). When bấm nút Complete trên khung chi tiết đơn, xác nhận (bật tùy chọn chấp nhận chưa đủ nếu form có).
  - Then `status_text` chứa "complete", dòng `received` 0 [INV-R18].
- **KB-I26** [ui] Nhân bản đơn. When mở `{purchaseOrderId}`, menu góc trên phải, Duplicate Order, giữ tùy chọn mặc định, Submit.
  - Then có đơn mới khác id, cùng nhà cung cấp, có dòng `{supplierPartId}` quantity 50 [INV-R20]; đơn gốc không đổi. Trạng thái, Reference đơn mới: không assert (Q-10).
- **KB-I27** [ui] Thêm và bớt tồn. When ở bảng stock item, chọn `{componentStockId}`, Stock Options, Add stock 25; rồi Remove stock 5; mở trang item, panel History.
  - Then quantity 125 rồi 120 [INV-R21, INV-R22]; History có mục của cả hai thao tác, người thực hiện qa_manager [INV-R26] (Q-20).
- **KB-I28** [ui] Đếm tồn. When chọn `{componentStockId}`, Count stock; đọc ô số lượng; nhập 90, chọn Location QA Shelf A, Submit.
  - Then ô điền sẵn 100 [INV-R23]; sau đó quantity 90, ở QA Shelf A [INV-R23, INV-R24].
- **KB-I29** [ui] Gộp. Given hai item mới 4 và 6 tại QA Shelf A (API). When ở bảng stock item chọn hai item đó, Stock Actions, Merge; chọn location QA Warehouse, không bật tùy chọn nào, Submit.
  - Then hai ô cho phép khác supplier và khác trạng thái mặc định tắt [INV-R29]; ở QA Warehouse có item mới quantity 10 [INV-R28].
- **KB-I30** [ui] Đổi trạng thái. When mở `{componentStockId}`, Edit Stock Item, chọn Status Quarantined, Submit.
  - Then trang item hiện Quarantined; API `status` 75; quantity vẫn 100 [INV-R31, INV-R32].
