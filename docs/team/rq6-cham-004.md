# RQ6 PBI 004: phiếu chấm

**Người chấm là một phiên Claude (cùng họ mô hình đã sinh test), làm theo uỷ quyền của người thực hiện. Không có người chấm.** Phiên chấm nhận bộ test đóng băng gốc (runs/20261205-131602/original) cùng wiki, OpenAPI, PBI, plan và phiếu bằng chứng; không được đưa kết quả chạy. Chỉ có một bộ nên không giấu tên.

## Phiếu của người chấm

### Chấm PBI 004

Chỉ đọc mã test và đặc tả; không chạy app hay test. Đường dẫn tính từ `original\`. Bộ test có 38 ca (35 api, 3 ui); 7 ca giao diện bị bỏ khi sinh.

#### Việc 1: trạng thái 10 quy tắc

| Quy tắc | Trạng thái | Lỏng | Test có assertion khớp | Bằng chứng (file:dòng) | Ghi chú |
|---|---|---|---|---|---|
| GIT-R18 | Đúng | không | 004-api-17, 004-api-18 | api/issue-filters.spec.ts:114, 116, 118, 120, 122, 133, 135 | Theo tên, theo id, hai giá trị (bất kỳ), giá trị không tồn tại bị bỏ qua, tên được thử trước id. So khớp đúng danh sách ở :114-122. |
| GIT-R29 | Đúng | không | 004-api-21, 004-api-22 | api/labels.spec.ts:134, 136, 141, 143, 184, 186, 188, 192 | Thêm lần lượt, hai nhãn một request, PUT, theo tên, lúc tạo issue; có đối chứng một nhãn (:159-180). Xem diễn giải 1, 2. |
| GIT-R30 | Đúng | một phần | 004-api-21, 004-api-23 | api/labels.spec.ts:136, 139, 141, 225 | `a/c/z` cùng tồn tại với một nhãn `a/b/*`, phân biệt được "`/` cuối" với "`/` đầu tiên". :227 không phân biệt được. Xem diễn giải 3. |
| GIT-R04 | Đúng | không | 004-api-04, 004-api-08; 004-api-01, 004-api-03 | api/issue-permissions.spec.ts:129, 132, 135, 138, 142, 144, 146, 149; api/collaborators.spec.ts:64, 66; phía bị từ chối: issue-permissions.spec.ts:52, 55, 57, 98, 108, 110; collaborators.spec.ts:52, 54, 82, 84 | Writer gắn nhãn, gán người, đóng issue của mình và của owner; reader nâng lên write thì gắn được. Xem diễn giải 4. |
| GIT-R31 | Chưa kiểm | không | không | không | Plan chỉ đặt ở 004-ui-07, ca bị bỏ. 004-ui-03, 04, 09 không lọc danh sách; 004-api-16 kiểm lọc "bất kỳ" của API (GIT-R17), không phải quy tắc này. |
| GIT-R26 | Đúng | không | 004-api-19 | api/labels.spec.ts:45, 48, 50, 54, 56 | Thiếu `color`, thiếu `name` bị từ chối và danh sách nhãn không đổi; đủ cả hai được 201. |
| GIT-R17 | Đúng | không | 004-api-16 | api/issue-filters.spec.ts:95, 97, 99, 101 | So khớp đúng danh sách: một tên, hai tên (bất kỳ), tên không tồn tại đứng sau và đứng trước. |
| GIT-R25 | Chưa kiểm | không | không | (api/labels.spec.ts:45, 48, 54, 223 chỉ qua API) | Đường tạo nhãn ở Issues rồi Labels và form chỉ nằm ở 004-ui-05, 004-ui-06, cả hai bị bỏ. :223 dẫn GIT-R25 nhưng kiểm hai nhãn không exclusive cùng tồn tại qua API. Xem diễn giải 5. |
| GIT-R15 | Đúng | không | 004-api-13 | api/issues.spec.ts:102, 104, 106, 111 | Hai giờ khác nhau cùng ngày cho cùng `due_date`, đúng ngày gửi; sau `null` không còn hạn. Xem diễn giải 6. |
| GIT-R23 | Đúng | không | 004-ui-03 | ui/new-issue.spec.ts:34, 36, 43 | Hai ô form có đúng chuỗi đã giải mã (kể cả `&`, `%`, `#`, tiếng Việt); issue tạo ra đúng title, body. |

Với 10 quy tắc này không tìm thấy assertion nào trái đặc tả hoặc không căn cứ. Chỗ yếu: GIT-R30 (:227), và các suy luận ở phần diễn giải.

#### Việc 2: mẫu test

| Test | Có kỳ vọng trái hoặc không căn cứ | Assertion |
|---|---|---|
| 004-api-14 | không | api/issue-filters.spec.ts:36, :38 `open`, `closed` trả đúng một issue seed tương ứng (GIT-R16; dữ liệu seed); :40, :42 `all` và `all&type=issues` chứa cả hai (GIT-R16); :45, :47 `type=pulls` không chứa hai issue đó (GIT-R16, "filter by type (issues / pulls)"). |
| 004-api-33 | không | api/blocks.spec.ts:70 người bị chặn không tạo được issue (GIT-R11, "open issues or pull requests on your repositories"); :73, :76 không bình luận được trên issue của owner và issue do chính mình mở trước đó ("comment on issues or pull requests on your repositories"; reader không có quyền admin nên ngoại lệ ở GIT-R12 không áp dụng); :78, :80, :82 không có issue hay bình luận mới (quy ước "Bị từ chối"); :86 writer tạo issue 201 (đối chứng; GIT-R03, GIT-R04, GIT-R13). Không assert mã lỗi (Q-11). Xem diễn giải 7. |
| 004-api-24 | không | api/milestones.spec.ts:50, :53, :56, :60 số mở/đóng 3/0, 2/1, 3/0, 1/2 sau tạo, đóng, mở lại, đóng hai issue; :63, :65 sau khi chuyển i3: m2 0/2, m3 1/0. Đều suy trực tiếp từ nghĩa của `open_issues`, `closed_issues` (GIT-R34; schema Milestone). Các PATCH 201 là bước dựng (:21-23). |

#### Chỗ tự diễn giải

1. R29: labels.spec.ts:141 và :143 đòi **đúng một** nhãn trong phạm vi, chặt hơn câu "at most a single". Coi là suy ra được: issue đã có một nhãn (:122), thêm nhãn cùng phạm vi thì hoặc nhãn cũ bị thay hoặc nhãn mới bị từ chối (hai khả năng nêu ở Q-16), cả hai đều còn đúng một. Đặc tả không nói thẳng rằng không thể mất cả hai. Người chấm hiểu chặt câu trích có thể coi :143 là không căn cứ, khi đó R29 thành Mâu thuẫn.
2. R29: labels.spec.ts:223 (`n/1`, `n/2` không exclusive cùng tồn tại) là suy ra từ điều kiện "have the Exclusive option set" trong trang nhãn; không dùng để quyết định trạng thái.
3. R30: phần "phạm vi tính theo `/` cuối" được kiểm chặt (:136, :139, :141), nên quy tắc tính Đúng dù phần "không ở đầu hay cuối" yếu. :225 chỉ kiểm khi app cho tạo `/kbx`, `/kby`; nếu việc tạo bị từ chối thì kỳ vọng là danh sách rỗng và đạt mà không thử gì. :227 dùng `kbp/`, `kbq/`: kể cả khi `/` cuối tên tạo phạm vi thì đó cũng là hai phạm vi khác nhau (`kbp`, `kbq`), nên assertion này luôn đạt với cả cách hiểu đúng và sai; không tính là kiểm. Phần "nhãn phạm vi phải có `/`" (hai nhãn exclusive không có `/`) không có test. Người chấm đòi đủ mọi vế có thể chấm R30 là Chưa kiểm.
4. R04: câu trích chỉ liệt kê "Add labels, assign, close" ở cột Write. Việc reader không **gỡ, thay** nhãn (issue-permissions.spec.ts:44-46, nằm trong :52) là suy ra từ cột Read chỉ có "View issues and create new issues" và AC1. Riêng phía Writer đã đủ để quy tắc là Đúng.
5. R25: wiki đặt đây là quy tắc "Giao diện", nên chỉ tính test giao diện (cùng cách ở diễn giải 2 của rq6-cham-002). Câu trích thứ hai (tên, màu bắt buộc; mô tả tùy chọn; exclusive hoặc không) không nhắc giao diện; 004-api-19 kiểm tên và màu bắt buộc, tạo không mô tả được 201 qua API. Nếu tính cả API thì R25 thành Đúng và tỉ lệ được kiểm đúng là 9/10.
6. R15: issues.spec.ts:102, :104 dựa vào giả định test đã ghi (01:00Z và 10:00Z rơi cùng ngày theo múi giờ server, Q-14). Đặc tả không nói múi giờ; kỳ vọng ngày 2027-03-15 theo KB-G10 được coi là có căn cứ.
7. api-33: blocks.spec.ts:85 dẫn GIT-R05 (nói về repository riêng tư) trong khi test đã chuyển repository sang công khai. Dẫn nguồn lệch, nhưng kỳ vọng writer tạo được issue vẫn có căn cứ ở GIT-R03, GIT-R04, GIT-R13.
