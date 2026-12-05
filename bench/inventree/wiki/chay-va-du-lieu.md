# Chạy app, reset, đăng nhập, dữ liệu test

[Mục lục](index.md) · [Kịch bản](kich-ban.md) · [Chưa rõ](chua-ro.md)

## Khởi động và reset

Đối tượng đo: InvenTree 1.7.0. App chạy qua lớp bọc `wrapper.mjs` theo `qc/qc.config.json` (mục `target`, `reset`, `seed`, `auth`). Engine tự khởi động, reset và seed; test không tự làm các việc đó. Không có tiến trình nền (worker). Đã bật trả hàng, chuyển kho, hết hạn tồn, mã dự án. Trang này mô tả theo cấu hình, không phải quan sát app.

API dưới `/api`, xác thực bằng header `Authorization: Token <token>`. Giao diện vào từ `/web/login`.

## Người dùng (`auth.users`)

| Khóa | Tài khoản | Quyền (theo ghi chú của config) |
|---|---|---|
| `manager` | qa_manager | toàn quyền nghiệp vụ |
| `buyer` | qa_buyer | toàn quyền đơn mua; xem, thêm, sửa tồn kho; chỉ xem phần còn lại |
| `viewer` | qa_viewer | chỉ xem |

Mật khẩu và cách đăng nhập (API và giao diện) nằm trong config; không chép vào test.

## Dữ liệu dựng sẵn (`seed`)

| Dữ liệu | Mô tả | Tên đã lưu |
|---|---|---|
| Danh mục part `QA Electronics` | | `categoryId` |
| Vị trí `QA Warehouse` | | `warehouseId` |
| Vị trí `QA Shelf A` | con của QA Warehouse | `shelfId` |
| Part `QA Resistor 10k` | IPN `QA-RES-10K`, component, purchaseable | `componentId` |
| Part `QA Sensor Board` | IPN `QA-BRD-01`, assembly, salable | `assemblyId` |
| Dòng BOM | board dùng 4 resistor | `bomItemId` |
| Công ty `QA Supplier` | `is_supplier`, USD | `supplierId` |
| Công ty `QA Customer` | `is_customer`, không phải supplier, USD | `customerId` |
| Supplier part `QA-SUP-RES` | resistor của QA Supplier, không đặt pack size | `supplierPartId` |
| Stock item resistor | quantity 100 ở QA Warehouse | `componentStockId` |
| Stock item board | quantity 5 ở QA Shelf A | `assemblyStockId` |
| Đơn mua "QA purchase order" | của QA Supplier, chưa phát hành | `purchaseOrderId` |
| Dòng đơn mua | `QA-SUP-RES`, quantity 50, không đặt giá | `purchaseLineId` |
| Đơn bán "QA sales order" và dòng | 2 board cho QA Customer | `salesOrderId`, `salesLineId` |
| Lệnh sản xuất "QA build order" | 3 board | `buildId` |

Token của manager lúc seed lưu ở `managerToken`. Part trackable, supplier part có pack size, price break, công ty thứ hai không có sẵn: kịch bản tự tạo bằng API, đặt tên có tiền tố `KB`. Không ghi id cố định.
