# Báo cáo test PBI 005

## 1. Lần chạy
| Mục | Giá trị |
|---|---|
| runId | 20261205-144113 |
| Thời điểm lập báo cáo | 2026-12-05T15:18:27.001Z |
| Hash bộ test gốc | ca142217e03c5c23 |
| Hash bộ test đã chạy | ca142217e03c5c23 |
| Trạng thái plan khi đóng băng | approved |
| Số lần chạy lệnh run | 1 (1 hoàn tất) |
| Số lượt lặp của lần chạy cuối | 2 |
| Số vòng sửa đã dùng | 0 |
| App khởi động sạch mỗi lượt | có |
| Node | 22.12.0 |

Mọi lần đóng băng của PBI này:

| runId | Thời điểm | Số test | Hash | Số lần chạy |  |
|---|---|---|---|---|---|
| 20261205-144113 | 2026-12-05T14:41:13.365Z | 64 | ca142217e03c5c23 | 1 | báo cáo này |

Mọi lần chạy của lần đóng băng này:

| iter | Hash bộ test | Trạng thái | Số lượt | Pass ở lượt đầu |
|---|---|---|---|---|
| 0 | ca142217e03c5c23 | complete | 2 | 51 |

## 2. Số liệu
Mẫu số là 64 test khai báo trong bản gốc. Plan có 64 ca, 0 ca chưa được sinh.
"Trước sửa" là các lần chạy đầy đủ trên đúng bản gốc. Loại kết quả lấy từ lượt đầu; flaky và pass ổn định tính trên mọi lần chạy có cùng test.

| Chỉ số | Trước sửa | Sau sửa |
|---|---|---|
| Tỉ lệ chạy được (chặt) | 61/64 (95.3%) | 61/64 (95.3%) |
| Chạy được tính cả element_mismatch | 62/64 (96.9%) | 62/64 (96.9%) |
| Pass | 51/64 (79.7%) | 51/64 (79.7%) |
| Pass ổn định | 51/64 (79.7%) | 51/64 (79.7%) |
| Flaky | 2/64 (3.1%) | 2/64 (3.1%) |
| Giữ lại | 64/64 (100.0%) | 64/64 (100.0%) |

Số test bị đổi thân so với bản gốc (gồm hook, hàm dùng chung): 0/64.

Các số trên là số gộp. Tách theo lớp (mã ca <pbi>-(api|ui)-N):

| Chỉ số | API: trước sửa | API: sau sửa | Giao diện: trước sửa | Giao diện: sau sửa |
|---|---|---|---|---|
| Test khai báo | 47 | 47 | 17 | 17 |
| Tỉ lệ chạy được (chặt) | 46/47 (97.9%) | 46/47 (97.9%) | 15/17 (88.2%) | 15/17 (88.2%) |
| Chạy được tính cả element_mismatch | 46/47 (97.9%) | 46/47 (97.9%) | 16/17 (94.1%) | 16/17 (94.1%) |
| Pass | 39/47 (83.0%) | 39/47 (83.0%) | 12/17 (70.6%) | 12/17 (70.6%) |
| Pass ổn định | 39/47 (83.0%) | 39/47 (83.0%) | 12/17 (70.6%) | 12/17 (70.6%) |
| Flaky | 0/47 (0.0%) | 0/47 (0.0%) | 2/17 (11.8%) | 2/17 (11.8%) |
| Giữ lại | 47/47 (100.0%) | 47/47 (100.0%) | 17/17 (100.0%) | 17/17 (100.0%) |
| Số test đổi thân |  | 0 |  | 0 |

| Loại kết quả (sau sửa) | Số test | API | Giao diện |
|---|---|---|---|
| passed | 51 | 39 | 12 |
| assertion_failure | 10 | 7 | 3 |
| harness_error | 1 | 1 | 0 |
| element_mismatch | 1 | 0 | 1 |
| locator_error | 1 | 0 | 1 |

## 3. Theo tiêu chí nghiệm thu
| AC | Trạng thái | Số test | Pass | Fail (assertion, element_mismatch) | Không chạy được | Ghi chú |
|---|---|---|---|---|---|---|
| AC1 | lỗi đã xác nhận | 6 | 3 | 3 | 0 |  |
| AC2 | lỗi đã xác nhận | 5 | 3 | 1 | 1 |  |
| AC3 | xanh | 4 | 4 | 0 | 0 |  |
| AC4 | lỗi đã xác nhận | 12 | 7 | 5 | 0 |  |
| AC5 | nghi lỗi | 11 | 10 | 1 | 0 |  |
| AC6 | lỗi đã xác nhận | 11 | 9 | 1 | 1 |  |
| AC7 | xanh | 7 | 7 | 0 | 0 |  |
| AC8 | xanh | 4 | 4 | 0 | 0 |  |
| AC9 | xanh | 6 | 6 | 0 | 0 |  |
| AC10 | xanh | 3 | 3 | 0 | 0 |  |

## 4. Nghi lỗi
Đã xác nhận: 3. Chờ xem: 3. Đã bác: 1. Test fail chưa phân tích: 0.

| Lớp | Đã xác nhận | Chờ xem | Đã bác | Fail chưa phân tích |
|---|---|---|---|---|
| API | 3 | 2 | 0 | 0 |
| Giao diện | 0 | 1 | 1 | 0 |

| Mã | Trạng thái | TC-ID | Loại | AC | Mong đợi | Thực tế | Nguồn | Lý do bác |
|---|---|---|---|---|---|---|---|---|
| D1 | confirmed | 005-api-03, 005-api-06 | assertion_failure | AC2 | PATCH một phần hợp lệ trả 200; với chiết khấu 100 thì thành tiền dòng bằng 0 | Cả hai trả 400 ở cả 2 lượt. Thông báo lỗi của hai ca này không kèm thân phản hồi. 005-api-09 (harness_error, không nằm trong bản ghi) PATCH dòng không gửi part và nhận 400 {"part":["Supplier part must be specified"]}; việc hai ca này cùng nguyên nhân là suy đoán. Hệ quả: bước PATCH discount 101 bị từ chối trong 005-api-06 có thể đạt vì lý do này, không phải vì giới hạn chiết khấu. Các assertion sau chỗ fail chưa chạy. | order_po_line_partial_update (ghi chú spec trong test; schema chưa được đối chiếu lại); INV-R06: «support an optional *Discount* field, expressed as a percentage between 0% and 100%.»; liên quan AC1 (005-api-03) |  |
| D2 | candidate | 005-api-04 | assertion_failure | AC1 | Yêu cầu thêm dòng vào đơn mới bị từ chối (4xx) và P2 không có dòng nào | POST trả 201 ở cả 2 lượt. Đơn cũ P1 giữ nguyên dòng (assertion đạt). Ca có giả định: INV-R11 nói về việc chọn, giả định API cũng từ chối. Ca giao diện 005-ui-02 (danh sách chọn không có KB-OFF) đạt. | AC1: «dòng hàng chỉ nhận supplier part của nhà cung cấp đó và còn hoạt động»; INV-R11: «By disabling the part in the InvenTree system, it will no longer be available for selection in new purchase orders.» |  |
| D3 | candidate | 005-api-14, 005-api-42 | assertion_failure | AC4 | purchase_price_currency của stock item là GBP | purchase_price_currency là USD ở cả hai ca, cả 2 lượt. Test không đọc tiền tệ của dòng sau khi tạo, nên chưa biết dòng bị gán USD lúc tạo hay mất tiền tệ lúc nhận. Cả hai ca có giả định: API không tự gán tiền tệ khác cho dòng khi không gửi. | INV-R09: «The currency code can be specified for an individual purchase order. If not specified, the default currency specified against the supplier will be used.» «1. Line item currency» «2. Purchase order currency» «3. Supplier currency» «4. Default (base) currency» |  |
| D4 | confirmed | 005-api-15 | assertion_failure | AC4 | Item số lượng 2 ở QA Warehouse, item số lượng 3 ở QA Shelf A | Nhận trả 201 nhưng item số lượng 3 ở location 1 (QA Warehouse) thay vì 2 (QA Shelf A), cả 2 lượt. Phần nhận có chỉ định vị trí phía sau chưa chạy. | INV-R15: «When receiving items, the location will default to the destination location.» «A destination specified at the line item level will override the destination specified at the order level.» |  |
| D5 | confirmed | 005-api-25 | assertion_failure | AC6 | Cả hai item có stocktake_date sau khi đếm, kể cả item đếm ra đúng số đang có | Số lượng và vị trí đúng, A có stocktake_date, B (đếm ra đúng số cũ) có stocktake_date là null, cả 2 lượt. Phần đếm có Location phía sau chưa chạy. | INV-R23: «Count stock items (stocktake) to record the number of items in stock at a given point of time.» «**Last Stocktake** - Date that this stock item was last counted» |  |
| D6 | candidate | 005-ui-10 | element_mismatch | AC5 | Trang đơn A đánh dấu overdue | element_mismatch ở cả 2 lượt: trang đơn A (trạng thái Placed, Target Date 2020-01-15) không có chữ overdue. Ca API 005-api-20 (trường overdue và bộ lọc) đạt. Ca có giả định: giao diện đánh dấu bằng chữ Overdue; bản chụp dạng cây accessibility không cho biết có đánh dấu bằng màu hay không. Các assertion cho đơn B chưa chạy. | INV-R20: «If the *Target Date* of the purchase order is reached but the order has not been completed, the order will be marked as *overdue*.» |  |
| D7 | rejected | 005-ui-06 | assertion_failure | AC4 | Form nhận hàng mặc định vị trí theo destination của dòng (QA Shelf A) | toContainText('QA Shelf A') trên hộp thoại fail ở cả 2 lượt. Nhiều khả năng lỗi ở test: bản chụp lúc fail cho thấy ô vị trí của dòng có giá trị "QA Warehouse/QA Shelf A" (ô chung của form là "QA Warehouse"), còn toContainText không đọc giá trị ô nhập. Không sửa vì là assertion_failure ổn định ở lần chạy đầu. Các bước nhận số lượng 4 và kiểm vị trí stock chưa chạy. | INV-R15: «A destination specified at the line item level will override the destination specified at the order level.» | lỗi ở test, ô vị trí của dòng đã điền đúng destination của dòng (quyết định của Claude theo uỷ quyền) |

Nghi lỗi chỉ đến từ test flaky, **không cộng vào số trên** (xác nhận: 0, chờ xem: 2, bác: 0):

| Mã | Trạng thái | TC-ID | Loại | AC | Mong đợi | Thực tế | Nguồn | Lý do bác |
|---|---|---|---|---|---|---|---|---|
| D8 | candidate | 005-ui-01 | assertion_failure | AC1 | Có đúng một đơn mới với nhà cung cấp QA Supplier | Flaky: một lượt fail, một lượt đạt. Lượt fail: giao diện báo "Server returned status 500", app-1.log ghi OperationalError 'database is locked' và Internal Server Error ở /api/order/po/, không có đơn được tạo. Có thể do môi trường (SQLite), chưa kết luận. Hai assertion về danh sách chọn nhà cung cấp đã đạt trước đó. | AC1; INV-R01: «A purchase order is linked to a specific supplier, select one in the list of existing suppliers.» |  |
| D9 | candidate | 005-ui-07 | assertion_failure | AC4 | Viewer không có nút hay mục menu nhận hàng nào bấm được | Flaky: một lượt fail, một lượt đạt. Lượt fail: đếm được 1 điều khiển nhận hàng bấm được trong suốt 5 giây. Bản chụp lúc fail là trang của manager, nên không biết viewer thấy điều khiển nào. Ca API 005-api-17 (viewer bị từ chối nhận) đạt. Ca có giả định: tài liệu không nói giao diện ẩn hay vô hiệu thao tác. Chưa rõ nguyên nhân. | AC4: «chỉ người có quyền thêm trên đơn mua nhận được»; INV-R14: «Marking line items as received requires the "Purchase order" ADD permission.» |  |

## 5. Test không chạy được và lịch sử sửa
| TC-ID | Loại | Flaky | Thông báo |
|---|---|---|---|
| 005-api-09 | harness_error |  | Error: Gọi API thất bại: 400 http://127.0.0.1:3490/api/order/po-line/3/ {"part":["Supplier part must be specified"]} |
| 005-ui-01 | assertion_failure | có | Error: expect(received).toEqual(expected) // deep equality  - Expected  - 3 + Received  + 1  - Array [ -   1, - ] + Array []  Call Log: - Timeout 5000ms exceede |
| 005-ui-07 | assertion_failure | có | Error: expect(locator).toHaveCount(expected) failed  Locator:  getByRole('menuitem', { name: /receive(?!d)/i, disabled: false }).or(getByRole('button', { name: |
| 005-ui-10 | element_mismatch |  | Error: expect(locator).toBeVisible() failed  Locator: getByText(/overdue/i).first() Expected: visible Timeout: 5000ms Error: element(s) not found  Call log:   - |
| 005-ui-16 | locator_error |  | TimeoutError: locator.click: Timeout 10000ms exceeded. Call log:   - waiting for getByRole('tab', { name: 'History' }) |

Test chuyển từ không pass sang pass (người đọc phải kiểm trước khi tính):

_Không có._

Test pass nhưng có dòng expect không hề chạy (ví dụ vòng lặp trên danh sách rỗng, hàm không được gọi):

_Không có._

Kỳ vọng đã đổi so với bản gốc (cần người đọc kiểm):

_Không có._

Ghi chép sửa (do Claude viết trong repairs.md):

> # Sửa lỗi script, run 20261205-144113
> 
> Số vòng sửa: 0. Không file test nào bị đổi.
> 
> ## Mục được phép sửa theo loại nhưng không sửa
> 
> | Ca | Loại | Lỗi gốc | Lý do không sửa |
> |---|---|---|---|
> | 005-api-09 | harness_error | `must(PATCH /api/order/po-line/{id}/ {quantity, auto_pricing})` trả 400 `{"part":["Supplier part must be specified"]}` | App từ chối thao tác. Thêm `part` vào PATCH sẽ cho test đi qua chỗ app chặn. Các assertion sau đó (tính lại giá, không đặt giá tay qua PATCH) chưa được kiểm. Xem D1 |
> | 005-ui-16 | locator_error | Không tìm thấy `getByRole('tab', { name: 'History' })` | Trang stock item chỉ có Stock Details, Allocations, Attachments, Notes (bản chụp lúc fail và `snapshots/ui.md`). INV-R26 nói có panel History. INV-R26 trên giao diện chưa được kiểm |
> 
> ## Flaky, không đổi cách chờ
> 
> | Ca | Lý do |
> |---|---|
> | 005-ui-01 | Lượt fail do server trả 500 (`database is locked`); đổi cách chờ không giải quyết, không thêm retry. Xem D8 |
> | 005-ui-07 | Không đủ bằng chứng là do cách chờ. Xem D9 |
> 
> ## Không được sửa (assertion_failure ổn định) nhưng nghi lỗi ở test
> 
> - 005-ui-06: `toContainText` không đọc giá trị ô nhập. Xem D7.
> 
> ## Lệnh bị từ chối quyền
> 
> Một lần: `node -e "const s=require('E:/qc-ws/inventree-005/wiki/raw/api-openapi.json.txt'.replace(/\.txt$/,'.txt'))" ` (`This command requires approval`). Lệnh ngoài các bước của skill, nhằm tra schema PATCH dòng đơn mua. Đã dừng, sau đó tiếp tục theo yêu cầu của người dùng; không chạy lại và không tra schema bằng cách khác.
> 

## 6. Nhận xét của Claude, không phải số liệu
<!-- QC:NHAN-XET -->

## 7. Giới hạn
- Test pass không chứng minh tính năng đúng.
- Nghi lỗi chỉ được tính là lỗi sau khi người dùng xác nhận.
- Guard chỉ kiểm tĩnh; chất lượng của assertion cần người đọc.
- Dữ liệu thô nằm trong thư mục ghi được: engine phát hiện sửa tay vô ý, không chống được người cố tình tạo lại cả dữ liệu lẫn hash.
