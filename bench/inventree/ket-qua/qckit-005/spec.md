# Spec test PBI 005: Đơn mua và điều chỉnh tồn kho

## 1. Phạm vi và ngoài phạm vi

**Trong phạm vi** (REST API `/api` và giao diện web, InvenTree 1.7.0): lập đơn mua, dòng hàng, giá, phát hành, tạm giữ, hủy, nhận hàng, hoàn tất, overdue, nhân bản; thêm, bớt, đếm, chuyển, gộp tồn, trạng thái tồn, serial, `use_pack_size`.

**Ngoài phạm vi** (theo PBI): đơn bán, đơn trả, lệnh sản xuất, transfer order; tháo rời, lắp và tháo item cài trong item khác, hết hạn tồn, kiểm thử tồn; nhập dòng từ file, lịch và ICS, trạng thái tùy biến; quản lý part, BOM, nhà sản xuất, quy đổi tỷ giá.

**Giới hạn nguồn:** wiki không có mục [Quan sát]. Các file bản chép tài liệu mà wiki trỏ tới (`wiki/raw/docs_*.md`, `wiki/raw/index.md`) không có trong project, nên câu trích trong trang quy tắc chưa được đối chiếu với bản gốc. Trong `wiki/raw/` chỉ có `api-openapi.json.txt`. Mã nguồn app không được đọc.

## 2. Quy tắc nghiệp vụ

Tất cả là mục [Tài liệu] trong `wiki/nghiep-vu-don-mua.md` và `wiki/nghiep-vu-ton-kho.md`.

| Mã | Quy tắc (tóm tắt) |
|---|---|
| INV-R01 | Đơn mua gắn một nhà cung cấp; chỉ công ty có Supplier được chọn |
| INV-R02 | Reference định danh duy nhất |
| INV-R03 | Dòng hàng phải tham chiếu supplier part của nhà cung cấp trên đơn |
| INV-R04 | Tổng đơn = tổng Line Total của dòng hàng và dòng phụ |
| INV-R05 | `merge_items` mặc định true: gộp cùng part, destination, target date |
| INV-R06 | Chiết khấu 0 đến 100, mặc định 0; Line Total = SL * giá * (1 - CK/100) |
| INV-R07 | Auto Pricing tính giá từ bảng giá theo số lượng; không sửa tay; mặc định tắt |
| INV-R08 | Price break áp dụng khi mua ít nhất số lượng đó; giá là giá một gói |
| INV-R09 | Tiền tệ ưu tiên: dòng, đơn, nhà cung cấp, hệ thống |
| INV-R10 | Pack quantity trống là 1, phải > 0; SL dòng là số gói, giá là giá một gói |
| INV-R11 | Supplier part tắt không còn chọn được cho đơn mới; đơn cũ giữ nguyên |
| INV-R12 | Phát hành đơn bằng Issue rồi xác nhận |
| INV-R13 | Hàng nhận thành stock item; nhận từng dòng hoặc cả đơn; xem ở tab hàng đã nhận |
| INV-R14 | Nhận hàng cần quyền Purchase order ADD |
| INV-R15 | Nhận phải có vị trí; mặc định destination; destination dòng thắng destination đơn |
| INV-R16 | SL vào kho = số gói * pack; giá = giá gói / pack; giữ tiền tệ của dòng |
| INV-R17 | Nhận part trackable: có serial thì mỗi đơn vị một item; bỏ trống thì một item |
| INV-R18 | Mọi dòng nhận đủ hoặc vượt thì tự complete; hoàn tất tay được khi chưa đủ |
| INV-R19 | Đơn không được xử lý thì hủy được |
| INV-R20 | Nhân bản giữ nhà cung cấp và dòng hàng; tới Target Date chưa hoàn tất thì overdue |
| INV-R21, R22 | Add, Remove tăng hoặc giảm đúng lượng nhập cho mỗi item chọn |
| INV-R23, R24 | Count ghi số đếm, ô điền sẵn số hiện tại, Last Stocktake; Location tùy chọn, trống thì giữ vị trí |
| INV-R25 | Move chuyển nhiều item, mỗi item có sự kiện theo dõi |
| INV-R26 | Mỗi điều chỉnh ghi sự kiện có người thực hiện, thời điểm; xem ở panel History |
| INV-R27 | Delete on Deplete: về 0 thì item bị xóa |
| INV-R28 | Gộp: không tự gộp, cùng part; cộng SL, tạo item mới ở vị trí chọn |
| INV-R29 | Supplier part và trạng thái phải khớp trừ khi cho phép; hai tùy chọn mặc định tắt |
| INV-R30 | Không gộp item đã gán đơn bán hoặc khách, đang cài, đang chứa, đang sản xuất, có serial |
| INV-R31 | Item mới mặc định OK; đổi bằng Edit Stock Item |
| INV-R32 | Available gồm 10, 50, 55, 85; loại 60, 65, 70, 75 |
| INV-R33 | Serial duy nhất trong part (gồm biến thể); sửa được, cùng quy tắc |
| INV-R34 | Mẫu serial: `,`, `a-b`, `a+n`, `~`, kết hợp được |
| INV-R35 | Tạo tồn qua API với pack khác 1 bắt buộc `use_pack_size`; true quy đổi, false giữ nguyên |
| INV-R36 | API issue, hold, cancel, complete; `accept_incomplete` mặc định false |

## 3. Bảng truy vết

| AC | Ca API | Ca UI | Phần chưa có ca |
|---|---|---|---|
| AC1 | 005-api-01, 02, 03, 04 | 005-ui-01, 02 | Reference trùng trên giao diện |
| AC2 | 005-api-05, 06, 07, 08, 09 | không (AC chỉ API) | |
| AC3 | 005-api-10, 11 | 005-ui-03, 04 | Tạm giữ trên giao diện (Q-03) |
| AC4 | 005-api-12, 13, 14, 15, 16, 17, 37, 41, 42 | 005-ui-05, 06, 07 | Nhận cả đơn bằng nút trên khung đơn |
| AC5 | 005-api-12, 18, 19, 20, 21, 41, 43 | 005-ui-05, 08, 09, 10 | |
| AC6 | 005-api-22, 23, 24, 25, 26, 44 | 005-ui-11, 12, 13, 16, 17 | |
| AC7 | 005-api-27, 28, 29, 30, 31, 45 | 005-ui-14 | Các trường hợp bị từ chối trên giao diện; item đang cài, đang chứa, gán đơn bán, đang sản xuất |
| AC8 | 005-api-12, 32, 33 | 005-ui-15 | |
| AC9 | 005-api-34, 35, 36, 37, 46, 47 | không (AC chỉ API) | Mẫu `~+n` (Q-17) |
| AC10 | 005-api-38, 39, 40 | không (AC chỉ API) | |

## 4. Nghi lệch giữa đặc tả, wiki và app (chưa kết luận là lỗi)

1. `PurchaseOrder.target_date` trong OpenAPI ghi "overdue **after** this date", INV-R20 ghi "is **reached**". Khác nhau ở đúng ngày target (Q-11); không test ngày đó.
2. OpenAPI để `PurchaseOrder.supplier` là `nullable` dù nằm trong `required`; INV-R01 gắn đơn với một nhà cung cấp. Chưa có ca đơn không nhà cung cấp.
3. OpenAPI để `PurchaseOrderLineItem.part` là `nullable` dù nằm trong `required`; INV-R03 bắt buộc supplier part. 005-api-03 chỉ bỏ hẳn trường, không gửi `null`.
4. `discount` trong OpenAPI không có `minimum`, `maximum`; INV-R06 giới hạn 0 đến 100. 005-api-06 theo INV-R06.
5. Bản chụp giao diện đặt tên khác tài liệu: tab "Line Items", "Received Stock" (tài liệu: Order Items, Received Items); nút "Issue Order" (Issue). Chỉ ảnh hưởng locator.
6. Bản chụp trang stock item **không có tab History** (chỉ Stock Details, Allocations, Attachments, Notes), trong khi INV-R26 nói có panel History. 005-ui-16 giữ kỳ vọng theo tài liệu và được tách riêng; nếu không đạt thì cần người xem xét là lỗi app, cài đặt, hay tài liệu.

Mã nguồn không được đọc nên không có mục nghi lệch giữa đặc tả và mã.

## 5. Giả định (ca `assumption: true`)

| Ca | Giả định |
|---|---|
| 005-api-04 | API cũng từ chối supplier part đã tắt (AC1 nói "còn hoạt động"; INV-R11 nói "không còn được chọn") |
| 005-api-09 | Đặt giá tay khi bật `auto_pricing` thì bị từ chối hoặc bị tính đè; PATCH số lượng làm giá tính lại |
| 005-api-10 | Tạm giữ đơn đã phát hành và hủy đơn đang giữ được phép (giả định của PBI; Q-03, Q-04) |
| 005-api-14, 42 | API không tự gán tiền tệ khác cho dòng khi không gửi; thứ tự INV-R09 áp lên stock item |
| 005-api-16 | "Phải chỉ định vị trí" nghĩa là bị từ chối khi không có cả location lẫn destination; cài đặt vị trí mặc định không rõ (Q-02) |
| 005-api-21 | Nhân bản qua API bằng trường `duplicate`; dòng phụ được chép theo mặc định của schema (Q-10) |
| 005-api-23, 44 | Audit log bật; mục của stock item nhận ra được qua `object_pk` và `model_type` hoặc `model_label` (Q-20, Q-22). 005-api-23 dùng buyer để phân biệt người thực hiện, dựa vào quyền ghi trong config (Q-21) |
| 005-api-41 | `received` của dòng đếm theo gói (suy từ INV-R10) |
| 005-api-43 | Đóng đơn chưa đủ mà thiếu `accept_incomplete` bị từ chối (giả định của PBI; Q-06) |
| 005-api-45 | Gán khách bằng `/stock/assign/` tạo đúng trạng thái "assigned to a customer" của INV-R30 |
| 005-api-46 | Yêu cầu có một phần serial trùng, hoặc serial lặp trong chuỗi, bị từ chối toàn bộ |
| 005-api-47 | Quy tắc serial duy nhất áp cả lúc nhận hàng, và lần nhận bị từ chối toàn bộ |
| 005-ui-07 | Giao diện ẩn hoặc vô hiệu thao tác nhận với viewer (tài liệu không nói cách thể hiện) |
| 005-ui-10 | Giao diện dùng chữ "Overdue" để đánh dấu |
| 005-ui-16 | Audit log bật (Q-20); panel mang tên History |

## 6. Câu hỏi cần làm rõ

1. API có phải từ chối supplier part đã tắt không, hay INV-R11 chỉ nói việc chọn trên giao diện?
2. Tạm giữ vào và ra thế nào, có thao tác trên giao diện không (Q-03)? Chuyển trạng thái nào bị cấm (Q-04)?
3. Nhận vượt, nhận 0 hoặc âm (Q-05); bớt quá tồn, số âm (Q-13). OpenAPI cho phép dấu `-` trong pattern của `quantity`.
4. Quyền để issue, hold, cancel, complete (Q-07) và điều chỉnh tồn (Q-21)? Có cần ca viewer bị từ chối theo scope trong OpenAPI không?
5. Nhận với `line_item` thuộc đơn khác có phải bị từ chối không? Chưa có nguồn nên chưa có ca.
6. Số serial không khớp số lượng thì xử lý thế nào?
7. Gộp item có supplier part với item không có supplier part có tính là khác supplier part không? Item nguồn sau gộp bị xóa hay giữ (Q-16)?
8. Nhân bản đơn: trạng thái đơn mới và `received` của dòng chép sang (Q-10)?
9. Đơn chưa phát hành hoặc đang giữ đã quá Target Date có overdue không?
10. Có thể bổ sung các file `wiki/raw/docs_*.md` để đối chiếu câu trích không?

## 7. Nhận xét của reviewer chưa xử lý

Đã phản biện một vòng (kết luận "cần sửa", không có mục mức chặn). Các mục "nên sửa" đã sửa. Bản sau khi sửa chưa được phản biện lại. Các gợi ý chưa làm:

- Thêm ca giao diện cho Reference trùng (AC1): chưa thêm.
- Thêm ca giao diện nhận cả đơn (INV-R13): chưa thêm.
- Thêm ca âm `quantity` -1 cho dòng hàng (OpenAPI `minimum: 0`): chưa thêm.
- Kiểm "không có stock item mang `purchase_order`" ở 005-api-10, 11 gần như không thể fail; vẫn giữ nhưng không nên coi là bằng chứng cho việc hủy (đã thêm đọc lại `status`, `status_text`).
