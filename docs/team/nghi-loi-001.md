# Nghi lỗi PBI 001: bằng chứng và nhãn đề xuất (lần chạy 20261205-040022)

Người đánh giá chỉ đề xuất. Quyết định ghi sau, ở mục cuối, **do Claude đưa ra theo uỷ quyền**. App: Vikunja 2.7.0.

Nhãn: **APP** app lệch đặc tả; **KV** kỳ vọng sai hoặc không căn cứ; **TH** lỗi tích hợp (dữ liệu, locator, môi trường); **CX** chưa xác định. "Độ chắc" là độ chắc của nhãn đề xuất.

## Tóm tắt

| Nghi lỗi | Test | Nhãn đề xuất | Độ chắc | Đã quan sát từ trước? | Quyết định |
|---|---|---|---|---|---|
| D1 lưu trữ được project mặc định của người khác | 001-api-30 | APP | trung bình | **Có** (Q-03; KB-P21 biến thể writer) | (Claude theo uỷ quyền) CHƯA XÁC ĐỊNH (nghiêng APP) |
| D2a xóa được project mặc định của chính owner | 001-api-31 | CX | trung bình | **Có** (Q-02, PRJ-O07; KB-P22) | (Claude theo uỷ quyền) CHƯA XÁC ĐỊNH (nghiêng KV) |
| D2b owner xóa được project mặc định của người được chia sẻ | 001-api-32 | CX (nghiêng APP) | thấp | **Có** (Q-02; KB-P22) | (Claude theo uỷ quyền) CHƯA XÁC ĐỊNH |
| D3 `hex_color` 7 ký tự đọc lại còn 6 | 001-api-11 | KV | thấp đến trung bình | Không (PRJ-O04 chỉ gần giống) | (Claude theo uỷ quyền) BÁC |
| D4 nhân bản không chép project con | 001-api-39, 001-ui-09 | CX | trung bình | Không | (Claude theo uỷ quyền) CHƯA XÁC ĐỊNH |
| D5 403 nhưng không đọc được `code` 3004 | 001-api-24 | CX | trung bình | **Có** (Q-19, PRJ-O15; KB-P15) | (Claude theo uỷ quyền) CHƯA XÁC ĐỊNH |
| (ngoài defects.json) chập chờn khi bỏ lưu trữ | 001-ui-07 | TH | trung bình | Không | (Claude theo uỷ quyền) không chốt: không thuộc defects.json, không kiểm lại |

- Ca "Có" ở cột quan sát (api-24, 30, 31, 32; tức D1, D2, D5) **không được tính là lỗi do công cụ tìm ra**, dù người dùng quyết định thế nào. Quan sát cũ làm trên API v1; lần chạy này dùng v2. Nguồn: cuối `docs/team/wiki-quan-sat.md`.
- Cả 7 test assertion_failure đều fail 4/4 lượt (iter-0, iter-1, mỗi vòng 2 lượt). Thân các test này không đổi so với `original\`; chỉ ui-07 được sửa.

## Nhận xét về cách gom trong defects.json

- **D2 gom chưa đúng.** api-31 (người xóa tự đặt mặc định) và api-32 (người khác đặt mặc định) có mức căn cứ khác nhau, vì `help_trash.html` nói thẳng về trường hợp đầu. Nên tách D2a, D2b.
- **D4 gom đúng**, và chỉ nên đếm là một nghi lỗi: giao diện gửi cùng endpoint (`POST /api/v2/projects/300/duplicate`, `iter-0\app-1.log` dòng 3844).
- D1 và D2b cùng chủ đề (mặc định của người khác) nhưng khác thao tác, khác mã lỗi; giữ riêng.
- `confidence: high` của D1, D2 cao quá: chưa tính câu mâu thuẫn ở `help_trash.html` và quan sát cũ.
- **Wiki thiếu một mâu thuẫn nguồn.** Câu "Default projects: ..." trong `raw\help_trash.html` (trích ở D2) không có trong wiki, kể cả `chua-ro.md`. Workspace sinh test (`E:\qc-ws\pilot-001\wiki\raw\`) chỉ có file openapi v2 (spec.md mục 4.7), nên bước sinh test không thấy được câu này.

Đường dẫn dưới đây: `run\` = `E:\qc-ws\pilot-001\qc\pbi\001\runs\20261205-040022\`; `raw\` = `bench\vikunja\wiki\raw\` (tải từ vikunja.io và app ngày 2026-12-05; trang trực tuyến không đánh phiên bản, Q-14).

---

## D1. 001-api-30: lưu trữ được project mặc định của người dùng khác. Đề xuất APP

**Test và kết quả.** writer PATCH `/api/v2/user/settings/general` `{"default_project_id": dp1}`, đọc lại; owner PATCH dp1 `{"is_archived": true}`; mong bị từ chối. Fail tại `expect(patched).not.toBeOK()`. App trả `200 OK`, thân có `"id":29, ... "is_archived":true` (`run\iter-0\report-1-0.json`; `run\run.json`).

**Nguồn.**
- `raw\docs_errors.html`: `<td>3013</td><td>412</td><td>This project cannot be archived because a user has set it as their default project.</td>`
- OpenAPI v2: không nhắc 3013 hay ràng buộc project mặc định khi lưu trữ. `default_project_id`: "Project a task is filed under when created without an explicit project."
- Wiki PRJ-R21 và ca test không đòi nhiều hơn câu gốc, nếu đọc "a user" là bất kỳ người dùng nào.

**Thao tác, dữ liệu.** Đúng. Tiền điều kiện có hiệu lực: PATCH settings 200 và assert `default_project_id == dp1` đã chạy qua (report dòng 181, 183, 184). writer được chia sẻ dp1 quyền 1 theo seed. Ca đối chứng 001-api-29 (owner tự đặt mặc định) pass, app trả 412 cho PATCH lưu trữ (`run\iter-0\app-1.log` dòng 143), nên đường PATCH và cơ chế chặn có hoạt động.

**Lý do đề xuất APP.** Câu gốc nói "a user", không giới hạn ở owner hay người thao tác; app chỉ chặn trong ca của owner.

**Lý do mạnh nhất chống lại.** Nguồn duy nhất là một dòng trong bảng mã lỗi, mô tả thông báo chứ không định nghĩa phạm vi "a user". Trang `help_trash.html` (về xóa, không phải lưu trữ) diễn đạt việc bảo vệ project mặc định theo quan hệ sở hữu ("a project that another user owns and uses as their default project"); dp1 không thuộc writer. Nếu lưu trữ theo cùng logic thì app đúng chủ ý.

**Chưa chạy.** `code == 3013`; đọc lại dp1; `is_archived == false` (thân phản hồi PATCH đã cho thấy `true`).

## D2. 001-api-31, 001-api-32: xóa được project mặc định. Đề xuất CX cho cả hai

**Test và kết quả.**
- api-31: owner đặt `default_project_id = dp1`, đọc lại, rồi `DELETE /api/v2/projects/{dp1}`.
- api-32: writer đặt mặc định là dp1, đọc lại, rồi owner DELETE.
- Cả hai fail tại `expect(deleted).not.toBeOK()`. App trả `204 No Content` (`/projects/98` và `/projects/103`; `run\iter-0\report-1-2.json`; `run\iter-0\app-1.log` dòng 404-406 và 426-428).

**Nguồn (hai câu không khớp nhau).**
- `raw\docs_errors.html`: `<td>3012</td><td>412</td><td>This project cannot be deleted because a user has set it as their default project.</td>`
- `raw\help_trash.html`, mục "Deleting a project": «Default projects: You can delete your own default project. You can’t delete a project that another user owns and uses as their default project. If you delete your default project, you no longer have one. Restoring it does not set it as your default again. You can pick a new default in Settings.»
- Cùng trang: «The trash is available from Vikunja 2.8.0 onwards (or unstable builds).» Câu "Default projects" nằm trong trang này nên có thể mô tả bản mới hơn 2.7.0; Q-01 cấm dùng câu về thùng rác làm kỳ vọng. Riêng câu về project mặc định không tự nói nó chỉ đúng từ 2.8.0.
- OpenAPI v2 `projects-delete`: "Deletes a project together with its tasks, views, buckets and child projects. Only project admins may delete it." Không nhắc project mặc định.
- Wiki PRJ-R24 trích đúng dòng bảng lỗi nhưng không nêu câu ngược lại.

**Thao tác, dữ liệu.** Đúng. Assert tiền điều kiện `default_project_id == dp1` chạy qua ở cả hai (report api-31 dòng 21; api-32 dòng 47).

**D2a (api-31): CX.** Bảng lỗi cấm theo "a user"; trang help cho phép xóa project mặc định của chính mình. Không đủ để kết luận. Quan sát cũ (v1) và lần này đều cho xóa được.
Lý do mạnh nhất chống lại CX: nếu theo luật PBI (AC9 và quy tắc [Tài liệu] PRJ-R24, bỏ mọi câu trên trang thùng rác theo Q-01) thì đây là APP. Theo chiều ngược lại: nếu câu help áp dụng cho 2.7.0 (khớp với hành vi: chặn lưu trữ mặc định của mình nhưng cho xóa) thì đây là KV.

**D2b (api-32): CX, nghiêng APP.** Bảng lỗi ("a user") bao trùm ca này. Câu help chỉ cấm xóa project "another user owns and uses as their default"; ở đây người xóa là owner, writer chỉ dùng chứ không sở hữu dp1. Câu help không nói rõ được hay không, nhưng cách đặt vấn đề theo sở hữu gợi ý là được.
Lý do mạnh nhất chống lại CX: trong bản 2.7.0 không có câu nào cho phép rõ ràng ca này, còn bảng lỗi thì cấm; hệ quả là writer mất project mặc định do người khác xóa.

**Chưa chạy (cả hai).** `code == 3012`; GET dp1 và dt1 vẫn 200. Ngoài kịch bản: không kiểm `default_project_id` sau khi xóa.

## D3. 001-api-11: `hex_color` 7 ký tự. Đề xuất KV

**Test và kết quả.** owner `POST /api/v2/projects` `{"title":"KB mau 7","hex_color":"abcdef1"}`, nhận 201; GET đọc lại. Fail tại `expect(hex_color).toBe('abcdef1')`: `Expected: "abcdef1"`, `Received: "abcdef"` (`run\iter-0\report-1-1.json`).

**Nguồn.**
- OpenAPI v2, `Project.hex_color`: `"description":"The hex color of this project, without the leading #.","maxLength":7,"type":"string"`
- Đặc tả v1, `models.Project.hex_color`: "The hex color of this project", `maxLength: 7`.
- Wiki PRJ-R10 diễn giải đúng. **Ca test đòi nhiều hơn câu gốc:** nguồn chỉ đặt giới hạn trên, không nói giá trị 7 ký tự phải được lưu nguyên, cũng không nói server được hay không được chuẩn hóa.

**Thao tác, dữ liệu.** Request đúng. Dữ liệu yếu: `abcdef1` (7 chữ số hex, không có `#`) không phải dạng màu thông dụng (thường 6). Ca chọn chuỗi này chỉ để thử biên độ dài.

**Lý do đề xuất KV.** Kỳ vọng "đọc lại đúng nguyên văn" không có câu nguồn.

**Lý do mạnh nhất chống lại.** App trả 201 cho giá trị nằm trong ràng buộc đã công bố rồi lặng lẽ đổi dữ liệu (cắt 1 ký tự), không báo lỗi. Nếu app chỉ lưu được 6 ký tự thì `maxLength: 7` trong đặc tả của chính app là lệch với hành vi; có thể coi là APP, hoặc CX vì đặc tả tự khó hiểu (cho 7 ký tự nhưng cấm `#`). PRJ-O04 (v1: gửi `#ff0000` lưu `ff0000`) gợi ý có bước chuẩn hóa, nhưng không phải cùng ca.

**Chưa chạy.** Gửi 8 ký tự `abcdef12` phải bị từ chối; danh sách không có "KB mau 8". Đây là phần được `maxLength` hỗ trợ trực tiếp nhất và **chưa có kết quả**.

## D4. 001-api-39, 001-ui-09: nhân bản không chép project con. Đề xuất CX

**Test và kết quả.**
- api-39: thêm task "KB viec con" vào dp2; `POST /api/v2/projects/{dp1}/duplicate` `{}` (201); lọc `GET /projects` theo `parent_project_id == copyId`. Fail: `Expected length: 1, Received length: 0` (`run\iter-0\report-1-3.json`; `app-1.log` dòng 584).
- ui-09: menu project > Duplicate > hộp thoại "Duplicate this project" > nút Duplicate. Cùng lỗi (`run\iter-0\report-1-8.json`).
- `error-context.md` của ui-09 (cả 4 lượt): toast "The project was successfully duplicated."; sidebar có "QA Du an" chứa "QA Con", và "QA Du an - duplicate" với danh sách con trống.

**Nguồn.**
- `raw\help_projects.html`, "Duplicating a project": «To copy a project, open the three-dot menu and select Duplicate. Vikunja creates a new project with copies of its tasks, views, sub-projects, and settings.»
- OpenAPI v2 `projects-duplicate`: "Deep-copies a project — its tasks, files, kanban data, assignees, comments, attachments, labels, relations and backgrounds — into a new project owned by the authenticated user. User/team/link shares are only copied when duplicate_shares is set to true. [...]" **Không nhắc project con**, view, cài đặt. Đặc tả v1 liệt kê giống vậy.
- Cùng trang `help_projects.html` có đoạn về thùng rác «available from Vikunja 2.8.0 onwards», tức trang đang tả bản mới hơn app ở ít nhất một mục. Mục Duplicating không ghi phiên bản.
- Wiki PRJ-R28 diễn giải đúng. api-39 đòi thêm ở phần chưa chạy: task của project con cũng được chép (câu gốc không nói rõ). Hai ca đã tự đánh `assumption: true`.

**Thao tác, dữ liệu.** Đúng. dp2 tồn tại và là con của dp1 trước khi nhân bản: tạo task trong dp2 trả 201 (api-39), sidebar ui-09 hiện "QA Con" lồng dưới "QA Du an". Duplicate trả 201, giao diện bấm đúng mục. Ở ui-09 assert `roots == 1` đã qua và bản sao có 0 con, nên chỉ có đúng một project mới: project con không bị chép đi chỗ khác.

**Lý do đề xuất CX.** Trang help hứa, đặc tả của chính app 2.7.0 không hứa, và không xác định được câu help đã đúng ở 2.7.0 hay chưa.

**Lý do mạnh nhất chống lại (nghiêng APP).** Câu help rõ ràng, không gắn phiên bản; đặc tả cũng không nhắc view và cài đặt nhưng 001-api-38 pass (view tự thêm, description, màu đều được chép), nên việc đặc tả không liệt kê không chứng tỏ app không phải chép. "Deep-copies a project" không khẳng định danh sách là đầy đủ.

**Chưa chạy.**
- api-39: id con khác dp2; GET task của con; có "KB viec con".
- ui-09: mở bản sao, thấy "QA viec co han"; đủ 4 tab view. Snapshot lúc fail có 4 link List, Gantt, Table, Kanban nhưng chưa thấy danh sách task trong `main` (có thể chưa render xong; không kết luận). Việc chép task đã được 001-api-37 (pass) kiểm qua API.

## D5. 001-api-24: thiếu quyền đọc, không có `code` 3004. Đề xuất CX

**Test và kết quả.** owner tạo "KB rieng" không chia sẻ; reader GET. Assert HTTP 403 **pass**; fail tại `expect(code).toBe(3004)`: `Received: undefined` (`run\iter-0\report-1-5.json`; `app-1.log` dòng 951-952: "Tried to read while not having the permissions for it", status=403).
**Thân phản hồi không được lưu.** `undefined` nghĩa là thân không bắt đầu bằng `{` hoặc JSON không có trường `code`; không phân biệt được hai khả năng.

**Nguồn.**
- `raw\docs_errors.html`: `<td>3004</td><td>403</td><td>The user needs to have read permissions on that project to perform that action.</td>`. Cùng bảng: `0001 | 403 | Generic forbidden error.` và `4005 | 403 | The user does not have the right to see the task.`
- `raw\docs_api-v2.html`: «code is Vikunja’s numeric error code, the same one v1 uses. The error code list applies to both versions.»
- OpenAPI v2: `VikunjaErrorModel.code` "Vikunja numeric error code; see https://vikunja.io/docs/errors/"; không nói GET project trả mã nào.
- Wiki PRJ-R27 và AC6 khớp dòng bảng lỗi. Nhưng `pbi.md` mục Ghi chú lại xếp "Q-19 (mã lỗi khi thiếu quyền)" vào "Chưa có kỳ vọng": PBI tự mâu thuẫn với AC6.

**Thao tác, dữ liệu.** Đúng: project mới, cấp gốc, reader không được chia sẻ.

**Lý do đề xuất CX.** Phân quyền đúng (403); chỉ còn mã lỗi, mà bảng mã không gắn mã với endpoint, PBI vừa đòi vừa bảo chưa có kỳ vọng, và thiếu thân phản hồi.

**Lý do mạnh nhất chống lại (nghiêng APP).** Dòng 3004 mô tả đúng tình huống này (đọc project thiếu quyền; 4005 là cho task), trang v2 nói bảng mã áp dụng cho cả v2, và AC6 ghi tường minh 3004.

**Chưa chạy.** Không còn assert nào sau assert fail.

## 001-ui-07: chập chờn (không thuộc D1-D5). Đề xuất TH

**Kết quả.** iter-0 lượt 1 fail: `page.goto: net::ERR_ABORTED at .../projects/289/1791` (dòng 89), sau khi poll `is_archived == false` đã qua; lượt 2 pass (`run\iter-0\report-1-8.json`, `report-2-8.json`). iter-1: 2/2 pass. Đây là lỗi điều hướng, không phải assertion kỳ vọng.

**Nguồn.** `raw\help_projects.html`: «Open the three-dot menu and select Archive. You can unarchive it later from the same menu.» Phần bỏ lưu trữ khớp: menu Un-Archive hoạt động, API xác nhận `is_archived=false`.

**Thao tác.** Menu bấm đúng; `run\iter-0\app-1.log` dòng 3277-3284 có `PUT /api/v2/projects/289` 200 rồi tải trang `/projects/289/1791`. `repairs.md`: chỉ thêm hai lệnh chờ (hộp thoại ẩn, URL rời `/settings/archive`); `diff` với `original\` xác nhận không đổi assertion. Sau sửa, mọi assert đã chạy và pass.

**Lý do đề xuất TH.** `goto` có thể bị điều hướng đóng hộp thoại cắt ngang; thêm chờ thì pass.

**Lý do mạnh nhất chống lại.** Nguyên nhân mới là suy đoán (repairs.md ghi rõ); 2 lượt pass sau sửa chưa đủ chứng minh với lỗi xuất hiện 1/2 lượt; không loại trừ app tự điều hướng hoặc tải lại.

**Ghi nhận phụ, không phải kỳ vọng.** Snapshot lúc fail hiện toast "The project was successfully archived." dù vừa bấm Un-Archive (lệnh lưu trữ trước đó gọi qua API). Nội dung toast chưa có kỳ vọng (Q-25).

## Người dùng cần tự kiểm

1. D1, D2: chọn nguồn làm chuẩn. Dòng bảng lỗi ("a user") hay câu "Default projects" trên trang thùng rác (trang gắn 2.8.0)? "a user" có gồm người không sở hữu project không?
2. D3: gửi tay `abcdef1`, `abcdef12`, `#abcdef` và xem thân phản hồi, giá trị đọc lại.
3. D4: câu "sub-projects" trên trang help có áp dụng cho 2.7.0 không (cần nguồn có phiên bản; người đánh giá không được mở).
4. D5: gửi tay GET bằng reader và đọc thân phản hồi thô.
5. ui-07: nếu cần chắc, chạy lặp nhiều lượt.

## Giới hạn của bản đánh giá

Không chạy app, test hay engine. Không mở thư mục `scores`, file chấm, đáp án, web, changelog hay mã nguồn. Một lệnh liệt kê cây `qc\` có hiện tên một thư mục con trong `scores\` (không mở nội dung); các nhãn trên chỉ dựa vào tài liệu và artefact của lần chạy.

---

## Kiểm lại trên app và quyết định (Claude, theo uỷ quyền)

Các quyết định dưới đây **do Claude đưa ra theo uỷ quyền** của người làm đề tài ("tự kiểm, đánh giá rồi chốt"), không phải của người kiểm. Phần phía trên (viết trước khi kiểm lại) giữ nguyên, trừ cột quyết định trong bảng tóm tắt.

Thang: **XÁC NHẬN** (app trái một nguồn rõ ràng áp dụng cho 2.7.0, thao tác đúng); **BÁC** (kỳ vọng không đủ căn cứ hoặc lỗi của test); **CHƯA XÁC ĐỊNH** (nguồn mâu thuẫn hoặc mơ hồ). Còn nghi ngờ thì chọn CHƯA XÁC ĐỊNH.

**Kết quả: 0 XÁC NHẬN, 1 BÁC (D3), 5 CHƯA XÁC ĐỊNH (D1, D2a, D2b, D4, D5).** D1, D2a, D2b, D5 (api-30, 31, 32, 24) chạm hành vi đã quan sát trước khi sinh test, nên **không được tính là lỗi do công cụ tìm ra**, kể cả nếu sau này có người xác nhận.

### Cách kiểm

- Instance riêng từ `external\vikunja\2.7.0\vikunja-v2.7.0-windows-4.0-amd64.exe` (sha256 khớp file `.sha256`), `127.0.0.1:3460`, dữ liệu SQLite mới, biến môi trường và seed theo `qc.config.json`. `/api/v1/info` trả `v2.7.0`. Mô tả operation và schema `Project.hex_color` của đặc tả v2 app đang phục vụ trùng `E:\qc-ws\pilot-001\openapi.v2.json`.
- Gửi request bằng script node, không chạy engine hay bộ test, không kiểm qua giao diện. Đã tắt app; cổng 3460 không còn mở.
- Script và nhật ký đầy đủ (thư mục tạm của phiên, có thể bị dọn): `C:\Users\Admin\AppData\Local\Temp\claude\c1f9cc83a3a8a6ae\32d573d0-8013-484f-be5b-713fc57fe326\scratchpad\kc\verify.mjs`, `C:\Users\Admin\AppData\Local\Temp\claude\c1f9cc83a3a8a6ae\32d573d0-8013-484f-be5b-713fc57fe326\scratchpad\kc\data-2026-12-05T04-37-31-863Z\verify-output.txt`.

### Quan sát chung về project mặc định (D1, D2)

Mỗi hàng dùng một project của qa_owner, đặt làm mặc định rồi đọc lại để xác nhận. Ba hàng "đặc trưng" nằm ngoài kịch bản đã sinh, chỉ để hiểu quy tắc app đang áp dụng.

| Mặc định của | Người thao tác | Lưu trữ (PATCH) | Xóa (DELETE) |
|---|---|---|---|
| owner (chủ sở hữu) | owner | 412, `code` 3013 (đối chứng D1) | 204 (D2a) |
| owner (chủ sở hữu) | writer được nâng admin | 412, `code` 3013 (đặc trưng) | 412, `code` 3012 (đặc trưng) |
| writer (không sở hữu) | owner | 200, bị lưu trữ (D1) | 204 (D2b) |
| writer (không sở hữu, admin) | writer | 200, bị lưu trữ (đặc trưng) | 204 (đặc trưng) |

Trong các ca đã thử, app 2.7.0 chỉ bảo vệ **mặc định của chủ sở hữu project**: lưu trữ thì chặn mọi người, xóa thì chỉ chủ sở hữu được. Mặc định của người không sở hữu không được bảo vệ. Về xóa, ba ca mà câu "Default projects" trên `help_trash` nói tới (hàng 1, 2, 4) đều khớp; ca hàng 3 câu đó không nói. Đây là mô tả hành vi, không phải nguồn kỳ vọng.

### D1 (001-api-30): CHƯA XÁC ĐỊNH, nghiêng APP

- **Thực nghiệm.** writer đặt mặc định dp1 (đọc lại đúng), owner PATCH `{"is_archived":true}`: `200`; đọc lại `is_archived=true`; settings writer vẫn trỏ dp1; writer tạo task trong dp1: `412`, `code` 3008. Lặp lại trên project mới: cũng `200`. Đối chứng owner tự đặt mặc định: `412`, `code` 3013, `"This project cannot be archived because it is the default project of a user."`, đọc lại `false`.
- **Nguồn.** Chỉ có `docs_errors`: «3013 | 412 | This project cannot be archived because a user has set it as their default project.» `help_projects` mục "Archiving a project" và đặc tả v2 không nói gì về project mặc định.
- **Lý do.** Căn cứ duy nhất là mô tả một mã lỗi, không định nghĩa phạm vi "a user". Dòng anh em 3012 dùng đúng cụm đó nhưng một trang chính thức khác (`help_trash`) cho phép người dùng xóa mặc định của chính mình, tức cụm "a user has set it" trong bảng lỗi không chắc được hiểu theo nghĩa đen "bất kỳ ai". App chặn nhất quán theo mặc định của chủ sở hữu, nên không loại trừ được đó là thiết kế.
- **Lý do mạnh nhất chống lại.** Câu gốc nói "a user"; không nguồn nào nói ngược lại cho thao tác **lưu trữ** (`help_trash` chỉ nói về xóa và nằm trên trang gắn 2.8.0); chính thông báo lỗi của app 2.7.0 cũng ghi "the default project of a user"; hậu quả đã thấy là writer còn project mặc định mà không ghi được. Nếu coi bảng lỗi là đặc tả thì đây là XÁC NHẬN.

### D2a (001-api-31): CHƯA XÁC ĐỊNH, nghiêng KV

- **Thực nghiệm.** owner đặt mặc định rồi tự DELETE: `204`; GET project `404`/3001, GET task `404`/4002; `default_project_id` của owner thành `0`.
- **Nguồn.** Mâu thuẫn: bảng lỗi 3012 («...cannot be deleted because a user has set it as their default project.») và `help_trash` («You can delete your own default project. [...] If you delete your default project, you no longer have one.»). Trang `help_trash` ghi «The trash is available from Vikunja 2.8.0 onwards (or unstable builds).», nên chưa chắc câu này viết cho 2.7.0. Đặc tả v2 `projects-delete` («[...] Only project admins may delete it.») không nhắc.
- **Lý do.** Hai nguồn chính thức nói ngược nhau; theo thang thì không chốt được.
- **Lý do mạnh nhất chống lại.** Có hai hướng. Hướng BÁC (mạnh hơn): app 2.7.0 làm đúng từng ý của câu help, kể cả việc mặc định bị xóa về `0`, và 3012 vẫn tồn tại cho ca người khác xóa, nên kỳ vọng của test có vẻ đọc quá rộng bảng lỗi. Hướng XÁC NHẬN: theo Q-01 và quy ước của PBI (không lấy câu trên trang thùng rác), AC9 và bảng lỗi cấm rõ. Không dùng hành vi app để phân xử giữa hai nguồn.

### D2b (001-api-32): CHƯA XÁC ĐỊNH

- **Thực nghiệm.** writer đặt mặc định, owner DELETE: `204`; GET project `404`/3001, task `404`/4002; `default_project_id` của writer thành `0`.
- **Nguồn.** Bảng lỗi 3012 bao trùm nếu hiểu "a user" là bất kỳ ai. `help_trash` chỉ cấm xóa «a project that another user owns and uses as their default project»; ở đây writer dùng nhưng không sở hữu, câu này không cho phép cũng không cấm.
- **Lý do.** Không có câu nào nói thẳng về ca này, còn độ rộng của "a user" đã bị chính D2a làm lung lay. Cùng một chuẩn với D1.
- **Lý do mạnh nhất chống lại.** Không nguồn nào cho phép rõ, bảng lỗi thì cấm, và writer mất project mặc định do thao tác của người khác. Đây là lý lẽ để XÁC NHẬN.

### D3 (001-api-11): BÁC

- **Thực nghiệm** (`POST /api/v2/projects`; giá trị đọc lại giống nhau ở v2 và v1):

| Gửi | Status | Thân / đọc lại |
|---|---|---|
| `abcdef1` | 201 | thân `"hex_color":"abcdef"`, đọc lại `abcdef` |
| `abcdef12` | 422 | `"detail":"validation failed"`, `"message":"expected length <= 7"`; không có trong danh sách |
| `#abcdef` | 201 | thân và đọc lại `abcdef` |
| `abcdef` | 201 | thân và đọc lại `abcdef` |
| `#abcdef1` | 422 | `expected length <= 7` |
| `1234567` / `zzzzzzz` | 201 | đọc lại `123456` / `zzzzzz` |

  PATCH `{"hex_color":"abcdef1"}` trên project có sẵn: `200`, đọc lại `abcdef`.
- **Nguồn.** Đặc tả v2: «The hex color of this project, without the leading #.», `maxLength: 7`. Đặc tả v1: «The hex color of this project», `maxLength: 7`.
- **Lý do.** Test đòi `abcdef1` được lưu nguyên. Không câu nào nói vậy: `maxLength` chỉ là giới hạn trên của đầu vào, và chuỗi 7 chữ số không phải dạng màu hex thông dụng. Phần được nguồn hỗ trợ trực tiếp (8 ký tự bị từ chối, không tạo project) thì app làm đúng. Test cũng đã gộp "được nhận" (201, đúng) với "lưu nguyên văn" (không có căn cứ).
- **Lý do mạnh nhất chống lại.** App trả thành công cho giá trị hợp lệ theo schema của chính nó rồi lặng lẽ cắt mất ký tự, cả khi tạo lẫn khi sửa, và nhận cả chuỗi không phải hex. Đó là điểm đáng ngờ về thiết kế hoặc đặc tả (`maxLength: 7` trong khi chỉ giữ 6), có thể xếp CHƯA XÁC ĐỊNH. BÁC ở đây chỉ bác **kỳ vọng của test**, không khẳng định việc cắt là đúng.

### D4 (001-api-39, 001-ui-09): CHƯA XÁC ĐỊNH

- **Thực nghiệm.** dp2 là con của dp1 và có task "KB viec con". `POST /api/v2/projects/{dp1}/duplicate` `{}`: `201`; đọc danh sách (kể cả `is_archived=true`) ở khoảng 0, 2, 7, 22, 52 giây: project mới duy nhất là bản sao, `0` project con; danh sách v1 cũng vậy. Ba task của dp1 được chép. Đối chứng `PUT /api/v1/projects/{dp1}/duplicate`: `201`, bản sao cũng không có con.
- **Nguồn.** `help_projects`: «Vikunja creates a new project with copies of its tasks, views, sub-projects, and settings.» Đặc tả v2 `projects-duplicate`: «Deep-copies a project — its tasks, files, kanban data, assignees, comments, attachments, labels, relations and backgrounds — into a new project owned by the authenticated user. [...]»; đặc tả v1 liệt kê tương tự; cả hai không nhắc project con.
- **Lý do.** Hành vi đã chắc chắn (không phải do bất đồng bộ hay do đọc danh sách thiếu). Cái chưa chắc là nguồn: câu help không ghi phiên bản trên một trang đang tả cả tính năng từ 2.8.0 (Q-14), còn đặc tả của chính bản 2.7.0 liệt kê khá chi tiết mà không có project con.
- **Lý do mạnh nhất chống lại.** Câu help nói đích danh "sub-projects"; mục Duplicating không gắn phiên bản trong khi trang có ghi chú phiên bản cho phần thùng rác; danh sách trong đặc tả không đầy đủ (view cũng không được nhắc mà vẫn được chép, 001-api-38 pass). Đây là ứng viên gần XÁC NHẬN nếu có nguồn gắn phiên bản 2.7.0 cho câu đó.

### D5 (001-api-24): CHƯA XÁC ĐỊNH

- **Thực nghiệm.** reader `GET /api/v2/projects/{id}` (project mới của owner, không chia sẻ): `403`, `content-type: application/problem+json`, nguyên thân (có một ký tự xuống dòng ở cuối):

```json
{"$schema":"http://127.0.0.1:3460/api/v2/schemas/VikunjaErrorModel.json","title":"Forbidden","status":403,"detail":"You don't have the permission to see this"}
```

  Thân là JSON nhưng **không có trường `code`**. Đối chứng cùng project: v1 trả `{"code":0,"message":"You don't have the permission to see this"}`; v2 `/users` trả `403` `code` 3004 ("You need to have read access to this project."); `/tasks` trả `403` `code` 7003; `/views` trả `403` `code` 1; `POST /duplicate` trả `403` không có `code`.
- **Nguồn.** `docs_errors`: «3004 | 403 | The user needs to have read permissions on that project to perform that action.», cùng bảng có «0001 | 403 | Generic forbidden error.» `docs_api-v2`: «code is Vikunja’s numeric error code, the same one v1 uses. The error code list applies to both versions.» Đặc tả v2: `VikunjaErrorModel.code` không nằm trong danh sách bắt buộc, và không gắn mã nào cho GET project.
- **Lý do.** Từ chối đúng (403). Không nguồn nào nói GET project phải trả 3004 thay vì một lỗi cấm chung; PBI vừa đòi (AC6) vừa ghi "chưa có kỳ vọng" (Q-19).
- **Lý do mạnh nhất chống lại.** Dòng 3004 mô tả đúng tình huống này, app 2.7.0 có dùng 3004 cho chính project đó ở endpoint `/users`, và phản hồi GET không mang mã số nào trong khi trang v2 trình bày `code` là một phần của lỗi.

### Còn không chắc, giới hạn

- Không có nguồn gắn phiên bản 2.7.0 cho các trang trực tuyến (`docs_errors`, `help_projects`, `help_trash` tải ngày 2026-12-05). Câu trả lời cho D1, D2, D4 phụ thuộc vào đó. Người làm đề tài có thể đổi quyết định nếu chọn trước một thứ tự ưu tiên nguồn (ví dụ "bảng lỗi theo nghĩa đen, bỏ trang thùng rác" sẽ đưa D1, D2a, D2b về XÁC NHẬN, vẫn không tính cho công cụ).
- Quy tắc "chỉ bảo vệ mặc định của chủ sở hữu" chỉ rút ra từ tám ca ở bảng trên; chưa thử quyền qua team, link share hay project con.
- Không kiểm lại D4 qua giao diện; dựa vào artefact ui-09 và việc giao diện gọi cùng endpoint (nhận xét ở trên). Hộp thoại nhân bản ghi trong wiki `man-hinh.md` không nói gì về project con.
- Không mở web, changelog, mã nguồn, thư mục `scores`, file chấm hay đáp án; không chạy bản 2.8.0. Đã đọc thêm đặc tả v1 và `wiki-quan-sat.md` (phần cuối).
