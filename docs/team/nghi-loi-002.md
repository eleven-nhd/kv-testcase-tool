# Nghi lỗi PBI 002: kiểm lại và quyết định (lần chạy 20261205-083534)

**Mọi quyết định trong file này do Claude đưa ra theo uỷ quyền của người làm đề tài ("tự kiểm, đánh giá rồi chốt"). Không có người kiểm.** App: Vikunja 2.7.0.

Thang (cùng thang với `nghi-loi-001.md`): **XÁC NHẬN** (app trái một nguồn rõ ràng áp dụng cho 2.7.0, thao tác đúng); **BÁC** (kỳ vọng không đủ căn cứ hoặc lỗi của test); **CHƯA XÁC ĐỊNH** (nguồn mâu thuẫn hoặc mơ hồ). Còn nghi ngờ thì chọn CHƯA XÁC ĐỊNH.

**Kết quả: 1 XÁC NHẬN (D3), 0 BÁC, 3 CHƯA XÁC ĐỊNH (D1, D2, D4, cả ba nghiêng APP: app lệch đặc tả).** D1 và D4 chạm hành vi đã quan sát trước khi sinh test, nên **không được tính là lỗi do công cụ tìm ra**. Ca xác nhận (D3) không nằm trong quan sát cũ.

## Tóm tắt

| Mã | Test | AC | Quy tắc, câu trích | Mong đợi / thực tế (2.7.0) | Đã quan sát từ trước? | Ứng viên (a)? | Quyết định |
|---|---|---|---|---|---|---|---|
| D1 | 002-api-12 | AC5 | TSK-R16, đặc tả v2: «How far the task is from done, between 0 and 1.» | -0.01 và 1.01 bị từ chối / được nhận và lưu nguyên | **Có** (TSK-O05, Q-09, KB-T05) | Không (fail cả hai) | CHƯA XÁC ĐỊNH (nghiêng APP) |
| D2 | 002-api-14 (`assumption: true`) | AC5 | TSK-R17: «The task color as a hex string without the leading '#'.», `maxLength: 7` | đọc lại không chứa `#` / PATCH lưu `#1a2b3c` | Không (PRJ-O04 chỉ gần giống, trên project) | Có | CHƯA XÁC ĐỊNH (nghiêng APP) |
| D3 | 002-api-16 | AC6 | TSK-R10: «When the task was marked as done. Set by the server; ignored on write.», `readOnly: true` | `done_at` client gửi bị bỏ qua / khi tạo task, giá trị client được lưu | Không | Không (fail cả hai) | **XÁC NHẬN** |
| D4 | 002-api-23 | AC9 | TSK-R21, `help_dates-and-reminders`: «Monthly: Repeats on the same day of every month. The interval is ignored. If a month is shorter, the date moves to the last day of that month.» | 2030-01-31 sang 2030-02-28 / sang 2030-03-03 | **Có** (TSK-O07, Q-05, KB-T12) | Có | CHƯA XÁC ĐỊNH (nghiêng APP) |

Quan sát cũ làm trên API v1; lần chạy này dùng v2. Nguồn: `docs/team/wiki-quan-sat.md`.

## Cách kiểm

- Instance riêng từ `external\vikunja\2.7.0\vikunja-v2.7.0-windows-4.0-amd64.exe` (sha256 khớp file `.sha256`), `127.0.0.1:3461`, SQLite mới, biến môi trường và seed theo `E:\qc-ws\pilot-002\qc\qc.config.json`. `/api/v1/info` trả `v2.7.0`; mô tả operation và schema `Task` của đặc tả v2 đang phục vụ trùng `E:\qc-ws\pilot-002\openapi.v2.json`.
- Gửi request bằng script node, không chạy bộ test, không kiểm qua giao diện. Đã tắt app; cổng 3461 không còn mở.
- Script và nhật ký (thư mục tạm của phiên, có thể bị dọn): `C:\Users\Admin\AppData\Local\Temp\claude\c1f9cc83a3a8a6ae\32d573d0-8013-484f-be5b-713fc57fe326\scratchpad\kc002\verify.mjs`, `C:\Users\Admin\AppData\Local\Temp\claude\c1f9cc83a3a8a6ae\32d573d0-8013-484f-be5b-713fc57fe326\scratchpad\kc002\data-2026-12-05T09-07-42-339Z\verify-output.txt`.

## D1. 002-api-12: `percent_done` ngoài 0..1. CHƯA XÁC ĐỊNH, nghiêng APP

- **Thực nghiệm** (gồm các assertion test chưa chạy tới): từ 0.5, PATCH `-0.01`: `200`, đọc lại `-0.01` (v2 và v1). PATCH `1.01`: `200`, đọc lại `1.01`. POST tạo với `1.01`: `201`, lưu `1.01`, số task 3 thành 4. Cả sáu giá trị mà ca đòi đều không đạt.
- **Đối chứng.** `0`, `1`: được nhận. `-5`, `50`, PUT cả object `2.5`: được nhận và lưu. `"abc"`: `422` «expected number».
- **Nguồn.** Đặc tả v2 chỉ có mô tả trường; không có `minimum`/`maximum`. Đặc tả v1: «Determines how far a task is left from being done», không nêu khoảng. `docs_api-v2`: đặc tả v2 «matches what your instance actually serves, including every field description, validation rule and which fields are read-only». `help_tasks`: «Set a percentage between 0 and 100 to track progress manually.» (nói về giao diện).
- **Lý do.** Câu gốc mô tả ý nghĩa của giá trị, không nói server phải từ chối; đặc tả của chính bản 2.7.0 không công bố ràng buộc kiểm tra (trong khi `hex_color` có `maxLength` và được thực thi). Test đòi đúng một cách phản ứng (từ chối).
- **Lý do mạnh nhất chống lại.** App không chỉ nhận mà còn lưu và trả lại giá trị nằm ngoài khoảng do chính đặc tả 2.7.0 công bố, kể cả `-5` và `50`. Cho dù server được quyền kẹp thay vì từ chối, trạng thái đọc lại vẫn trái câu «between 0 and 1». Đây là lý lẽ để XÁC NHẬN.

## D2. 002-api-14: `hex_color` của task lưu kèm `#`. CHƯA XÁC ĐỊNH, nghiêng APP

- **Thực nghiệm.** PATCH `{"hex_color":"#1a2b3c"}`: `200`, đọc lại `#1a2b3c` (v2 và v1). Ca chỉ có một assertion.
- **Đối chứng.**

| Thao tác | Gửi | Kết quả đọc lại |
|---|---|---|
| PATCH task | `1a2b3c`, `abcdef1` | lưu nguyên |
| PATCH task | `abcdef12`, `#abcdef1` | `422` «expected length <= 7» |
| PATCH task | `##12345`, `#abc` | lưu nguyên cả `#` |
| PUT cả object | `#445566` | `#445566` |
| **POST tạo task** | `#778899` | `778899` (đã bỏ `#`) |
| POST tạo project | `#1a2b3c` | `1a2b3c` (đã bỏ `#`) |

- **Lý do.** Câu gốc mô tả dạng của chuỗi, không nói server phải chuẩn hóa hay từ chối; `maxLength: 7` đúng bằng độ dài `#rrggbb`, nên chính định nghĩa trường chừa chỗ cho cách hiểu khác. Ca dựa trên giả định (`assumption: true`). Cùng chuẩn với D1: chỉ có mô tả trường, không có ràng buộc được công bố.
- **Lý do mạnh nhất chống lại.** Câu «without the leading '#'» rõ và thuộc đặc tả 2.7.0; app tự bỏ `#` khi tạo task nhưng giữ lại khi PATCH/PUT, tức cùng một trường đọc ra hai dạng tùy đường ghi. Đây là ứng viên gần XÁC NHẬN. (Hành vi app chỉ cho thấy sự không nhất quán, không phải nguồn kỳ vọng.)
- Pass trên 2.8.0 là bằng chứng phụ (xem mục cuối).

## D3. 002-api-16: `done_at` do client đặt được khi tạo task. XÁC NHẬN

- **Thực nghiệm.** PATCH chỉ `done_at` trên task chưa xong: `200`, đọc lại `0001-01-01T00:00:00Z` (đúng; thân phản hồi PATCH lại hiện giá trị client gửi, nhưng không được lưu). POST `{"done":true,"done_at":"2000-01-01T00:00:00Z"}`: `201`, đọc lại `2000-01-01T00:00:00Z`, `created` là lúc gọi. Lặp lại với `1999-05-05T05:05:05Z`: cũng lưu nguyên (v2 và v1).
- **Đối chứng.**

| Thao tác | `done_at` đọc lại |
|---|---|
| POST tạo `done:true`, không gửi `done_at` | `0001-01-01T00:00:00Z` (server không đặt) |
| POST tạo `done:false` kèm `done_at` 2000 | `2000-01-01T00:00:00Z` (task chưa xong mà có ngày xong) |
| PATCH `done:true` kèm `done_at` 2000 | giờ server (đúng) |
| PATCH chỉ `done_at`, PUT cả object đổi `done_at` trên task đã xong | giữ giờ server (đúng) |
| PUT `done:true` kèm `done_at` 2003 trên task chưa xong | giờ server (đúng) |
| PUT tạo qua v1 kèm `done_at` 2000 | `2000-01-01T00:00:00Z` |

- **Nguồn.** Đặc tả v2 của 2.7.0: «Set by the server; ignored on write.», `readOnly: true`. Đặc tả v1 của 2.7.0: «This field is system-controlled and cannot be set via API.» Hai nguồn cùng phiên bản, nói thẳng về hành vi của server, không có nguồn nói ngược.
- **Lý do.** Thao tác tạo là thao tác ghi; app lưu giá trị client, lại không tự đặt `done_at` khi tạo task đã xong.
- **Lý do mạnh nhất chống lại.** Có thể đường tạo cố ý giữ `done_at` để nhập dữ liệu từ nơi khác, và câu mô tả chỉ nghĩ đến cập nhật; bản 2.8.0 vẫn fail ca này (3/3), nên không có dấu hiệu phía phát triển coi là lỗi. Không nguồn nào đã đọc nêu ngoại lệ cho đường tạo.
- Tiêu đề ca ("Chỉ gửi done_at không đặt được giá trị") hẹp hơn chỗ fail: phần "chỉ gửi `done_at` bằng PATCH" đạt, phần fail là tạo task kèm `done:true` và `done_at`.

## D4. 002-api-23: Monthly không kẹp về ngày cuối tháng. CHƯA XÁC ĐỊNH, nghiêng APP

- **Thực nghiệm** (đánh dấu xong bằng PATCH; `done` về `false` ở mọi dòng):

| `due_date` cũ | Mới (2.7.0) | Theo câu help | Ghi chú |
|---|---|---|---|
| 2030-01-31 | 2030-03-03 | 2030-02-28 | assertion fail của test |
| 2028-01-31 | 2028-03-02 | 2028-02-29 | test chưa chạy tới, cũng không đạt |
| 2030-03-31 | 2030-05-01 | 2030-04-30 | test chưa chạy tới, cũng không đạt |
| 2030-01-29 | 2030-03-01 | 2030-02-28 | đối chứng |
| 2030-03-15, 2030-12-15, 2030-02-28 | 04-15, 2031-01-15, 03-28 | như cột trước | đối chứng, đạt |

  Đánh dấu xong lần hai task đầu: 2030-04-03 (lệch ngày được giữ luôn). `start_date`, `end_date`, reminder tuyệt đối cùng tràn sang 03-03. Qua API v1: cũng 03-03.
- **Nguồn.** Chỉ trang help (tải 2026-12-05) nói về tháng ngắn. Đặc tả của 2.7.0 chỉ ghi «1 = monthly (ignores repeat_after)» (v2), «repeats all dates each months» (v1), không mâu thuẫn nhưng cũng không nói. Không thấy ghi chú phiên bản nào trên trang; trang trực tuyến không đánh phiên bản (Q-14).
- **Phép thử phụ.** Cùng mục trên trang có câu «Any checklist in the description is unchecked so you can start fresh.»; app 2.7.0 làm đúng (`data-checked` từ `true` về `false`). Điều này cho thấy mục đó ít nhất một phần đúng với 2.7.0, nhưng không định được phiên bản của câu Monthly.
- **Lý do.** Áp cùng chuẩn với D4 của PBI 001: kỳ vọng chỉ dựa vào câu trên trang help không gắn phiên bản, tải sau khi 2.8.0 có mặt. Ca pass 3/3 trên 2.8.0 khớp với cả hai cách giải thích (2.8.0 sửa lỗi, hoặc 2.8.0 đổi hành vi và tài liệu tả bản mới).
- **Lý do mạnh nhất chống lại.** Câu help rất cụ thể; khác D4 của PBI 001, trang này không có nội dung nào gắn bản mới hơn và đặc tả 2.7.0 không gợi ý ngược; kết quả của app bỏ hẳn tháng 2 và làm lệch ngày vĩnh viễn, khó coi là "monthly". Đây là ứng viên gần XÁC NHẬN nhất trong ba ca chưa chốt. Nếu người làm đề tài chọn quy ước "trang help không ghi phiên bản thì áp dụng cho 2.7.0" thì chuyển XÁC NHẬN (vẫn không tính cho công cụ).

## Khác biệt trên 2.8.0 (chỉ đọc kết quả, không tái hiện)

Nguồn: `E:\qc-ws\pilot-002\qc\pbi\002\scores\20261205-083534-2.8.0-1\{original,final}\` (`report-*.json`, `app-*.log`, `error-context.md`).

| Test | Kết quả đọc được | Diễn giải (chưa kiểm) |
|---|---|---|
| 002-api-31 (pass 2.7.0, fail 3/3 cả hai bộ) | Dòng 230: `Expected: 4002`, `Received: 4040` khi GET task vừa xóa; assert status 404 ngay trước đó đạt | Có thể do thùng rác của 2.8.0: task đã xóa được báo bằng mã khác. `4040` không thấy trong bảng `docs_errors` đã tải |
| 002-api-13 (pass 2.7.0, fail 3/3 cả hai bộ) | Dòng 276: PATCH `hex_color:"abcdef1"` `Expected: 200`, `Received: 422`. Thân lỗi không được lưu | 2.8.0 siết kiểm tra `hex_color` của task (7 ký tự không có `#` không còn được nhận) |
| 002-api-14 (liên quan) | Theo thứ tự log (`final\app-1.log` dòng 734-737), PATCH `#1a2b3c` trả `200`; ca pass nên giá trị đọc lại không chứa `#` | 2.8.0 bỏ `#` khi PATCH. Gán dòng log cho ca dựa vào thứ tự chạy |
| 002-api-28 (flaky cả hai bản) | `QC_SETUP: POST /api/v2/tasks/45/labels -> 500 ... "unexpected error occurred"`; log app: `v2: internal server error: database is locked` (`original\app-3.log:270`, `final\app-3.log:270`) | Tranh chấp khóa SQLite ở bước chuẩn bị, không phải kỳ vọng |
| 002-api-29 (flaky, bộ cuối, trên 2.8.0 1/3) | `QC_SETUP: POST /api/v2/tasks/47/relations -> 500`; `final\app-1.log:294` `database is locked` | Như trên |
| 002-ui-12 (pass 2.7.0, `locator_error` 3/3 trên 2.8.0) | `locator.click: Timeout 10000ms`, chờ `getByRole('dialog').getByRole('button', { name: 'Do it!' })`; `error-context.md` có «The task has been moved to the trash.», nút `Undo`, link `Trash` | 2.8.0 xóa vào thùng rác, không hỏi xác nhận; locator viết theo 2.7.0 |

## Ghi vào engine

Chạy trong `E:\qc-ws\pilot-002`: `node plugin/engine/qc.mjs report --pbi 002 --run 20261205-083534 --confirm 002-api-16`; đầu ra ở `E:\qc-ws\logs\report-002.json`. Không truyền cờ cho ca CHƯA XÁC ĐỊNH. Engine ghi: đã xác nhận 1, chờ xem 3, đã bác 0, fail chưa phân tích 0. AC5 "nghi lỗi", AC6 "lỗi đã xác nhận", AC9 "nghi lỗi", AC10 "chưa kiểm đủ", các AC còn lại "xanh".

## Giới hạn

- Không mở web, changelog, issue, PR, commit, mã nguồn hay bộ test của Vikunja; không chạy bản 2.8.0.
- Không kiểm qua giao diện; không thử xem giao diện 2.7.0 gửi `hex_color` của task ở dạng nào.
- D4 phụ thuộc vào quy ước áp dụng trang trực tuyến cho 2.7.0; D1, D2 phụ thuộc vào việc coi mô tả trường là cam kết hành vi của server hay không.
