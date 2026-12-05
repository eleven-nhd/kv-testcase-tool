# Sửa lỗi script, run 20261205-144113

Số vòng sửa: 0. Không file test nào bị đổi.

## Mục được phép sửa theo loại nhưng không sửa

| Ca | Loại | Lỗi gốc | Lý do không sửa |
|---|---|---|---|
| 005-api-09 | harness_error | `must(PATCH /api/order/po-line/{id}/ {quantity, auto_pricing})` trả 400 `{"part":["Supplier part must be specified"]}` | App từ chối thao tác. Thêm `part` vào PATCH sẽ cho test đi qua chỗ app chặn. Các assertion sau đó (tính lại giá, không đặt giá tay qua PATCH) chưa được kiểm. Xem D1 |
| 005-ui-16 | locator_error | Không tìm thấy `getByRole('tab', { name: 'History' })` | Trang stock item chỉ có Stock Details, Allocations, Attachments, Notes (bản chụp lúc fail và `snapshots/ui.md`). INV-R26 nói có panel History. INV-R26 trên giao diện chưa được kiểm |

## Flaky, không đổi cách chờ

| Ca | Lý do |
|---|---|
| 005-ui-01 | Lượt fail do server trả 500 (`database is locked`); đổi cách chờ không giải quyết, không thêm retry. Xem D8 |
| 005-ui-07 | Không đủ bằng chứng là do cách chờ. Xem D9 |

## Không được sửa (assertion_failure ổn định) nhưng nghi lỗi ở test

- 005-ui-06: `toContainText` không đọc giá trị ô nhập. Xem D7.

## Lệnh bị từ chối quyền

Một lần: `node -e "const s=require('E:/qc-ws/inventree-005/wiki/raw/api-openapi.json.txt'.replace(/\.txt$/,'.txt'))" ` (`This command requires approval`). Lệnh ngoài các bước của skill, nhằm tra schema PATCH dòng đơn mua. Đã dừng, sau đó tiếp tục theo yêu cầu của người dùng; không chạy lại và không tra schema bằng cách khác.
