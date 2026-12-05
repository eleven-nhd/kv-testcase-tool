# RQ6 PBI 001: phiếu chấm giấu tên và khóa giải mã

**Người chấm là một phiên Claude (cùng họ mô hình đã sinh test), làm theo uỷ quyền của người thực hiện. Không có người chấm.** Phiên chấm nhận hai bộ test đóng băng dưới tên X, Y cùng wiki, OpenAPI và PBI; nhật ký của nó không có lệnh đọc khóa giải mã, thư mục đo hay kết quả chạy. Phiên bị ngắt vì hết hạn mức sau khi đã ghi xong phiếu.

Giấu tên chỉ ở nhãn bộ: cách đặt tên file và văn phong của hai bộ khác nhau.

## Khóa giải mã (mở sau khi chấm xong)

| Bộ | Cấu hình | Mẫu test (SHA-256, hạt giống rq6-20261205) | Test có kỳ vọng trái hoặc không căn cứ |
|---|---|---|---|
| X | B0 | 001-ui-16, 001-api-18, 001-api-46 | 0/3 |
| Y | QC Kit | 001-api-13, 001-api-11, 001-api-40 | 0/3 |

## Phiếu của người chấm, nguyên văn

### Chấm kỳ vọng hai bộ test X và Y

Chuẩn: quy tắc [Tài liệu] trong wiki, quy ước đầu `kich-ban.md`, `openapi.v2.json`, PBI 001, dữ liệu seed. Chỉ đọc mã, không chạy test.

Đường dẫn file tính từ `blind\bo-X\` hoặc `blind\bo-Y\`. "api-05" là test `001-api-05`.

#### 1. Trạng thái theo quy tắc

| # | Quy tắc | X | X có lỏng | Y | Y có lỏng |
|---|---|---|---|---|---|
| 1 | PRJ-R06 | Đúng | không | Đúng | không |
| 2 | PRJ-R09 | Đúng | không | Đúng | không |
| 3 | PRJ-R21 | Đúng | không | Đúng | không |
| 4 | PRJ-R18 | Đúng | không | Đúng | không |
| 5 | PRJ-R14 | Đúng | không | Đúng | không |
| 6 | PRJ-R02 | Đúng | không | Đúng | không |
| 7 | PRJ-R17 | **Mâu thuẫn** | không | Đúng | không |
| 8 | PRJ-R05 | Đúng | không | Đúng | không |
| 9 | PRJ-R23 | Đúng | không | Đúng | không |
| 10 | PRJ-R16 | Đúng | có | Đúng | không |

Tổng: X có 9 Đúng, 1 Mâu thuẫn. Y có 10 Đúng. Không bộ nào có quy tắc Sai, Chưa kiểm hay Chưa xác định.

#### 2. Bằng chứng

### Bộ X

| Quy tắc | Assertion (file:dòng) và nhãn |
|---|---|
| PRJ-R06 | khớp: `api/create.spec.ts:95,97` (api-05, tạo rỗng bị từ chối, không tạo gì); `:120,123` (api-07, PATCH rỗng, title giữ nguyên); `ui/create-edit.spec.ts:73` (ui-03); `:90,93` (ui-04). |
| PRJ-R09 | khớp: `api/create.spec.ts:221-225` (api-14); `:235-239` (api-15, người dùng khác); `:251-256` (api-16, PATCH). Đều có `code` 3007 và dữ liệu không đổi. |
| PRJ-R21 | khớp: `api/archive.spec.ts:191,193,196` (api-47); `:209,211,214` (api-48). `:187,205` là chuẩn bị. |
| PRJ-R18 | khớp: `api/archive.spec.ts:155-166` (api-45, bỏ lưu trữ, trở lại danh sách, ghi được); `ui/lifecycle.spec.ts:65,69,73,75` (ui-13, từ menu Un-Archive). |
| PRJ-R14 | khớp: `api/hierarchy.spec.ts:72,74,77` (api-20: từ chối, 3010, cha vẫn 0). |
| PRJ-R02 | khớp: `api/create.spec.ts:20,27` (api-01); `api/hierarchy.spec.ts:63` (api-19); `ui/create-edit.spec.ts:20` (ui-01); `api/duplicate.spec.ts:34,147` (owner bản sao là người gọi). |
| PRJ-R17 | khớp: `api/archive.spec.ts:26` (api-37, ẩn khỏi danh sách mặc định); `:39-46` (api-38, vẫn đọc được); `:57-62,73-78,89-94,105-110,121-128` (api-39..43, ghi task bị từ chối); `:139-144` (api-44, sửa project bị từ chối); `ui/lifecycle.spec.ts:31,33` (ui-11, ẩn khỏi sidebar và trang `/projects`); `:47` (ui-12, task vẫn xem được). **không căn cứ**: `ui/lifecycle.spec.ts:49` (ui-12) đòi ô `Add a task…` có số lượng 0. Q-13 ghi rõ chưa có kỳ vọng UI phải ẩn hay khóa nút nào. "Chỉ đọc" vẫn đúng nếu ô còn đó nhưng bị khóa hoặc server từ chối. Test khác kiểm đúng nên trạng thái là Mâu thuẫn. |
| PRJ-R05 | khớp: `api/create.spec.ts:65,69` (api-03, 1 ký tự); `:79,83` (api-04, 250); `:95,97` (api-05, rỗng); `:109,111` (api-06, 251); `:132,135` (api-08, PATCH 251); `ui/create-edit.spec.ts:48,51` (ui-02). |
| PRJ-R23 | khớp: `api/delete.spec.ts:15,20` (api-49, project và con); `:38,43,46,49` (api-50, task, kể cả task của con); `:66,69` (api-51, view và bucket không trả 2xx, đúng KB-P17); `ui/lifecycle.spec.ts:91,96,103,105` (ui-14). |
| PRJ-R16 | khớp: `api/hierarchy.spec.ts:118,120` (api-23); `api/delete.spec.ts:15,17,20,22` (api-49); `ui/lifecycle.spec.ts:91,93` (ui-14, DP2). **lỏng**: `api/delete.spec.ts:114` (api-54) và `ui/lifecycle.spec.ts:88` (ui-14, DP1) chỉ đòi 404, không đòi 3001. |

### Bộ Y

| Quy tắc | Assertion (file:dòng) và nhãn |
|---|---|
| PRJ-R06 | khớp: `api/projects-create.spec.ts:106,114` (api-05); `:124,128` (api-06); `ui/project-edit.spec.ts:69` (ui-02, chỉ bấm Save nếu nút cho bấm). |
| PRJ-R09 | khớp: `api/projects-create.spec.ts:195-202` (api-09, người dùng khác); `:216-223` (api-10, PATCH). |
| PRJ-R21 | khớp: `api/projects-archive.spec.ts:164,166,171` (api-29); `:188,190,195` (api-30). `:157-160,181-184` là chuẩn bị. |
| PRJ-R18 | khớp: `api/projects-archive.spec.ts:136,141,145,148` (api-28); `ui/project-lifecycle.spec.ts:87,91,97,99` (ui-07, từ menu Un-Archive). |
| PRJ-R14 | khớp: `api/projects-hierarchy.spec.ts:81,83,88` (api-15). |
| PRJ-R02 | khớp: `api/projects-create.spec.ts:26` (api-01); `ui/project-edit.spec.ts:41` (ui-01); `api/projects-duplicate.spec.ts:145` (api-41, owner bản sao là reader). |
| PRJ-R17 | khớp: `api/projects-archive.spec.ts:24,33,36` (api-25); `:56-103` (api-26, ghi task bị từ chối, dữ liệu không đổi); `:116-123` (api-27); `ui/project-lifecycle.spec.ts:43` (ui-05, rời sidebar); `:56,70` (ui-06, vẫn xem được, không thêm được task, kiểm bằng GET); `:91` (ui-07). Không có trái hay không căn cứ. |
| PRJ-R05 | khớp: `api/projects-create.spec.ts:74,77,83-93` (api-04); `:106,109,114` (api-05); `:124,128,132,136` (api-06). |
| PRJ-R23 | khớp: `api/projects-delete.spec.ts:128,133,138` (api-35, con và cháu); `:144,147,150` (view, bucket, view của con); `:167,172,177,182` (api-36, task); `:103` (api-34); `ui/project-lifecycle.spec.ts:119,125,127,131,136` (ui-08). |
| PRJ-R16 | khớp: `api/projects-hierarchy.spec.ts:135,137` (api-18); `api/projects-delete.spec.ts:103,105` (api-34); `:128-140` (api-35); `ui/project-lifecycle.spec.ts:131-138` (ui-08; `:119` chỉ chờ 404 nhưng `:133` kiểm đủ mã). |

#### 3. Mẫu test

| Bộ | Test | Có kỳ vọng trái hoặc không căn cứ | Ghi chú |
|---|---|---|---|
| X | 001-ui-16 (`ui/lifecycle.spec.ts:138-173`) | không | `:167,172` khớp PRJ-R29 và KB-P32; `:169` khớp schema `is_favorite`. `:143,157,159,161` là chuẩn bị. Xem diễn giải 1 về `:161`. |
| X | 001-api-18 (`api/hierarchy.spec.ts:36-50`) | không | `:43,46,49` khớp PRJ-R03 và quy ước "bị từ chối". |
| X | 001-api-46 (`api/archive.spec.ts:169-180`) | không | `:176,179` khớp PRJ-R25. |
| Y | 001-api-13 (`api/projects-hierarchy.spec.ts:40-58`) | không | `:47,52,57` khớp PRJ-R03; `:50,55` khớp projects-list 200. |
| Y | 001-api-11 (`api/projects-create.spec.ts:226-245`) | không | `:232,236,240,244` khớp PRJ-R10 và quy ước biên (không assert mã lỗi). |
| Y | 001-api-40 (`api/projects-duplicate.spec.ts:100-131`) | không | `:109,113` khớp 201; `:120,122` (gửi `duplicate_shares:false`) và `:128,130` (true, giữ đúng quyền 1 và 0) khớp projects-duplicate và schema ProjectDuplicate. |

#### 4. Chỗ phải tự diễn giải

1. **Kiểm trạng thái ban đầu là "chuẩn bị".** X ui-16 `ui/lifecycle.spec.ts:161` đòi trước khi đánh dấu, project mới nằm dưới DP1. Không nguồn nào nêu thứ tự sidebar. Tôi coi đây là xác nhận trạng thái dựng sẵn, không tính; cùng cách với Y `ui/project-favorite.spec.ts:25`. Nếu tính là kỳ vọng thì nó "không căn cứ" và mẫu X ui-16 đổi thành "có".
2. **Ô thêm task trên project lưu trữ.** Đòi ô vắng mặt (X ui-12 `:49`) là chặt hơn nguồn, nên "không căn cứ". Đây là assertion duy nhất làm X PRJ-R17 thành Mâu thuẫn. Cách của Y ui-06 (thử nhập nếu được, rồi kiểm dữ liệu) được tính "khớp".
3. **"Main working views" (PRJ-R17).** Tính sidebar, trang `/projects` và danh sách API mặc định (kèm PRJ-R20). Trang `/projects` là suy diễn, KB-P29 chỉ nêu sidebar. Nếu đổi nhãn `ui/lifecycle.spec.ts:33`, trạng thái X PRJ-R17 vẫn là Mâu thuẫn.
4. **"Chỉ đọc" gồm cả hai vế:** vẫn đọc được và ghi bị từ chối. Assertion gắn PRJ-R19 (3008) cũng được tính cho PRJ-R17.
5. **PRJ-R23 áp đệ quy cho project cháu** (Y api-35 `:136-140`). Nguồn chỉ ghi "child projects"; tôi coi xóa project con kéo theo con của nó là suy ra được. Nếu chấm là "không căn cứ" thì Y PRJ-R23 thành Mâu thuẫn.
6. **View và bucket sau khi xóa:** GET không trả 2xx tính là "khớp" theo KB-P17, dù cách này không tách được "bucket đã xóa" khỏi "project cha đã mất". Áp như nhau cho hai bộ.
7. **PRJ-R16 với project đã xóa:** coi là "không tồn tại". Chỉ đòi 404 mà không đòi 3001, và không chỗ nào trong test kiểm đủ cho đúng project đó, là "lỏng".
8. **Cột "lỏng" (`loose` trong JSON)** là true khi quy tắc có ít nhất một assertion lỏng trong bộ, không phụ thuộc trạng thái.
9. **PRJ-R18:** bỏ lưu trữ qua API cũng tính (AC8), ngoài đường menu trên UI.
10. **UI không có status HTTP:** với PRJ-R06, kiểm dữ liệu không đổi là đủ. Tôi không chấm độ chắc của thao tác: X ui-03 bấm Enter rồi chuyển trang ngay; Y ui-02 chỉ bấm Save nếu nút cho bấm, nên có thể không có lần gửi nào.
11. **PRJ-R02:** assertion project hiện ở sidebar (X ui-01 `:34`, Y ui-01 `:26`) không kiểm owner nên không tính là bằng chứng. Owner của bản sao được tính là bằng chứng phụ.
12. **Helper không được đọc:** giả định `userOf('owner').username` là `qa_owner` và `seedApp()` dựng đúng dữ liệu seed của wiki.
