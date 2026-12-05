# Nghiệp vụ Điều chỉnh tồn kho (INV-R21 đến INV-R35)

[Mục lục](index.md) · [Đơn mua](nghiep-vu-don-mua.md) · [Kịch bản](kich-ban.md) · [Chạy app và dữ liệu](chay-va-du-lieu.md) · [Chưa rõ](chua-ro.md)

Nguồn: tài liệu trong gói InvenTree 1.7.0 (`docs/docs/`), bản chép ở [raw](raw/index.md). Đường dẫn API, schema và mã HTTP ghi trong kịch bản lấy từ đặc tả [raw/api-openapi.json.txt](raw/api-openapi.json.txt).

## Thêm, bớt, đếm, chuyển

- **INV-R21** [Tài liệu] Add Stock tăng số lượng tồn của mỗi stock item được chọn đúng bằng lượng đã nhập. Thao tác nằm trong menu "Stock Options" của bảng stock item.
  [raw](raw/docs_stock_adjust.md) · docs/docs/stock/adjust.md · «Stock adjustments can be accessed in any stock items table using the "Stock Options" dropdown entries:» «The in-stock quantity for each selected item is increased by the given amount.»
- **INV-R22** [Tài liệu] Remove Stock giảm số lượng tồn của mỗi stock item được chọn đúng bằng lượng đã nhập.
  [raw](raw/docs_stock_adjust.md) · docs/docs/stock/adjust.md · «The in-stock quantity for each selected item is decreased by the given amount.»
- **INV-R23** [Tài liệu] Count Stock ghi nhận số đếm tại một thời điểm; ô số lượng điền sẵn số hiện tại. Last Stocktake là ngày đếm gần nhất.
  [raw](raw/docs_stock_adjust.md) · docs/docs/stock/adjust.md · «Count stock items (stocktake) to record the number of items in stock at a given point of time. The quantity for each part is pre-filled with the current quantity»
  [raw](raw/docs_stock_index.md) · docs/docs/stock/index.md · «**Last Stocktake** - Date that this stock item was last counted»
- **INV-R24** [Tài liệu] Ô Location tùy chọn khi đếm chuyển mọi item đã đếm sang vị trí đó; bỏ trống thì item giữ vị trí cũ.
  [raw](raw/docs_stock_adjust.md) · docs/docs/stock/adjust.md · «An optional **Location** field allows all counted items to be moved to a new location in the same operation. If left blank, each item retains its current location.»
- **INV-R25** [Tài liệu] Move Stock chuyển nhiều stock item sang một vị trí mới trong một thao tác, và ghi sự kiện theo dõi cho từng item.
  [raw](raw/docs_stock_adjust.md) · docs/docs/stock/adjust.md · «Multiple stock items can be moved to a new location in a single operation. Each item is moved to the selected location, and a [stock tracking](./tracking.md) event is recorded against each stock item.»
- **INV-R26** [Tài liệu] Mỗi lần điều chỉnh stock item đều tự ghi một sự kiện theo dõi, có người thực hiện, thời điểm và thay đổi; xem ở panel History của trang stock item.
  [raw](raw/docs_stock_index.md) · docs/docs/stock/index.md · «Each stock tracking event records the user who performed the action.»
  [raw](raw/docs_stock_tracking.md) · docs/docs/stock/tracking.md · «Stock tracking events are recorded automatically whenever a stock item is adjusted» «The stock tracking history for a particular stock item is displayed in the *History* panel of the *Stock Item Detail* page:»
- **INV-R27** [Tài liệu] Stock item bật `Delete on Deplete` bị xóa tự động khi số lượng về 0.
  [raw](raw/docs_stock_availability.md) · docs/docs/stock/availability.md · «When this flag is set, if the stock quantity of the item reaches zero, the stock item will be automatically deleted from the system.»

## Thêm tồn theo gói

- **INV-R35** [Tài liệu] Tạo stock item qua API cho supplier part có pack size khác 1 bắt buộc gửi cờ `use_pack_size`, thiếu thì bị từ chối. Cờ True: số lượng và giá tính theo gói rồi quy về đơn vị của part; False: dùng nguyên giá trị gửi lên.
  [raw](raw/docs_purchasing_supplier.md) · docs/docs/purchasing/supplier.md · «When creating a stock item via the API against a supplier part with a pack size other than 1, the `use_pack_size` flag must be provided - otherwise the request will be rejected.» «If the flag is False, the quantity and purchase price are used as provided.»

## Gộp

- **INV-R28** [Tài liệu] Gộp hai item trở lên: không gộp item với chính nó, chỉ gộp item cùng part. Kết quả cộng số lượng của mọi item và tạo một stock item mới mang số lượng cuối cùng, ở vị trí được chọn.
  [raw](raw/docs_stock_adjust.md) · docs/docs/stock/adjust.md · «a stock item cannot be merged with itself» «only stock items referring to the same part can be merged» «the process of merging will add up the stock quantity for all items involved in the merge and create a new stock item with the final calculated quantity.» «Select the location for the new stock item and confirm the merge»
- **INV-R29** [Tài liệu] Supplier part và trạng thái tồn của các item gộp phải khớp, trừ khi người dùng chủ động cho phép khác nhau; hai tùy chọn này mặc định tắt.
  [raw](raw/docs_stock_adjust.md) · docs/docs/stock/adjust.md · «supplier parts between all items have to match, unless user explicitly allows supplier parts to be different (see below)» «stock status between all items have to match, unless user explicitly allows stock status to be different (see below).» «user can decide to allow mismatched suppliers or status to be merged together (disabled by default).»
- **INV-R30** [Tài liệu] Không gộp được nếu một item đã gán cho đơn bán, đang lắp trong item khác, đang chứa item khác, đã gán cho khách hàng, đang sản xuất, hoặc có serial.
  [raw](raw/docs_stock_adjust.md) · docs/docs/stock/adjust.md · «is assigned to a sale order» «or is installed in another item» «or contains other items» «or is assigned to a customer» «or is currently in production» «or is serialized»

## Trạng thái tồn và serial

- **INV-R31** [Tài liệu] Stock item mới có trạng thái mặc định OK. Đổi trạng thái của một item bằng hộp thoại Edit Stock Item, trường Status.
  [raw](raw/docs_stock_status.md) · docs/docs/stock/status.md · «The default status code for any newly created Stock Item is <span class='badge inventree success'>OK</span>» «To update the status code for an individual stock item, open the *Edit Stock Item* dialog and then select the required status code in the *Status* field»
- **INV-R32** [Tài liệu] Chỉ trạng thái OK, Attention needed, Damaged, Returned được tính là tồn "available"; trạng thái khác bị loại khỏi phép tính available. Mã trên API: 10 OK, 50 Attention needed, 55 Damaged, 60 Destroyed, 65 Rejected, 70 Lost, 75 Quarantined, 85 Returned.
  [raw](raw/docs_stock_status.md) · docs/docs/stock/status.md · «Of these, only *OK*, *Attention needed*, *Damaged* and *Returned* count as "available" stock - the remainder are excluded from availability calculations.»
  [raw](raw/api-openapi.json.txt) · OpenAPI (Status2a7Enum) · «`10` - OK» «`50` - Attention needed» «`55` - Damaged» «`60` - Destroyed» «`65` - Rejected» «`70` - Lost» «`75` - Quarantined»
- **INV-R33** [Tài liệu] Mặc định serial phải duy nhất trong một part (gồm cả biến thể). Serial sửa được sau khi tạo (Edit trong menu actions của trang stock item) và chịu cùng quy tắc kiểm như lúc tạo.
  [raw](raw/docs_stock_traceability.md) · docs/docs/stock/traceability.md · «By default, serial numbers must be unique across any given [Part](../part/index.md) instance (including any variants of that part).» «This can be achieved by navigating to the stock item's detail page, and selecting the "Edit" option from the actions menu.» «Note that any serial number adjustments are subject to the same validation rules as when the stock item was created.»
- **INV-R34** [Tài liệu] Nhập nhiều serial: liệt kê bằng dấu phẩy; `a-b` là dải gồm cả hai đầu; `a+n` là a cùng n giá trị tiếp theo (`10+3` ra 10, 11, 12, 13); `~` là serial kế tiếp; các nhóm kết hợp được.
  [raw](raw/docs_stock_traceability.md) · docs/docs/stock/traceability.md · «Individual serial numbers can be specified by separating using a comma character (`,`).» «Use a hyphen character (`-`) to specify a *range* of sequential values, inclusive of the two values separated by the hyphen.» «`10+3` | `10, 11, 12, 13`» «the tilde (`~`) character is replaced with the next available serial number.» «Any of the above patterns can be combined using multiple groups separated by the comma (`,`) character:»
