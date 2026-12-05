# Nghiệp vụ Issue, nhãn, milestone, cộng tác viên (GIT-)

[Mục lục](index.md) · [Kịch bản](kich-ban.md) · [Chạy app và dữ liệu](chay-va-du-lieu.md) · [Chưa rõ](chua-ro.md)

Nguồn: tài liệu người dùng docs.gitea.com dòng 1.27 và swagger của app 1.27.0. Mã HTTP ghi kèm lấy từ danh sách responses của operationId trong [swagger](raw/api-swagger.json.txt). Đường dẫn API tính từ `/api/v1`.

## Quyền trên repository

- **GIT-R01** [Tài liệu] Với repository cá nhân, người tạo là owner duy nhất và không bị giới hạn thay đổi hay xóa repository.
  [raw](raw/docs_permissions.html) · https://docs.gitea.com/1.27/usage/access-control/permissions/ · «For individual repositories, the creators are the only owners of repositories and have no limit to change anything of this repository or delete it.»
- **GIT-R02** [Tài liệu] Owner thêm được cộng tác viên; cộng tác viên có quyền Read, Write hoặc Admin.
  [raw](raw/docs_permissions.html) · https://docs.gitea.com/1.27/usage/access-control/permissions/ · «Repositories owners could add collaborators to help maintain the repositories.» «Collaborators could have <code dir="auto">Read</code>, <code dir="auto">Write</code> and <code dir="auto">Admin</code> permissions.»
- **GIT-R03** [Tài liệu] Mục Issues: quyền Read xem issue và tạo issue mới.
  [raw](raw/docs_permissions.html) · https://docs.gitea.com/1.27/usage/access-control/permissions/ · «<tr> <td>Issues</td> <td>View issues and create new issues.</td>»
- **GIT-R04** [Tài liệu] Mục Issues: quyền Write thêm được nhãn, gán người, đóng issue.
  [raw](raw/docs_permissions.html) · https://docs.gitea.com/1.27/usage/access-control/permissions/ · «<td>View issues and create new issues.</td> <td>Add labels, assign, close</td>»
- **GIT-R05** [Tài liệu] Repository riêng tư: cộng tác viên truy cập được nội dung, clone, tạo issue, trả lời bình luận, gửi pull request.
  [raw](raw/docs_permissions.html) · https://docs.gitea.com/1.27/usage/access-control/permissions/ · «You have access to all the available content within the repository, including the ability to clone the code, create issues, respond to issue comments, submit pull requests, and more.»
- **GIT-R06** [Tài liệu] Quyền Admin sửa được cài đặt repository; người không phải owner không xóa và không chuyển được repository.
  [raw](raw/docs_permissions.html) · https://docs.gitea.com/1.27/usage/access-control/permissions/ · «With ‘Admin’ permission, you have the ability to modify the repository’s settings.» «But you cannot delete or transfer this repository if you are not that repository’s owner.»

## Cộng tác viên và chặn người dùng

- **GIT-R07** [Tài liệu] `PUT /repos/{owner}/{repo}/collaborators/{collaborator}` thêm mới hoặc cập nhật cộng tác viên; trường `permission` nhận `read`, `write`, `admin`; thành công 204.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (repoAddCollaborator, AddCollaboratorOption) · «Add or Update a collaborator to a repository» «Permission level to grant the collaborator\nread RepoWritePermissionRead\nwrite RepoWritePermissionWrite\nadmin RepoWritePermissionAdmin»
- **GIT-R08** [Tài liệu] Kiểm được một người có phải cộng tác viên (204, không thì 404) và đọc được mức quyền của họ, trong tập `none`, `read`, `write`, `admin`, `owner`.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (repoCheckCollaborator, repoGetRepoPermissions, RepoCollaboratorPermission) · «Check if a user is a collaborator of a repository» «Get repository permissions for a user» «Permission level of the collaborator\nnone AccessLevelNameNone\nread AccessLevelNameRead\nwrite AccessLevelNameWrite\nadmin AccessLevelNameAdmin\nowner AccessLevelNameOwner»
- **GIT-R09** [Tài liệu] `DELETE .../collaborators/{collaborator}` gỡ cộng tác viên khỏi repository; thành công 204.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (repoDeleteCollaborator) · «Delete a collaborator from a repository»
- **GIT-R10** [Tài liệu] `GET .../assignees` trả những người có quyền ghi và được gán vào issue.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (repoGetAssignees) · «Return all users that have write access and can be assigned to issues»
- **GIT-R11** [Tài liệu] Người bị chặn không mở được issue hay pull request và không bình luận được trên repository của người chặn.
  [raw](raw/docs_blocking-user.html) · https://docs.gitea.com/1.27/usage/access-control/blocking-user/ · «<li>open issues or pull requests on your repositories</li>» «<li>comment on issues or pull requests on your repositories</li>»
- **GIT-R12** [Tài liệu] Khi chặn, người bị chặn bị gỡ khỏi vai trò cộng tác viên trên repository của người chặn; ngoại lệ: người bị chặn có quyền admin vẫn làm được mọi thao tác.
  [raw](raw/docs_blocking-user.html) · https://docs.gitea.com/1.27/usage/access-control/blocking-user/ · «<li>the user is removed as a collaborator on your repositories</li>» «If a blocked user has admin permissions, they can still perform all actions even if blocked.»

## Issue

- **GIT-R13** [Tài liệu] `POST /repos/{owner}/{repo}/issues` tạo issue, `title` bắt buộc; thành công 201.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueCreateIssue, CreateIssueOption) · «"description": "CreateIssueOption options to create one issue", "type": "object", "required": [ "title" ],»
- **GIT-R14** [Tài liệu] `PATCH .../issues/{index}` sửa issue; gửi `content_version` thì bật khóa lạc quan cho nội dung, phiên bản không khớp bị từ chối 409.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueEditIssue) · «Pass `content_version` to enable optimistic locking on body edits.\nIf the version doesn't match the current value, the request fails with 409 Conflict.»
- **GIT-R15** [Tài liệu] Đặt hạn issue chỉ tính ngày, bỏ qua giờ; đặt hạn `null` qua `POST .../issues/{index}/deadline` thì xóa hạn.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueEditIssueDeadline) · «Set an issue deadline. If set to null, the deadline is deleted. If using deadline only the date will be taken into account, and time of day ignored.»
- **GIT-R16** [Tài liệu] `GET .../issues` lọc theo `state` (`open`, `closed`, `all`) và theo `type` (`issues`, `pulls`).
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueListIssues) · «whether issue is open or closed» «filter by type (issues / pulls) if set»
- **GIT-R17** [Tài liệu] `GET .../issues?labels=` nhận danh sách tên nhãn cách bằng dấu phẩy, lấy issue có bất kỳ nhãn nào trong đó; nhãn không tồn tại bị bỏ qua.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueListIssues) · «comma separated list of label names. Fetch only issues that have any of this label names. Non existent labels are discarded.»
- **GIT-R18** [Tài liệu] `GET .../issues?milestones=` nhận tên hoặc id milestone (thử tên trước, rồi id), lấy issue thuộc bất kỳ milestone nào trong đó; milestone không tồn tại bị bỏ qua.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueListIssues) · «comma separated list of milestone names or ids. It uses names and fall back to ids. Fetch only issues that have any of this milestones. Non existent milestones are discarded»
- **GIT-R19** [Tài liệu] API phân trang bằng `page`, `limit`; trả header `x-total-count`, và `Link` khi có hơn một trang.
  [raw](raw/docs_api-usage.html) · https://docs.gitea.com/1.27/development/api-usage/ · «The <code dir="auto">page</code> and <code dir="auto">limit</code> parameters are used to specify the page number and the number of items per page.» «the <code dir="auto">Link</code> header is returned with the next, previous, and last page links if there are more than one pages. The <code dir="auto">x-total-count</code> is also returned to indicate the total number of items.»
- **GIT-R20** [Tài liệu] Commit đẩy lên nhánh chính có từ khóa đứng trước tham chiếu issue thì đóng (close, closes, closed, fix, fixes, fixed, resolve, resolves, resolved) hoặc mở lại (reopen, reopens, reopened) issue đó; chỉ issue đóng, mở được theo cách này.
  [raw](raw/docs_linked-references.html) · https://docs.gitea.com/1.27/usage/issues-prs/automatically-linked-references/ · «can be triggered when they are pushed to the main branch.» «Gitea supports closing and reopening the referenced issues by preceding the reference with a particular <em>keyword</em>.» «<li><strong>Closing</strong>: close, closes, closed, fix, fixes, fixed, resolve, resolves, resolved</li>» «<li><strong>Reopening</strong>: reopen, reopens, reopened</li>» «and only issues can be closed or reopened this way.»
- **GIT-R21** [Tài liệu] Mặc định, commit trên nhánh không phải nhánh mặc định không đóng issue.
  [raw](raw/docs_config-cheat-sheet.html) · https://docs.gitea.com/1.27/administration/config-cheat-sheet/ · «<code dir="auto">DEFAULT_CLOSE_ISSUES_VIA_COMMITS_IN_ANY_BRANCH</code>: <strong>false</strong>: Close an issue if a commit on a non default branch marks it as closed.»
- **GIT-R22** [Tài liệu] `#<số>` trong nội dung issue hay bình luận thành link tới issue cùng repository; issue được nhắc nhận một ghi chú, nếu người tạo tham chiếu có quyền đọc nó.
  [raw](raw/docs_linked-references.html) · https://docs.gitea.com/1.27/usage/issues-prs/automatically-linked-references/ · «A reference to another issue or pull request can be created using the simple notation <code dir="auto">#1234</code>» «These references will be shown as links to the referenced content.» «The effect of creating this type of reference is that a <em>notice</em> will be created in the referenced document, provided the creator of the reference has reading permissions on it.»
- **GIT-R23** [Tài liệu] Giao diện: thêm `?title=...&body=...` vào URL trang New Issue thì form được điền sẵn hai chuỗi đó.
  [raw](raw/docs_issue-templates.html) · https://docs.gitea.com/1.27/usage/issues-prs/issue-pull-request-templates/ · «the New Issue page URL can be suffixed with <code dir="auto">?title=Issue+Title&amp;body=Issue+Text</code> and the form will be populated with those strings.»
- **GIT-R24** [Tài liệu] Mặc định mỗi repository ghim tối đa 3 issue.
  [raw](raw/docs_config-cheat-sheet.html) · https://docs.gitea.com/1.27/administration/config-cheat-sheet/ · «<code dir="auto">MAX_PINNED</code>: <strong>3</strong>: Maximum number of pinned Issues per Repo.»

## Nhãn

- **GIT-R25** [Tài liệu] Giao diện: tạo nhãn repository ở Issues rồi Labels; nhãn bắt buộc có tên và màu, mô tả tùy chọn, có lựa chọn exclusive.
  [raw](raw/docs_labels.html) · https://docs.gitea.com/1.27/usage/issues-prs/labels/ · «For repositories, labels can be created by going to <code dir="auto">Issues</code> and clicking on <code dir="auto">Labels</code>.» «Labels have a mandatory name, a mandatory color, an optional description, and must either be exclusive or not»
- **GIT-R26** [Tài liệu] `POST .../labels` tạo nhãn, bắt buộc `name` và `color` (ví dụ `#00aabb`); thành công 201.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueCreateLabel, CreateLabelOption) · «"description": "CreateLabelOption options for creating a label", "type": "object", "required": [ "name", "color" ],» «"example": "#00aabb"»
- **GIT-R27** [Tài liệu] Gắn nhãn cho issue qua API nhận danh sách id (số) hoặc tên (chuỗi).
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (IssueLabelsOption) · «Labels can be a list of integers representing label IDs\nor a list of strings representing label names»
- **GIT-R28** [Tài liệu] Trên một issue: `POST .../labels` thêm nhãn (200), `PUT` thay toàn bộ (200), `DELETE .../labels/{id}` gỡ một nhãn (204), `DELETE .../labels` gỡ hết (204).
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueAddLabel, issueReplaceLabels, issueRemoveLabel, issueClearLabels) · «Add a label to an issue» «Replace an issue's labels» «Remove a label from an issue» «Remove all labels from an issue»
- **GIT-R29** [Tài liệu] Nhãn phạm vi (exclusive): một issue có nhiều nhất một nhãn trong cùng phạm vi.
  [raw](raw/docs_labels.html) · https://docs.gitea.com/1.27/usage/issues-prs/labels/ · «Scoped labels are used to ensure at most a single label with the same scope is assigned to an issue or pull request.»
- **GIT-R30** [Tài liệu] Nhãn phạm vi phải có `/` trong tên (không ở đầu hay cuối); phạm vi tính theo dấu `/` cuối cùng.
  [raw](raw/docs_labels.html) · https://docs.gitea.com/1.27/usage/issues-prs/labels/ · «A scoped label must contain <code dir="auto">/</code> in its name (not at either end of the name). The scope of a label is determined based on the <strong>last</strong> <code dir="auto">/</code>»
- **GIT-R31** [Tài liệu] Giao diện: danh sách issue lọc được theo nhãn; chọn nhiều nhãn thì chỉ hiện issue có đủ mọi nhãn đã chọn.
  [raw](raw/docs_labels.html) · https://docs.gitea.com/1.27/usage/issues-prs/labels/ · «Issue and pull request lists can be filtered by label. Selecting multiple labels shows issues and pull requests that have all selected labels assigned.»
- **GIT-R32** [Tài liệu] Giao diện: giữ Alt khi bấm nhãn thì loại các issue có nhãn đó khỏi danh sách.
  [raw](raw/docs_labels.html) · https://docs.gitea.com/1.27/usage/issues-prs/labels/ · «By holding alt to click the label, issues and pull requests with the chosen label are excluded from the list.»

## Milestone

- **GIT-R33** [Tài liệu] Milestone có trạng thái `open` hoặc `closed`, sửa được qua `PATCH .../milestones/{id}`; `GET .../milestones` nhận `state` = `open`, `closed`, `all`, mặc định `open`.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueGetMilestonesList, EditMilestoneOption) · «Milestone state, Recognized values are open, closed and all. Defaults to \"open\"» «State indicates the updated state of the milestone»
- **GIT-R34** [Tài liệu] Milestone cho biết số issue đang mở (`open_issues`) và đã đóng (`closed_issues`) của nó.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (Milestone) · «OpenIssues is the number of open issues in this milestone» «ClosedIssues is the number of closed issues in this milestone»
- **GIT-R35** [Tài liệu] Đọc và xóa milestone bằng id, không thấy theo id thì tìm theo tên.
  [raw](raw/api-swagger.json.txt) · swagger 1.27.0 (issueGetMilestone, issueDeleteMilestone) · «the milestone to get, identified by ID and if not available by name» «the milestone to delete, identified by ID and if not available by name»
