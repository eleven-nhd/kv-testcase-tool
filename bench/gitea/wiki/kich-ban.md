# Kịch bản Given/When/Then

[Mục lục](index.md) · [Nghiệp vụ](nghiep-vu-issue.md) · [Dữ liệu](chay-va-du-lieu.md) · [Chưa rõ](chua-ro.md)

**Then** chỉ lấy từ quy tắc [Tài liệu] (mã trong ngoặc vuông) hoặc đặc tả [raw/api-swagger.json.txt](raw/api-swagger.json.txt) (tên operationId, schema). "Chưa có kỳ vọng": không assert phần đó.

## Quy ước

- Given mặc định: reset + seed theo [chay-va-du-lieu.md](chay-va-du-lieu.md). `owner`, `writer`, `reader` = qa_owner, qa_writer, qa_reader. `{r}` = `/repos/qa_owner/qa-repo`, `{open}` = `issueOpenNumber`, `{closed}` = `issueClosedNumber`. Id lấy từ response hoặc giá trị đã lưu.
- [api]: gọi dưới `/api/v1`, đăng nhập theo `auth.login` của config. [ui]: thao tác trên giao diện, kiểm lại bằng GET.
- Mã thành công lấy theo responses của operationId (tạo issue, nhãn, milestone, bình luận 201; sửa issue 201; đọc 200; thêm, thay nhãn trên issue 200; gỡ nhãn, cộng tác viên, ghim 204).
- **Bị từ chối** = status không phải 2xx và owner đọc lại thấy dữ liệu không đổi, không có gì được tạo. Mã lỗi cụ thể chỉ assert khi Then ghi (Q-09).

## Quyền và cộng tác viên

- **KB-G01** [api] Mức quyền dựng sẵn. When owner `GET {r}/collaborators/qa_writer`, `.../qa_reader`; rồi `.../{tên}/permission` cho qa_writer, qa_reader, qa_owner.
  - Then hai lần đầu 204 [GIT-R08, repoCheckCollaborator]; `permission` lần lượt `write`, `read`, `owner` [GIT-R08].
- **KB-G02** [api] Nâng quyền rồi gỡ. Given issue mới `KB G02` do owner tạo. When reader `POST {r}/issues/{n}/labels` `{"labels":[labelId]}`; owner `PUT {r}/collaborators/qa_reader` `{"permission":"write"}`; reader làm lại; owner `DELETE {r}/collaborators/qa_reader`; owner kiểm lại cộng tác viên.
  - Then lần gắn đầu bị từ chối [GIT-R03, GIT-R04]; PUT 204 [GIT-R07]; lần hai 200 và issue có `qa-bug` [GIT-R04, GIT-R27]; DELETE 204 [GIT-R09]; kiểm cộng tác viên 404 [GIT-R08]. Truy cập của reader sau khi bị gỡ: chưa có kỳ vọng (Q-07).
- **KB-G03** [api] Admin và quyền của người không phải owner. When writer `DELETE {r}`; owner `PUT {r}/collaborators/qa_reader` `{"permission":"admin"}`; reader `PATCH {r}` `{"description":"KB G03"}`; reader `DELETE {r}`; owner `DELETE {r}`.
  - Then writer xóa bị từ chối [GIT-R06]; sau khi lên admin reader sửa được, đọc lại thấy mô tả mới [GIT-R06, repoEdit]; reader xóa bị từ chối [GIT-R06]; owner xóa được [GIT-R01, repoDelete].
- **KB-G04** [api] Người gán được. When owner `GET {r}/assignees`.
  - Then 200; có qa_writer, không có qa_reader [GIT-R10]. Việc owner có trong danh sách: có quyền ghi nên có [GIT-R01, GIT-R10].
- **KB-G05** [api] Reader tạo và bình luận. When reader `POST {r}/issues` `{"title":"KB G05"}`; `POST {r}/issues/{open}/comments` `{"body":"KB binh luan"}`.
  - Then cả hai 201 [GIT-R03, GIT-R05, GIT-R13]; owner đọc lại thấy issue mở, tác giả qa_reader, và bình luận.
- **KB-G06** [api] Reader bị hạn chế. When reader thêm nhãn mới của owner vào `{open}`, `PUT` `{"labels":[]}`, `DELETE {r}/issues/{open}/labels`, `PATCH {r}/issues/{open}` `{"state":"closed"}`.
  - Then cả bốn bị từ chối; `{open}` vẫn mở, vẫn chỉ có `qa-bug` [GIT-R03, GIT-R04].
- **KB-G07** [api] Writer thao tác. When writer tạo issue `KB G07`; `POST .../labels` `{"labels":[labelId]}`; `PATCH` `{"assignees":["qa_writer"]}`; `PATCH` `{"state":"closed"}`.
  - Then nhãn thêm được (200) [GIT-R04, GIT-R28]; sửa 201, issue có người gán qa_writer và `state` `closed` [GIT-R04, GIT-R10, issueEditIssue].

## Issue

- **KB-G08** [api] Title bắt buộc. When owner `POST {r}/issues` `{"body":"khong co title"}`; rồi `{"title":"KB G08"}`.
  - Then lần đầu bị từ chối, số issue không tăng; lần hai 201, `state` `open` [GIT-R13]. Title rỗng hoặc khoảng trắng: chưa có kỳ vọng (Q-12).
- **KB-G09** [api] Khóa lạc quan. Given issue mới có body, đọc `content_version` = v. When `PATCH` `{"body":"lan 1","content_version":v}`; rồi `PATCH` `{"body":"lan 2","content_version":v}`.
  - Then lần đầu 201; lần hai 409 và body vẫn là "lan 1" [GIT-R14] (Q-03).
- **KB-G10** [api] Hạn. When owner `POST {r}/issues/{open}/deadline` `{"due_date":"2027-03-15T12:34:56Z"}`; GET; rồi `{"due_date":null}`; GET.
  - Then 201 (issueEditIssueDeadline); `due_date` thuộc ngày 2027-03-15 [GIT-R15]; sau `null` issue không còn hạn [GIT-R15]. Giờ cụ thể: chưa có kỳ vọng (Q-14).
- **KB-G11** [api] Lọc trạng thái và phân trang. When `GET {r}/issues?state=open`, `closed`, `all`; `GET {r}/issues?state=all&limit=1&page=1`.
  - Then open chỉ có "QA issue open", closed chỉ có "QA issue closed", all có cả hai [GIT-R16]; lần phân trang trả 1 mục, `x-total-count` = 2, có header `Link` [GIT-R19].
- **KB-G12** [api] Lọc nhãn. Given nhãn mới `kb-feat`, issue `KB feat` chỉ gắn `kb-feat`. When `GET {r}/issues?labels=qa-bug`; `labels=qa-bug,kb-feat`; `labels=qa-bug,kb-khong-co`.
  - Then lần 1 chỉ có "QA issue open"; lần 2 có cả hai issue; lần 3 như lần 1 [GIT-R17]. Chỉ gửi nhãn không tồn tại: chưa có kỳ vọng.
- **KB-G13** [api] Lọc milestone. When `GET {r}/issues?milestones=qa-m1`; `milestones={milestoneId}`; `milestones=qa-m1,kb-khong-co`.
  - Then cả ba trả "QA issue open", không có issue không milestone [GIT-R18].

## Nhãn

- **KB-G14** [api] Tạo nhãn. When owner `POST {r}/labels` thiếu `color`; thiếu `name`; đủ `{"name":"kb-new","color":"#00aabb"}`.
  - Then hai lần đầu bị từ chối; lần ba 201, danh sách nhãn có `kb-new` [GIT-R26].
- **KB-G15** [api] Thao tác nhãn trên issue. Given nhãn `kb-a`, `kb-b`; issue mới. When `POST .../labels` `{"labels":[idA]}`; `POST` `{"labels":["kb-b"]}`; `DELETE .../labels/{idA}`; `PUT` `{"labels":[idA]}`; `DELETE .../labels`.
  - Then sau từng bước, issue có: {a}; {a,b}; {b}; {a}; rỗng. Mã 200, 200, 204, 200, 204 [GIT-R27, GIT-R28].
- **KB-G16** [api] Nhãn phạm vi. Given nhãn exclusive `kind/bug`, `kind/feat`, `a/b/x`, `a/b/y`, `a/c/z`; issue mới. When lần lượt thêm từng nhãn bằng `POST .../labels`.
  - Then issue không bao giờ có cả `kind/bug` và `kind/feat`, hay cả `a/b/x` và `a/b/y` [GIT-R29, GIT-R30]; `a/c/z` (phạm vi `a/c`) tồn tại cùng một nhãn `a/b/*` [GIT-R30]. Nhãn nào được giữ: chưa có kỳ vọng (Q-16).

## Milestone

- **KB-G17** [api] Trạng thái, số đếm, tên. Given milestone mới `KB m2`; gắn một issue mới vào đó. When GET milestone; đóng issue; GET lại; `PATCH` milestone `{"state":"closed"}`; `GET {r}/milestones` không tham số, `?state=closed`, `?state=all`; `GET {r}/milestones/KB%20m2`.
  - Then `open_issues`/`closed_issues` là 1/0 rồi 0/1 [GIT-R34]; mặc định chỉ có `qa-m1`, closed chỉ có `KB m2`, all có cả hai [GIT-R33]; đọc theo tên trả đúng milestone [GIT-R35].

## Tự động và giới hạn

- **KB-G18** [api] Đóng, mở bằng commit. Given issue mới số n. When writer `POST {r}/contents/kb-g18.txt` (repoCreateFile; content base64; `branch` = `defaultBranch`; `message` "fixes #n"); chờ, GET issue; commit thứ hai file khác, `message` "reopens #n"; chờ, GET.
  - Then issue `closed` rồi `open` [GIT-R20]. Giả định: commit qua API được coi là đẩy lên nhánh chính (Q-19). Thời gian chờ: dò lại có hạn, không có kỳ vọng về độ trễ.
- **KB-G19** [api] Nhánh khác. Given issue mới số n. When writer `POST {r}/contents/kb-g19.txt` với `branch` = `defaultBranch`, `new_branch` = "kb-g19", `message` "closes #n"; chờ, GET issue.
  - Then issue vẫn `open` [GIT-R21].
- **KB-G20** [api] Chặn người dùng. Given owner `PUT /user/blocks/qa_reader` (userBlockUser). When owner kiểm cộng tác viên qa_reader; reader tạo issue; reader bình luận `{open}`.
  - Then kiểm cộng tác viên 404 [GIT-R12, GIT-R08]; tạo issue và bình luận bị từ chối [GIT-R11]. Mã lỗi: chưa có kỳ vọng (Q-11).
- **KB-G21** [api] Giới hạn ghim. Given 4 issue mới. When owner `POST {r}/issues/{n}/pin` lần lượt.
  - Then ba lần đầu 204 (pinIssue); lần thứ tư bị từ chối [GIT-R24] (Q-20).

## Giao diện

- **KB-G22** [ui] Tạo nhãn. When owner vào Issues rồi Labels của `qa-repo`, tạo nhãn `kb-ui` màu `#00aabb`, mô tả để trống.
  - Then nhãn hiện trong danh sách nhãn; `GET {r}/labels` có `kb-ui` [GIT-R25].
- **KB-G23** [ui] Thiếu trường bắt buộc. When owner mở form tạo nhãn, để trống tên rồi lưu.
  - Then không có nhãn mới (GET không đổi) [GIT-R25]. Thông báo, trạng thái nút: chưa có kỳ vọng (Q-22).
- **KB-G24** [ui] Lọc nhiều nhãn. Given nhãn `kb-feat`; issue `KB ca hai` có `qa-bug` và `kb-feat`. When ở danh sách issue chọn `qa-bug`, rồi chọn thêm `kb-feat`.
  - Then lọc một nhãn thấy cả "QA issue open" và `KB ca hai`; lọc hai nhãn chỉ thấy `KB ca hai` [GIT-R31].
- **KB-G25** [ui] Loại nhãn. Given thêm issue mở `KB khong nhan`. When giữ Alt bấm nhãn `qa-bug` trong bộ lọc.
  - Then "QA issue open" không hiện, `KB khong nhan` còn hiện [GIT-R32].
- **KB-G26** [ui] Điền sẵn form. When owner mở trang New Issue của `qa-repo` với `?title=KB+Dien+San&body=KB+Noi+Dung`, gửi form.
  - Then form có sẵn title "KB Dien San" và body "KB Noi Dung" [GIT-R23]; issue được tạo với đúng title, body [GIT-R23, GIT-R13].
- **KB-G27** [ui] Reader trên giao diện. When reader đăng nhập, tạo issue `KB reader UI`; rồi mở "QA issue open" và tìm cách đóng nó, gỡ nhãn.
  - Then issue mới được tạo [GIT-R03]; "QA issue open" vẫn mở, vẫn có `qa-bug` [GIT-R03, GIT-R04]. Nút bị ẩn hay vô hiệu: chưa có kỳ vọng (Q-22).
- **KB-G28** [ui] Writer trên giao diện. Given issue mới `KB writer UI` do owner tạo. When writer mở issue, gắn `qa-bug`, đóng issue.
  - Then GET thấy `state` `closed` và có `qa-bug` [GIT-R04].
- **KB-G29** [ui] Tham chiếu issue. When owner bình luận ở issue mới `KB nguon` nội dung "lien quan #{open}"; mở "QA issue open".
  - Then trong `KB nguon`, `#{open}` là link dẫn tới "QA issue open"; trang "QA issue open" có ghi chú nhắc tới `KB nguon` [GIT-R22]. Câu chữ của ghi chú: chưa có kỳ vọng.
