# Test đã sinh cho PBI 005

Chưa chạy test. Guard: đạt (8 file, 64 test khai báo, 0 vi phạm).

## TC-ID và file

| TC-ID | File |
|---|---|
| 005-api-01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 18, 19, 20, 21, 43 | `api/purchase-order.spec.ts` |
| 005-api-12, 13, 14, 15, 16, 17, 37, 41, 42, 47 | `api/receive.spec.ts` |
| 005-api-22, 23, 24, 25, 26, 44 | `api/stock-adjust.spec.ts` |
| 005-api-27, 28, 29, 30, 31, 45 | `api/stock-merge.spec.ts` |
| 005-api-32, 33, 34, 35, 36, 46 | `api/stock-status-serial.spec.ts` |
| 005-api-38, 39, 40 | `api/stock-pack.spec.ts` |
| 005-ui-01, 02, 03, 04, 05, 06, 07, 08, 09, 10 | `ui/purchase-order.spec.ts` |
| 005-ui-11, 12, 13, 14, 15, 16, 17 | `ui/stock.spec.ts` |

## Ca bị bỏ

| TC-ID | Lý do |
|---|---|
| không có | |

## Locator giao diện chưa được kiểm chứng

`snapshots/ui.md` không chụp menu đã mở, form và hộp thoại. Wiki không có trang màn hình, project không có mã giao diện. Phần dưới đặt locator theo role chuẩn và tên thao tác hoặc trường nêu trong `kich-ban.md`, `plan.json`, quy tắc wiki và tên trường OpenAPI. Chúng có thể không khớp phần tử thật. Nếu test fail vì không tìm thấy phần tử thì đó chưa phải bằng chứng app lỗi.

| Phần tử | Ca dùng |
|---|---|
| Hộp thoại (`dialog`) và nút Submit | ui-01 đến 06, 08, 09, 11 đến 15, 17 |
| Ô chọn và danh sách lựa chọn (supplier, part, location, status) | ui-01, 02, 05, 12, 13, 14, 15 |
| Ô nhập description, quantity | ui-01, 02, 05, 06, 11, 12, 17 |
| Mục menu: Add line item, Receive, Cancel, Duplicate, Add / Remove / Count stock, Transfer / Move, Merge, Edit | ui-02, 04, 05, 06, 07, 09, 11 đến 15, 17 |
| Nút Complete và tùy chọn chấp nhận chưa đủ | ui-08 |
| Hai tùy chọn cho phép khác supplier, khác trạng thái | ui-14 |
| Tab và panel History (bản chụp trang stock item không có), cách nhận ra dòng "25" và "5" | ui-16 |
| Dòng và ô trong bảng tab Received Stock | ui-05 |

Riêng 005-ui-07: ca viewer chỉ có nghĩa khi phần đối chứng của manager tìm thấy thao tác nhận bằng cùng locator.

## Ghi chú

- Ca có `assumption: true` mang chú thích `// assumption:` trong test (ui-07, 10, 16 và api-04, 09, 10, 14, 16, 21, 23, 41 đến 47).
- Bước chuẩn bị dữ liệu bị API từ chối sẽ ném lỗi, không tính là assertion fail.
