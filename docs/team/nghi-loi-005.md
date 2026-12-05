# Nghi lỗi PBI 005 (InvenTree 1.7.0): bằng chứng và quyết định

**Quyết định do phiên Claude chính đưa ra theo uỷ quyền của người thực hiện (2026-12-05). Không có người xem lại.** Phiên này cùng họ mô hình với phiên sinh test và đã biết kết quả chấm trước khi quyết.

- Lần chạy: `20261205-144113` (64 test: 51 pass, 10 fail do assert, 1 element_mismatch, 1 locator_error, 1 harness_error; 2 trong 64 flaky; 0 vòng sửa). Lần chấm: `20261205-144113-1.7.5-1`.
- Trên 1.7.5: nhóm (a) 0; nhóm (c) 9 (8 fail do assert, 1 element_mismatch); pass ở cả hai 51; flaky 2; không chạy được 2.
- Phiên run-test ghi 9 bản ghi nghi lỗi (D1 đến D9).
- Tái hiện D1 đến D5: gọi API trực tiếp trên dữ liệu mới, ngoài bộ test và ngoài engine, lần lượt trên 1.7.0 và 1.7.5. Hai bản cho đầu ra giống nhau. D6 đến D9 chỉ đọc lại mã test, ảnh chụp trang lúc fail và nhật ký, không tái hiện riêng.

## D1 (`005-api-03`, `005-api-06`): sửa một phần dòng đơn mua bị từ chối. **Xác nhận** (lệch giữa đặc tả API và hành vi)

Đặc tả (OpenAPI 1.7.0, `order_po_line_partial_update`, schema `PatchedPurchaseOrderLineItem`): PATCH sửa một phần, không trường nào bắt buộc.

| `PATCH /api/order/po-line/{id}/` | Trả về |
|---|---|
| `{"quantity":2}`, `{"discount":100}`, `{"discount":0}`, `{"reference":"KB"}`, `{"notes":"KB"}` | 400 `Supplier part must be specified` |
| `{"part":1,"quantity":2}` | 400 `Purchase order must be specified` |
| `order` + `part` + `{"quantity":12}` | 200 |
| `order` + `part` + `{"discount":101}` hoặc `-1` | 400, đúng thông báo giới hạn chiết khấu |
| `order` + `part` + `{"discount":100}` | 200, thành tiền 0 |

Lý do xác nhận: mọi lời gọi sửa một phần đều bị từ chối trừ khi gửi lại cả `order` và `part`, trái với đặc tả. Giới hạn: giới hạn chiết khấu và các quy tắc khác vẫn đúng khi gửi đủ; lỗi nằm ở đường sửa một phần.

Hệ quả cho chất lượng test: trong `005-api-03` và `005-api-06`, các assertion chỉ đòi mã 4xx cho PATCH sai **đã đạt vì lý do khác** (thiếu `order`/`part`), không phải vì quy tắc cần kiểm. `005-api-09` (harness_error, không tính) dừng vì cùng nguyên nhân.

## D2 (`005-api-04`): supplier part đã tắt vẫn thêm được vào đơn mới. **Chưa quyết**

`PATCH` tắt supplier part (200, đọc lại `active=false`) rồi `POST` dòng đơn mua mới dùng nó: 201 ở cả hai bản. Tài liệu chỉ nói nó không còn **được chọn** trong đơn mới; ca giao diện `005-ui-02` (danh sách chọn không có nó) đạt. Việc API phải từ chối là giả định (plan đã đánh dấu).

## D3 (`005-api-14`, `005-api-42`): tiền tệ của hàng nhận. **Chưa quyết**

| Tình huống (tiền tệ cơ sở USD) | Dòng ngay sau khi tạo | Stock nhận về |
|---|---|---|
| Đơn GBP, dòng không khai | USD | USD |
| Nhà cung cấp GBP, đơn và dòng không khai | USD | USD |
| Dòng khai GBP | GBP | GBP |

API điền sẵn tiền tệ cơ sở cho dòng ngay lúc tạo, nên thứ tự ưu tiên trong tài liệu (dòng, đơn, nhà cung cấp, cơ sở) không bao giờ rơi xuống bước 2 và 3 qua đường này. Hàng nhận về giữ đúng tiền tệ của dòng. Tài liệu không nói API phải để trống tiền tệ của dòng; giao diện có thể điền sẵn khác. Chưa đủ căn cứ để xác nhận hay bác.

## D4 (`005-api-15`): destination của dòng bị destination của đơn lấn. **Xác nhận**

Tài liệu (Purchase Orders, "Item Location"): «A destination specified at the line item level will override the destination specified at the order level.»

Nhận hàng bằng `POST /api/order/po/{id}/receive/` không gửi `location`:

| Đơn | Dòng | Hàng vào |
|---|---|---|
| destination = kho | A không khai, B = kệ (đã lưu trên dòng) | A và B đều vào **kho** |
| destination = kho | một dòng = kệ | **kho** |
| không destination | một dòng = kệ | kệ |

Lý do xác nhận: destination của dòng chỉ có tác dụng khi đơn không khai destination, trái câu "override". Giới hạn: câu trong tài liệu nằm ở phần mô tả thao tác nhận trên giao diện; ảnh chụp ở `005-ui-06` cho thấy form giao diện điền sẵn đúng destination của dòng. Lỗi quan sát được ở đường API không gửi `location`.

## D5 (`005-api-25`): đếm ra đúng số đang có thì không ghi ngày kiểm kê. **Xác nhận**

Tài liệu: «Count stock items (stocktake) to record the number of items in stock at a given point of time.» và «**Last Stocktake** - Date that this stock item was last counted».

| `POST /api/stock/count/` | Trả về | `stocktake_date` |
|---|---|---|
| A đang 10, đếm 7 | 201 | ngày hôm nay |
| B đang 20, đếm 20 | 201 | `null` |
| đếm B = 20 lần nữa, riêng | 201 | `null` |

Lý do xác nhận: item đã được đếm, lệnh báo thành công, nhưng "ngày đếm gần nhất" không được ghi. Giới hạn: có thể ứng dụng chủ ý bỏ qua item không đổi; tài liệu không nói như vậy.

## D6 (`005-ui-10`): trang đơn quá hạn không có chữ "overdue". **Chưa quyết**

Ảnh chụp lúc fail: đơn ở trạng thái Placed, Target Date 2020-01-15, không có chữ "overdue". API trả đơn là quá hạn (`005-api-20` đạt). Việc giao diện phải dùng chữ đó là giả định; ảnh chụp dạng cây không cho biết có đánh dấu bằng màu hay biểu tượng không.

## D7 (`005-ui-06`): vị trí mặc định trên form nhận hàng. **Bác** (lỗi ở test)

Ảnh chụp lúc fail: ô vị trí của dòng đã có giá trị "QA Warehouse/QA Shelf A", đúng destination của dòng. Assertion `toContainText` không đọc giá trị ô nhập. Test không được sửa vì đã fail do assert ở lần chạy đầu (quy tắc của run-test).

## D8 (`005-ui-01`, flaky): máy chủ trả 500. **Chưa quyết**

Một trong hai lượt của lần chạy đầu fail; cả ba lượt trên 1.7.5 đạt. Nhật ký ghi `database is locked`. Môi trường đo dùng SQLite, không có tiến trình nền; không phân định được lỗi ứng dụng hay do môi trường.

## D9 (`005-ui-07`, flaky): người chỉ xem thấy điều khiển nhận hàng. **Chưa quyết**

Fail ở 1 trong 2 lượt trên 1.7.0 và 2 trong 3 lượt trên 1.7.5. Ảnh chụp lúc fail là trang của người quản lý nên không biết người xem thấy gì. API từ chối người xem nhận hàng (`005-api-17` đạt).

## Ngoài số đo

- `005-ui-16` (locator_error): trang stock item trong ảnh chụp chỉ có các tab Stock Details, Allocations, Attachments, Notes; tài liệu nói lịch sử xem ở panel History. Không nằm trong bản ghi nghi lỗi, **không tính** vào số lỗi, chưa kiểm thêm.

## Tổng

| Nghi lỗi | Quyết định |
|---|---|
| D1 `005-api-03`, `005-api-06` | Xác nhận |
| D2 `005-api-04` | Chưa quyết |
| D3 `005-api-14`, `005-api-42` | Chưa quyết |
| D4 `005-api-15` | Xác nhận |
| D5 `005-api-25` | Xác nhận |
| D6 `005-ui-10` | Chưa quyết |
| D7 `005-ui-06` | Bác |
| D8 `005-ui-01` | Chưa quyết |
| D9 `005-ui-07` | Chưa quyết |

3 xác nhận, 1 bác, 5 chưa quyết trên 9 bản ghi. Đã ghi bằng lệnh `report` của engine. Không tra issue, changelog hay mã nguồn để biết các hành vi này đã được báo trước hay chưa. Cả ba lỗi xác nhận đều còn ở 1.7.5, nên cách so hai phiên bản (nhóm (a)) không tìm ra lỗi nào.
