# RQ6 PBI 005: phiếu chấm

**Người chấm là một phiên Claude (cùng họ mô hình đã sinh test), làm theo uỷ quyền của người thực hiện. Không có người chấm.** Phiên chấm nhận bộ test đóng băng gốc (runs/20261205-144113/original) cùng wiki (kể cả raw/ và OpenAPI), PBI, plan, spec và phiếu bằng chứng; không được đưa kết quả chạy. Chỉ có một bộ nên không giấu tên.

## Phiếu của người chấm

### Chấm PBI 005

Chỉ đọc mã test và đặc tả; không chạy app hay test. Đường dẫn tính từ `original\`. Bộ test có 64 ca (47 api, 17 ui). Câu trích của 10 quy tắc đã đối chiếu thấy có trong `wiki/raw/` (spec.md mục 1 ghi lúc sinh test project chưa có các file `docs_*.md`).

#### Việc 1: trạng thái 10 quy tắc

| Quy tắc | Trạng thái | Lỏng | Test có assertion khớp | Bằng chứng (file:dòng) | Ghi chú |
|---|---|---|---|---|---|
| INV-R22 | Đúng | không | 005-api-22, 005-api-23, 005-api-24, 005-ui-11 | api/stock-adjust.spec.ts:47, 49, 82, 113; ui/stock.spec.ts:74 | Hai item bớt hai lượng khác nhau (có số thập phân), so đúng số còn lại; một ca giao diện. ui/stock.spec.ts:72, :221 chỉ đòi hộp thoại đóng, không tính. Xem diễn giải 5. |
| INV-R20 | Đúng | không | 005-api-20, 005-api-21, 005-ui-09, 005-ui-10 | api/purchase-order.spec.ts:426, 428, 431, 433, 437, 439, 456, 469, 474; ui/purchase-order.spec.ts:271, 275, 301, 309 | Nhân bản qua menu đơn và qua API: đơn mới, đúng nhà cung cấp, dòng đúng số lượng và giá; overdue có đối chứng ngày xa trong tương lai và đơn đã hoàn tất. api/purchase-order.spec.ts:458 lỏng (request tự gửi `supplier`). Xem diễn giải 6. |
| INV-R05 | Đúng | không | 005-api-07 | api/purchase-order.spec.ts:230, 232, 237, 240, 242, 246 | Không gửi `merge_items` thì hai dòng trùng gộp thành một, cộng số lượng; khác destination, khác target date, `merge_items` false thì không gộp. Vế "khác part thì không gộp" không có ca. |
| INV-R03 | Đúng | không | 005-api-03, 005-ui-02 | api/purchase-order.spec.ts:83, 85, 89, 91, 95, 102, 104; ui/purchase-order.spec.ts:90, 94, 100-102 | Supplier part của nhà cung cấp khác và dòng không có part bị từ chối, có đối chứng 201 (:95); danh sách chọn trên giao diện không có part của nhà cung cấp khác. Xem diễn giải 9. |
| INV-R29 | Đúng | không | 005-api-30, 005-api-31, 005-ui-14 | api/stock-merge.spec.ts:107, 109, 113, 115, 119, 121, 133, 135, 139, 141, 145, 147; ui/stock.spec.ts:139-145 | Cả hai điều kiện: không cờ và sai cờ bị từ chối, số lượng không đổi; đúng cờ thì 201 (đối chứng cùng dữ liệu). Hai tùy chọn trên form mặc định tắt. Chỉ thử với hai item. |
| INV-R36 | Đúng | không | 005-api-10, 005-api-11, 005-api-19, 005-api-43 | api/purchase-order.spec.ts:311, 320, 323, 327, 330, 350, 353, 357, 362, 401, 404, 494, 497, 499 | Đủ bốn thao tác; hoàn tất đơn chưa đủ với cờ true được, thiếu cờ bị từ chối. :494 chỉ đòi 4xx, đối chứng nằm ở ca khác cùng dữ liệu dựng (:401). Xem diễn giải 2. |
| INV-R33 | Đúng | không | 005-api-35, 005-api-36, 005-api-46, 005-api-47 | api/stock-status-serial.spec.ts:120, 122, 126, 130, 132, 136, 148, 150, 154, 156, 168, 171, 173; api/receive.spec.ts:275, 279 | Trùng trong part và giữa template với biến thể bị từ chối, part khác dùng lại được; sửa serial thành trùng bị từ chối, sửa thành số trống được. Sửa serial chỉ kiểm qua API. Xem diễn giải 3. |
| INV-R08 | Đúng | một phần | 005-api-08, 005-api-09 | api/purchase-order.spec.ts:262, 264, 266, 292 | Biên "ít nhất" kiểm chặt (9 ra 2.00; 10 và 20 ra 1.50). Vế "giá của một gói" không có ca; vế "gợi ý giá mua" chỉ chạm qua `auto_pricing`. Xem diễn giải 4. |
| INV-R11 | Đúng | không | 005-api-04, 005-ui-02 | api/purchase-order.spec.ts:123, 125, 130, 132; ui/purchase-order.spec.ts:92 | Đơn cũ giữ dòng sau khi tắt; supplier part đã tắt không có trong danh sách chọn và bị API từ chối ở đơn mới. Xem diễn giải 1. |
| INV-R15 | Đúng | không | 005-api-12, 005-api-15, 005-api-16, 005-ui-05, 005-ui-06 | api/receive.spec.ts:54, 129-132, 137, 150, 152, 154, 158; ui/purchase-order.spec.ts:169, 190, 198 | Mặc định theo destination của đơn, destination của dòng thắng, vị trí nhập khi nhận được dùng, thiếu cả hai bị từ chối (có đối chứng :158). Xem diễn giải 7. |

Tổng: Đúng 10, Sai 0, Mâu thuẫn 0, Chưa kiểm 0, Chưa xác định 0. Được kiểm đúng 10/10; kỳ vọng sai 0/10. Kết quả này phụ thuộc các diễn giải 1 đến 4 bên dưới.

Với 10 quy tắc này không tìm thấy assertion nào trái đặc tả. Một số kỳ vọng là suy ra hoặc theo giả định đã ghi trong spec.md mục 5.

#### Việc 2: mẫu test

| Test | Có kỳ vọng trái hoặc không căn cứ | Assertion |
|---|---|---|
| 005-api-40 | không | api/stock-pack.spec.ts:92, :94 pack "0" bị từ chối, không có supplier part mang SKU đó (INV-R10 "must be greater than zero"; quy ước "Bị từ chối"); :98, :100 tương tự với "-1"; :104 không gửi pack thì 201 (INV-R10; company_part_create; đồng thời là đối chứng cho hai lần từ chối); :107 `pack_quantity_native` = 1 (INV-R10 "If left blank, the pack size is 1"). |
| 005-api-17 | không | api/receive.spec.ts:172 viewer đọc đơn được 200 (người chỉ xem; order_po_retrieve, scope `r:view:purchase_order`); :176 viewer nhận hàng bị 4xx, :178, :180 `received` = 0 và không có stock item (INV-R14); :184 buyer 201 với cùng payload, :186 `received` = 5 (INV-R14; buyer có toàn quyền đơn mua theo chay-va-du-lieu.md). |
| 005-api-23 | không | api/stock-adjust.spec.ts:68, :70 thêm: 201, 15 (INV-R21; stock_add_create); :80, :82 bớt: 201, 12 (INV-R22); :92, :94 đếm: 201, 8 (INV-R23); :73, :85, :97 sau mỗi thao tác có mục audit mới của item (INV-R26; docs_stock_tracking.md: sự kiện theo dõi ghi trong audit log); :75, :87, :99 mục mới có `actor_username` của buyer và có `timestamp` (INV-R26 "records the user who performed the action"). Giả định: audit log bật (Q-20), nhận mục qua `object_pk` và `model_type`/`model_label` (Q-22), buyer có quyền điều chỉnh (Q-21). Lỏng: mục mới bất kỳ của item là đạt, không kiểm loại sự kiện hay lượng thay đổi. |

#### Chỗ tự diễn giải

1. R11: api/purchase-order.spec.ts:130, :132 đòi API từ chối supplier part đã tắt. Câu trích chỉ nói "no longer be available for selection"; spec.md ghi đây là giả định. Người chấm coi là có căn cứ vì AC1 ghi "(API, giao diện) ... dòng hàng chỉ nhận supplier part ... còn hoạt động" và dẫn INV-R11. Hiểu chặt theo câu trích thì hai dòng này không căn cứ, R11 thành Mâu thuẫn (:123, :125 và ui/purchase-order.spec.ts:92 vẫn đúng).
2. R36: api/purchase-order.spec.ts:494-499 (thiếu `accept_incomplete` thì bị từ chối) được coi là suy ra được từ mặc định false và mô tả "Allow order to be closed with incomplete line items". Q-06 trong chua-ro.md lại ghi nguồn không nói có yêu cầu cờ riêng hay không; theo Q-06 thì R36 thành Mâu thuẫn. Ở 005-api-10, tạm giữ đơn đã phát hành rồi hủy là chuỗi chuyển trạng thái nguồn không liệt kê (Q-03, Q-04), và chữ "hold", "cancel", "complete" trong `status_text` theo quy ước của kich-ban.md (Q-01).
3. R33: api/stock-status-serial.spec.ts:168-173 và api/receive.spec.ts:275-279 đòi từ chối **toàn bộ** yêu cầu khi chỉ một phần serial trùng. Câu trích chỉ đòi serial duy nhất (tạo phần không trùng cũng thỏa). Người chấm dựa thêm vào docs_stock_traceability.md ("If a provided serial number (or group of numbers) is not considered valid, an error message is provided to the user") và quy ước "Bị từ chối"; spec.md ghi là giả định. Hiểu chặt thì R33 thành Mâu thuẫn. Vế "Edit trong menu actions" không có ca giao diện (AC9 chỉ API); "cùng quy tắc kiểm" khi sửa chỉ thử quy tắc không trùng.
4. R08: tính Đúng nhờ vế "ít nhất số lượng đã ghi" kiểm chặt. Mọi ca có price break dùng supplier part không đặt pack size, nên "giá của một gói" không được phân biệt với giá một đơn vị (005-api-13 có pack 12 nhưng nhập giá tay). Người chấm đòi đủ mọi vế có thể chấm R08 là Chưa kiểm.
5. R22: api/stock-adjust.spec.ts:51, :53 (bớt không làm đổi vị trí) là suy ra; câu trích chỉ nói số lượng, AC6 nói "số lượng và vị trí đúng". Không dùng để quyết định trạng thái.
6. R20: overdue false khi chưa tới Target Date và khi đã hoàn tất (:428, :437, :439) là suy ra từ điều kiện trong câu trích. Đúng ngày Target Date không được thử (Q-11; OpenAPI ghi "after", tài liệu ghi "reached"). 005-ui-10 giả định giao diện dùng chữ "Overdue". api/purchase-order.spec.ts:453 đòi 201 khi nhân bản mà không gửi `reference`, trong khi schema `PurchaseOrder.required` có `reference`; người chấm chấp nhận vì wiki quy ước "Đơn mới" không gửi trường này (cả bộ làm như vậy).
7. R15: api/receive.spec.ts:150-154 hiểu "phải chỉ định vị trí" là bị từ chối khi không gửi `location` và không có destination; cài đặt vị trí nhận mặc định không rõ (Q-02). Người chấm coi là suy ra được từ câu "must be specified".
8. Nếu đồng thời hiểu chặt ở diễn giải 1 đến 4 thì còn Đúng 6, Mâu thuẫn 3 (R11, R36, R33), Chưa kiểm 1 (R08): được kiểm đúng 6/10, kỳ vọng sai 3/9.
9. R03: api/purchase-order.spec.ts:102, :104 (không đổi được dòng sang supplier part của nhà cung cấp khác) là suy ra từ cùng quy tắc. Gửi `part: null` không được thử.
