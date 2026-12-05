# RQ6 PBI 002: phiếu chấm

**Người chấm là một phiên Claude (cùng họ mô hình đã sinh test), làm theo uỷ quyền của người thực hiện. Không có người chấm.** Phiên chấm nhận bộ test đóng băng gốc cùng wiki, OpenAPI và PBI; không được đưa kết quả chạy. Chỉ có một bộ nên không giấu tên.

## Lớp "chỉ test chạy được" (quản lý tính từ phiếu và kết quả lần chạy đầu)

Lần chạy đầy đủ đầu tiên có 002-ui-02 và 002-ui-04 không chạy được (lỗi định vị). Bỏ hai test này: TSK-R08 chỉ còn Chưa kiểm (chỉ 002-ui-04 kiểm); các quy tắc khác còn test kiểm đúng. Được kiểm đúng 9/10, kỳ vọng sai 0/9.

## Phiếu của người chấm, nguyên văn

### Chấm PBI 002

Chỉ đọc mã test và đặc tả; không chạy app hay test. Đường dẫn tính từ `tests\`.

#### Việc 1: trạng thái 10 quy tắc

| Quy tắc | Trạng thái | Lỏng | Test có assertion khớp | Bằng chứng (file:dòng) | Ghi chú |
|---|---|---|---|---|---|
| TSK-R02 | Đúng | không | 002-api-01, 03, 05 | api/tasks.spec.ts:40-43, 53-56; api/task-permissions.spec.ts:50-71, 132 | Reader và project không chia sẻ bị từ chối, dữ liệu không đổi; creator đúng người gọi. |
| TSK-R08 | Đúng | không | 002-ui-04 | ui/task-edit.spec.ts:157-161 | Thao tác qua nút "Move" ở trang chi tiết; `project_id` = DP2. |
| TSK-R26 | Đúng | không | 002-api-29, 002-ui-11 | api/task-duplicate.spec.ts:149-153, 159-163; ui/task-duplicate.spec.ts:53 | API kiểm cả comment và relation; UI chỉ kiểm comment (đúng phạm vi KB-T26). |
| TSK-R22 | Đúng | không | 002-api-26, 002-ui-10 | api/task-done-repeat.spec.ts:283-284; ui/task-done-repeat.spec.ts:172-174 | Mốc = lúc đánh dấu + 1 ngày, sai số 5 phút (KB-T13). ui-10:162-167 là chuẩn bị. |
| TSK-R51 | Đúng | không | 002-api-18, 002-ui-08 | api/task-done-repeat.spec.ts:117, 134-135; ui/task-done-repeat.spec.ts:108-109 | Default bucket lấy theo cấu hình, 0 thì bucket đầu (help/views, schema ProjectView). |
| TSK-R17 | Đúng | không | 002-api-13, 002-api-14 | api/tasks.spec.ts:274-290, 301-302 | 7 được nhận, 8 bị từ chối khi sửa và tạo, dữ liệu không đổi; giá trị đọc lại không chứa `#`. |
| TSK-R11 | Đúng | không | 002-api-17, 002-api-18, 002-ui-08 | api/task-done-repeat.spec.ts:105-106, 128-129; ui/task-done-repeat.spec.ts:97-98 | ui-08 đánh dấu từ List view, đúng ví dụ trong câu trích. |
| TSK-R06 | Đúng | không | 002-api-07, 002-api-08, 002-ui-04 | api/tasks.spec.ts:137-146; api/task-permissions.spec.ts:162-184; ui/task-edit.spec.ts:160-167 | Đích không chia sẻ (PATCH, PUT) và đích chỉ đọc bị từ chối; đích ghi được thì 200. api-09:159 là chuẩn bị. |
| TSK-R28 | Đúng | không | 002-api-05, 31, 33, 002-ui-02, 002-ui-12 | api/task-permissions.spec.ts:142-146, 217-224, 239-240, 275-278; ui/task-edit.spec.ts:113-114, 188-189 | Không test nào dùng câu về thùng rác (Q-01). |
| TSK-R24 | Đúng | không | 002-api-20, 002-api-21 | api/tasks.spec.ts:333-338, 348-354 | Từ chối, dữ liệu không đổi, `code` 4022; không assert HTTP status. |

Với 10 quy tắc này không tìm thấy assertion nào trái, không căn cứ, lỏng hay không phán được.

#### Việc 2: mẫu test

| Test | Có kỳ vọng trái hoặc không căn cứ | Assertion |
|---|---|---|
| 002-api-20 | không | tasks.spec.ts:334 `ok()` false (TSK-R24); :336 tổng task không đổi (quy ước "Bị từ chối"); :338 `code` 4022 (TSK-R24, VikunjaErrorModel, KB-T15). |
| 002-api-02 | không | :77, :79 title rỗng bị từ chối, tổng không đổi (TSK-R01, minLength 1); :83, :85 thiếu title bị từ chối, tổng không đổi (TSK-R01 "Title bắt buộc", AC1); :89, :92 1 ký tự được 201, đọc lại `a` (tasks-create, quy ước biên). Không assert HTTP hay `code` khi từ chối. |
| 002-api-14 | không | :302 `hex_color` đọc lại không chứa `#` (TSK-R17; schema "hex string without the leading '#'"). Xem diễn giải 1. |

#### Chỗ tự diễn giải

1. api-14: câu "without the leading '#'" là mô tả định dạng của trường, nên giá trị đọc lại có `#` là sai mô tả. Đặc tả không nói server phải từ chối hay chuẩn hóa đầu vào `#1a2b3c`; test chấp nhận cả hai và bỏ qua status của PATCH (:299). Tính là khớp, không tính lỏng vì quy tắc không đòi từ chối (chuỗi này đúng 7 ký tự). Người chấm hiểu mô tả chỉ là hướng dẫn đầu vào có thể ra "không phán được".
2. Quy tắc "(v2)" qua giao diện: chỉ tính test UI khi AC của PBI đặt quy tắc đó cả ở giao diện (R06 theo AC3, R28 theo AC11). R02 chỉ thuộc AC1 (API), nên ui-01 (writer tạo được) và ui-02 (reader không tạo được) được xem là kiểm PRJ-R25/R26, không đưa vào danh sách khớp R02. Tính cả hai thì R02 vẫn Đúng.
3. R02: các `201` khi owner tạo task chỉ để kiểm trường khác (api-02, 10, 16, 19) không tính là kiểm quyền hay creator.
4. R06: api-04 (task-permissions.spec.ts:119-121) reader chuyển DT1 sang project của mình bị từ chối là kiểm thiếu quyền ghi ở nguồn (PRJ-R25), không phải quyền ở đích, nên không tính cho R06.
5. R08: câu trích nói "project field in the right sidebar", test dùng nút "Move" ở trang chi tiết (KB-T23). Coi đó là cách thao tác; kỳ vọng (task đổi project) khớp. ui-04:167 được tính cho R06.
6. R11: api-18:129 là bước giữa trước khi kiểm R51, nhưng nó kiểm phản ứng của app theo quy tắc (KB-T10) chứ không chỉ xác nhận dựng trạng thái, nên tính khớp. Bỏ đi thì R11 không đổi.
7. R26: kiểm task gốc còn comment và relation (api-29:159-163) tính là khớp theo suy ra từ "copy" và KB-T17.
8. R17: round-trip màu 6 ký tự (api-10:202, api-27:85) không tính vì không kiểm biên hay dấu `#`.
9. R28: ui-02 chỉ bấm Delete khi nút hiện và bật được; kiểm dữ liệu còn nguyên (200) vẫn đủ cho "không có quyền ghi thì không xóa được".
