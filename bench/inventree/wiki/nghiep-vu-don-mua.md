# Nghiệp vụ Đơn mua (INV-R01 đến INV-R20, INV-R36)

[Mục lục](index.md) · [Tồn kho](nghiep-vu-ton-kho.md) · [Kịch bản](kich-ban.md) · [Chạy app và dữ liệu](chay-va-du-lieu.md) · [Chưa rõ](chua-ro.md)

Nguồn: tài liệu trong gói InvenTree 1.7.0 (`docs/docs/`), bản chép ở [raw](raw/index.md). Đường dẫn API, schema và mã HTTP ghi trong kịch bản lấy từ đặc tả [raw/api-openapi.json.txt](raw/api-openapi.json.txt).

## Tạo đơn và dòng hàng

- **INV-R01** [Tài liệu] Đơn mua gắn với một nhà cung cấp; chỉ công ty có thuộc tính Supplier mới được hiện và chọn.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «A purchase order is linked to a specific supplier, select one in the list of existing suppliers.» «Only companies with the "Supplier" attribute enabled will be shown and can be selected»
- **INV-R02** [Tài liệu] Mỗi đơn mua được định danh duy nhất bằng trường Reference.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «Each Purchase Order is uniquely identified by its *Reference* field.»
- **INV-R03** [Tài liệu] Dòng hàng thêm ở tab Order Items, nút Add Line Item; phải tham chiếu một supplier part, và chỉ supplier part của nhà cung cấp trên đơn mới chọn được.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «Only parts from the supplier selected for the purchase order will be shown and can be selected» «While [line items](#add-line-items) must reference a particular supplier part»
- **INV-R04** [Tài liệu] Dòng phụ (extra line item) dùng cho khoản không gắn supplier part, ví dụ phí vận chuyển. Tổng giá đơn là tổng Line Total (Quantity * Unit Price, có chiết khấu thì theo INV-R06) của mọi dòng hàng và dòng phụ.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «extra line items are available for any other itemized information that needs to be conveyed with the order - for example freight charges or service fees.»
  [raw](raw/docs_concepts_pricing.md) · docs/docs/concepts/pricing.md · «Line Total = Quantity * Unit Price» «An order's overall *Total Price* is calculated by summing the *Line Total* of every line item and [extra line item](#extra-line-items) associated with the order.»
- **INV-R05** [Tài liệu] Khi tạo dòng đơn mua qua API, `merge_items` mặc định true: gộp các mục cùng part, destination và target date thành một dòng.
  [raw](raw/api-openapi.json.txt) · OpenAPI (PurchaseOrderLineItem.merge_items) · «Merge items with the same part, destination and target date into one line item»
- **INV-R06** [Tài liệu] Dòng hàng và dòng phụ có chiết khấu tùy chọn từ 0% đến 100%, mặc định 0%; Line Total = Quantity * Unit Price * (1 - Discount / 100).
  [raw](raw/docs_concepts_pricing.md) · docs/docs/concepts/pricing.md · «support an optional *Discount* field, expressed as a percentage between 0% and 100%.» «Line Total = Quantity * Unit Price * (1 - Discount / 100)» «The discount percentage is optional, and defaults to 0% (no discount) if not specified.»
- **INV-R07** [Tài liệu] Auto Pricing tính đơn giá dòng hàng từ bảng giá của supplier part theo số lượng; khi bật thì đơn giá không sửa tay được; mặc định tắt.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «Enable the *Auto Pricing* option to automatically calculate the line item's *Unit Price*» «While enabled, the *Unit Price* field is calculated automatically and cannot be edited manually. This option is disabled by default.»
- **INV-R08** [Tài liệu] Mức giá (price break) áp dụng khi mua ít nhất số lượng đã ghi; giá là giá của một gói; được dùng để gợi ý giá mua.
  [raw](raw/docs_purchasing_supplier.md) · docs/docs/purchasing/supplier.md · «Each price break defines the price of the supplier part when purchasing at least the specified quantity.» «The price entered for a supplier price break is the price of a *single pack*» «Suggest a purchase price when adding a supplier part to a [purchase order](./purchase_order.md)»
- **INV-R09** [Tài liệu] Thứ tự ưu tiên tiền tệ của dòng hàng: tiền tệ dòng, tiền tệ đơn, tiền tệ nhà cung cấp, tiền tệ mặc định của hệ thống.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «The currency code can be specified for an individual purchase order. If not specified, the default currency specified against the [supplier](./supplier.md) will be used.» «1. Line item currency» «2. Purchase order currency» «3. Supplier currency» «4. Default (base) currency»
- **INV-R10** [Tài liệu] Supplier part có số lượng gói (Pack Quantity), bỏ trống là 1, phải lớn hơn 0. Số lượng dòng đơn mua là số gói, giá mua là giá một gói.
  [raw](raw/docs_purchasing_supplier.md) · docs/docs/purchasing/supplier.md · «If left blank, the pack size is 1» «The pack quantity must be greater than zero.» «the quantity is the number of packs ordered, and the purchase price is the cost of a single pack»
- **INV-R11** [Tài liệu] Supplier part bị tắt (`active`) không còn được chọn cho đơn mua mới; đơn mua đã tham chiếu nó giữ nguyên.
  [raw](raw/docs_purchasing_supplier.md) · docs/docs/purchasing/supplier.md · «By disabling the part in the InvenTree system, it will no longer be available for selection in new purchase orders. However, any existing purchase orders which reference the supplier part will remain intact.»

## Phát hành, nhận hàng, kết thúc

- **INV-R12** [Tài liệu] Thêm xong dòng hàng thì phát hành đơn bằng nút Issue ở khung chi tiết đơn rồi xác nhận đơn đã được gửi.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «Once all the line items were added, click on the {{ icon("send", title="Issue") }} button on the main purchase order detail panel and confirm the order has been submitted.»
- **INV-R13** [Tài liệu] Hàng nhận về được chuyển thành tồn kho; nhận được từng dòng (nút trên dòng) hoặc cả đơn (nút trên khung chi tiết đơn). Mỗi mục đã nhận thành một stock item, xem ở tab Received Items.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «either individually: click on {{ icon("clipboard-check") }} button on each line item» «Each item marked as "received" is automatically converted into a stock item.» «To see the list of stock items created from the purchase order, click on the»
- **INV-R14** [Tài liệu] Đánh dấu nhận hàng cần quyền "Purchase order" ADD.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «Marking line items as received requires the "Purchase order" ADD permission.»
- **INV-R15** [Tài liệu] Khi nhận phải chỉ định vị trí. Vị trí mặc định là destination của đơn; destination ghi ở dòng hàng thắng destination của đơn.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «When receiving items from a purchase order, the location of the items must be specified.» «When receiving items, the location will default to the destination location.» «A destination specified at the line item level will override the destination specified at the order level.»
- **INV-R16** [Tài liệu] Khi nhận một dòng, số lượng vào kho = số gói * số lượng gói; giá mua của stock item = giá gói / số lượng gói. Đơn giá và tiền tệ của dòng được chuyển sang stock item (mặc định giữ tiền tệ của dòng).
  [raw](raw/docs_purchasing_supplier.md) · docs/docs/purchasing/supplier.md · «the quantity added to stock is the number of packs multiplied by the pack quantity. The purchase price recorded against the new stock item is the pack price divided by the pack quantity»
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «The unit cost of the purchase order line item is transferred across to the created stock item. By default, the same currency is used for the stock item as was used for the purchase order line item.»
- **INV-R17** [Tài liệu] Part trackable: số serial nhập được lúc nhận; có serial thì mỗi đơn vị là một stock item riêng; không bắt buộc, bỏ trống thì tạo một stock item không serial cho cả số lượng nhận.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «If provided, an individual (serialized) stock item is created for each unit received.» «Serial numbers are *not* required to receive a trackable part - if left blank, a single (non-serialized) stock item is created for the received quantity.»
- **INV-R18** [Tài liệu] Khi số đã nhận bằng hoặc vượt số lượng của mọi dòng, đơn tự động thành complete. Cũng hoàn tất tay được khi chưa nhận đủ.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «Once the quantity of all __received__ items is equal or above the quantity of all line items, the order will be automatically marked as __complete__.» «It is also possible to complete the order before all items were received (or if there were missing items).»
- **INV-R19** [Tài liệu] Đơn không được xử lý thì hủy được (nút Cancel ở khung chi tiết đơn, rồi xác nhận).
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «In the event that the order won't be processed, user has the option of cancelling the order instead.» «button on the main purchase order detail panel and confirm the purchase order has been cancelled.»
- **INV-R20** [Tài liệu] Nhân bản đơn (Duplicate Order trong menu góc trên phải) tạo đơn mới dùng cùng nhà cung cấp và thông tin dòng hàng. Đơn tới Target Date mà chưa hoàn tất bị đánh dấu overdue.
  [raw](raw/docs_purchasing_purchase_order.md) · docs/docs/purchasing/purchase_order.md · «Duplicating a Purchase Order allows the user to quickly create a new *copy* of an existing order, using the same supplier and line item information.» «select the *Duplicate Order* action from the menu in the top-right of the screen» «If the *Target Date* of the purchase order is reached but the order has not been completed, the order will be marked as *overdue*.»

## Thao tác trạng thái trên API

- **INV-R36** [Tài liệu] API có thao tác riêng để phát hành, tạm giữ, hủy và hoàn tất đơn mua (`POST /order/po/{id}/issue/`, `hold/`, `cancel/`, `complete/`). Hoàn tất nhận cờ `accept_incomplete`, mặc định false, để cho phép đóng đơn còn dòng chưa nhận đủ.
  [raw](raw/api-openapi.json.txt) · OpenAPI (order_po_issue_create, order_po_hold_create, order_po_cancel_create, order_po_complete_create, PurchaseOrderComplete) · «API endpoint to 'place_order' the current item.» «API endpoint to 'hold_order' the current item.» «API endpoint to 'cancel_order' the current item.» «API endpoint to 'complete_order' the current item.» «Allow order to be closed with incomplete line items»
