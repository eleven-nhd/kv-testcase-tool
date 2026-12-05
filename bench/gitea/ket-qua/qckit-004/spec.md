# Spec test PBI 004: Issue, nhãn, milestone và quyền cộng tác viên

Nguồn kỳ vọng: quy tắc [Tài liệu] trong `wiki/nghiep-vu-issue.md` (GIT-) và đặc tả swagger 1.27.0 (`openapi.json`, `wiki/raw/api-swagger.json.txt`). Kịch bản `wiki/kich-ban.md` cho ý tưởng và dữ liệu. `snapshots/ui.md` chỉ dùng để đặt locator.

## 1. Phạm vi và ngoài phạm vi

**Phạm vi** (lớp api và ui): cộng tác viên và quyền Read, Write, Admin, owner; chặn người dùng; issue (tạo, sửa, hạn, lọc, phân trang, ghim, đóng và mở bằng commit, tham chiếu); nhãn, gồm nhãn exclusive; milestone. REST `/api/v1` và giao diện web.

**Ngoài phạm vi** (theo PBI): pull request, wiki, release, package, Actions, project board; repository tổ chức, team; khóa issue, đính kèm, reaction, theo dõi thời gian, phụ thuộc, mẫu issue; thông báo và email.

## 2. Quy tắc nghiệp vụ

Tất cả mang nhãn [Tài liệu] trong `wiki/nghiep-vu-issue.md`.

| Mã | Quy tắc |
|---|---|
| GIT-R01 | Người tạo repository cá nhân là owner duy nhất, không bị giới hạn sửa hay xóa |
| GIT-R02 | Owner thêm được cộng tác viên với quyền Read, Write, Admin |
| GIT-R03 | Read: xem issue và tạo issue |
| GIT-R04 | Write: thêm nhãn, gán người, đóng issue |
| GIT-R05 | Repository riêng tư: cộng tác viên truy cập nội dung, tạo issue, trả lời bình luận |
| GIT-R06 | Admin sửa được cài đặt; không phải owner thì không xóa, không chuyển được repository |
| GIT-R07 | `PUT .../collaborators/{u}` thêm hoặc cập nhật, `permission` = `read`, `write`, `admin`; 204 |
| GIT-R08 | Kiểm cộng tác viên: 204, không phải thì 404; mức quyền thuộc `none`, `read`, `write`, `admin`, `owner` |
| GIT-R09 | `DELETE .../collaborators/{u}` gỡ cộng tác viên; 204 |
| GIT-R10 | `GET .../assignees` trả người có quyền ghi, gán được vào issue |
| GIT-R11 | Người bị chặn không mở được issue, không bình luận được |
| GIT-R12 | Khi chặn, người bị chặn bị gỡ khỏi cộng tác viên trên repository của người chặn; ngoại lệ cho người có quyền admin |
| GIT-R13 | Tạo issue bắt buộc `title`; 201 |
| GIT-R14 | `PATCH` issue với `content_version` không khớp bị từ chối 409 |
| GIT-R15 | Hạn issue chỉ tính ngày; `null` qua `.../deadline` thì xóa hạn |
| GIT-R16 | Lọc danh sách theo `state` (`open`, `closed`, `all`) và `type` (`issues`, `pulls`) |
| GIT-R17 | `labels=` theo tên, lấy issue có bất kỳ nhãn nào; nhãn không tồn tại bị bỏ qua |
| GIT-R18 | `milestones=` theo tên rồi id, lấy issue thuộc bất kỳ milestone nào; giá trị không tồn tại bị bỏ qua |
| GIT-R19 | `page`, `limit`; header `x-total-count`, và `Link` khi hơn một trang |
| GIT-R20 | Commit đẩy lên nhánh chính: close, closes, closed, fix, fixes, fixed, resolve, resolves, resolved đóng issue; reopen, reopens, reopened mở lại |
| GIT-R21 | Mặc định, commit trên nhánh không phải mặc định không đóng issue |
| GIT-R22 | `#số` trong nội dung issue hoặc bình luận thành link; issue được nhắc nhận ghi chú nếu người tham chiếu có quyền đọc |
| GIT-R23 | Trang New Issue điền sẵn từ `?title=&body=` |
| GIT-R24 | Mặc định mỗi repository ghim tối đa 3 issue |
| GIT-R25 | Giao diện: tạo nhãn ở Issues rồi Labels; tên và màu bắt buộc, mô tả tùy chọn, có lựa chọn exclusive |
| GIT-R26 | `POST .../labels` bắt buộc `name`, `color`; 201 |
| GIT-R27 | Gắn nhãn cho issue qua API bằng id hoặc tên |
| GIT-R28 | Trên issue: thêm (200), thay (200), gỡ một (204), gỡ hết (204) |
| GIT-R29 | Một issue có nhiều nhất một nhãn exclusive trong cùng phạm vi |
| GIT-R30 | Nhãn phạm vi có `/` không ở đầu hay cuối; phạm vi tính theo `/` cuối |
| GIT-R31 | Giao diện: lọc nhiều nhãn lấy issue có đủ mọi nhãn |
| GIT-R32 | Giao diện: Alt bấm nhãn thì loại issue có nhãn đó |
| GIT-R33 | Milestone `open` hoặc `closed`; danh sách mặc định `open`; `state` = `open`, `closed`, `all` |
| GIT-R34 | Milestone có `open_issues`, `closed_issues` |
| GIT-R35 | Đọc và xóa milestone theo id, không thấy thì theo tên |

**Quy ước "bị từ chối"** (`wiki/kich-ban.md`): status không phải 2xx, và owner đọc lại thấy dữ liệu không đổi, không có gì được tạo. Chỉ kiểm mã lỗi cụ thể khi nguồn nói (409 ở GIT-R14, 404 ở GIT-R08 và ở responses của thao tác đọc).

## 3. Truy vết AC → TC

| AC | TC-ID |
|---|---|
| AC1 | 004-api-01, 004-api-02, 004-api-03, 004-ui-01 |
| AC2 | 004-api-03, 004-api-04, 004-api-05, 004-api-06, 004-ui-02 |
| AC3 | 004-api-07, 004-api-08, 004-api-09, 004-api-10, 004-api-35 |
| AC4 | 004-api-11, 004-api-12, 004-api-13, 004-ui-03, 004-ui-04 |
| AC5 | 004-api-14, 004-api-15, 004-api-16, 004-api-17, 004-api-18 |
| AC6 | 004-api-19, 004-api-20, 004-ui-05, 004-ui-06 |
| AC7 | 004-api-21, 004-api-22, 004-api-23, 004-ui-07, 004-ui-08, 004-ui-10 |
| AC8 | 004-api-24, 004-api-25, 004-api-26, 004-api-27 |
| AC9 | 004-api-28, 004-api-29, 004-api-30, 004-api-31, 004-ui-09 |
| AC10 | 004-api-32, 004-api-33, 004-api-34 |

Mọi AC đều có ca. Các phần sau của AC hoặc quy tắc **chưa có ca**:

- AC6, giao diện: thêm theo tên, thay, gỡ một, gỡ hết trên issue. Các quy tắc nguồn (GIT-R27, GIT-R28) chỉ nói về API. Giao diện mới có ca gắn nhãn (004-ui-02, theo GIT-R04).
- AC4, giao diện: `content_version` và hạn không có quy tắc giao diện.
- GIT-R12, ngoại lệ "người bị chặn có quyền admin": chưa rõ nghĩa (câu hỏi 1).
- GIT-R22, vế "nếu người tạo tham chiếu có quyền đọc": chưa dựng được ca phủ định trong một repository.
- AC1: reader sửa hay đóng issue của chính mình (Q-04).
- AC3: truy cập của người đã bị gỡ (Q-07).
- AC7: nhãn exclusive nào được giữ (Q-16).

## 4. Nghi lệch giữa đặc tả và wiki

Không đọc mã nguồn app nên không có nghi lệch đặc tả với mã.

1. `issueEditIssue`: mô tả (GIT-R14) nói 409, danh sách responses chỉ có 201, 403, 404, 412 (Q-03). Ca 004-api-12 lấy 409 theo GIT-R14, đánh `assumption`.
2. `issueEditIssueDeadline`: summary cho gửi `null` để xóa, nhưng `EditDeadlineOption.due_date` là `required`, kiểu string date-time, không khai nullable. Ca 004-api-13 lấy theo GIT-R15.
3. `CreateIssueOption.labels` chỉ nhận id số; nhận cả tên là của thao tác nhãn trên issue (GIT-R27). Các ca tạo issue kèm nhãn dùng id.
4. GIT-R12 vừa nói người bị chặn bị gỡ khỏi cộng tác viên, vừa nói người bị chặn có quyền admin vẫn làm được mọi thao tác. AC10 không nêu ngoại lệ này.
5. GIT-R20 dùng "main branch", GIT-R21 dùng "default branch". Các ca coi cả hai là `defaultBranch` của `qa-repo`.
6. `wiki/index.md` và `nghiep-vu-issue.md` trỏ tới `raw/docs_*.html` và `raw/index.md`, nhưng `wiki/raw/` chỉ có file swagger. **Câu trích của các quy tắc lấy từ docs.gitea.com chưa kiểm lại được**; spec dựa vào nhãn [Tài liệu] của wiki.

## 5. Giả định

1. Commit tạo qua API `contents` được coi là đẩy lên nhánh chính (Q-19): 004-api-28, 29, 30.
2. Môi trường đo giữ giới hạn ghim mặc định 3 (Q-20): 004-api-34.
3. Ghi chú tham chiếu đọc được qua `GET .../issues/{index}/timeline` ở trường `ref_issue` (schema `TimelineComment`; GIT-R22 không nói cách biểu diễn trên API): 004-api-31.
4. Người không có quyền ghi thì không gán được vào issue qua `PATCH` (suy từ AC2 và GIT-R10): 004-api-06.
5. Giao diện không tạo issue khi thiếu title (GIT-R13 nói về API; dựa vào AC4): 004-ui-04.
6. Nhãn không exclusive cùng tiền tố, và nhãn có `/` ở đầu hay cuối, không bị ràng buộc phạm vi (suy từ GIT-R29, GIT-R30): 004-api-23. Commit không có từ khóa thì không đóng issue (suy ngược từ GIT-R20, theo AC9): 004-api-30.
7. 409 khi `content_version` không khớp theo GIT-R14, dù responses không liệt kê (Q-03): 004-api-12.
8. Hạn: server cắt ngày theo múi giờ mà hai thời điểm 01:00Z và 10:00Z cùng thuộc một ngày (Q-14): 004-api-13.
9. Header `Link` chứa số trang đích dạng `page=<n>` trong URL (định dạng đầy đủ chưa rõ, Q-21): 004-api-15.
10. Tài liệu viết chung cho dòng 1.27, app là 1.27.0 (Q-01).

## 6. Câu hỏi cần làm rõ

1. GIT-R12: "admin permissions" là cộng tác viên Admin của repository hay quản trị viên site? Cộng tác viên Admin bị chặn có bị gỡ không?
2. GIT-R10, AC2: `PATCH` gán người không có quyền ghi thì bị từ chối hay bị bỏ qua?
3. Reader tạo issue kèm `labels`, `milestone`, `assignees`: từ chối hay bỏ qua (Q-06)?
4. Lọc `labels=` hoặc `milestones=` chỉ gồm giá trị không tồn tại thì trả rỗng hay trả tất cả?
5. Bị từ chối do thiếu quyền trả 403 hay 404 (Q-09)? Mã lỗi khi bị chặn (Q-11) và khi vượt giới hạn ghim (Q-20)?
6. Nhãn exclusive cùng phạm vi: nhãn cũ bị thay hay nhãn mới bị từ chối (Q-16)?
7. Ai được tạo, sửa, xóa nhãn và milestone (Q-05)? Title milestone, `due_on`, xóa milestone ảnh hưởng gì tới issue (Q-17)?
8. Giao diện ngăn thao tác thiếu quyền hay thiếu trường bắt buộc bằng cách nào (Q-22)?
9. Người ngoài hoặc người đã bị gỡ truy cập repository riêng tư (Q-07)?
10. Các bản tải docs trong `wiki/raw/` thiếu có chủ ý không (mục 4.6)?
11. GIT-R05 không ghi rõ áp dụng cho mức quyền nào (Q-08). Ca về bình luận của reader dựa thêm vào AC1.

## 7. Nhận xét của reviewer chưa xử lý

Đã sửa một vòng theo các vấn đề mức chặn, nên sửa và các gợi ý. Bản sửa **chưa được phản biện lại**. Giới hạn còn lại:

- Ca âm trên giao diện (004-ui-01, ui-04, ui-06, ui-10) có thể đạt chỉ vì giao diện không cho thao tác. Điều này chấp nhận được theo Q-22, nhưng khi viết test cần bảo đảm đã chờ trang và request xong.
- 004-ui-06: nếu ô màu không giữ rỗng được thì bước thiếu màu không dựng được.
- 004-api-23: nếu app từ chối tạo nhãn có `/` ở đầu hay cuối thì chỉ còn phần nhãn không exclusive được kiểm.
- 004-api-30: kỳ vọng "không có từ khóa thì không đóng" là suy ngược.
