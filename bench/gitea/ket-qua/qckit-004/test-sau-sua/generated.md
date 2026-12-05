# Test đã sinh cho PBI 004

Plan: 45 ca (35 api, 10 ui). Đã sinh 38 (35 api, 3 ui), bỏ 7 (ui). Guard: đạt (`ok: true`, 0 vi phạm) sau 1 vòng sửa. Chưa chạy test.

## Ca đã sinh

| TC-ID | File |
|---|---|
| 004-api-01 | api/issue-permissions.spec.ts |
| 004-api-02 | api/issue-permissions.spec.ts |
| 004-api-03 | api/issue-permissions.spec.ts |
| 004-api-04 | api/issue-permissions.spec.ts |
| 004-api-05 | api/issue-permissions.spec.ts |
| 004-api-06 | api/issue-permissions.spec.ts |
| 004-api-07 | api/collaborators.spec.ts |
| 004-api-08 | api/collaborators.spec.ts |
| 004-api-09 | api/collaborators.spec.ts |
| 004-api-10 | api/collaborators.spec.ts |
| 004-api-11 | api/issues.spec.ts |
| 004-api-12 | api/issues.spec.ts |
| 004-api-13 | api/issues.spec.ts |
| 004-api-14 | api/issue-filters.spec.ts |
| 004-api-15 | api/issue-filters.spec.ts |
| 004-api-16 | api/issue-filters.spec.ts |
| 004-api-17 | api/issue-filters.spec.ts |
| 004-api-18 | api/issue-filters.spec.ts |
| 004-api-19 | api/labels.spec.ts |
| 004-api-20 | api/labels.spec.ts |
| 004-api-21 | api/labels.spec.ts |
| 004-api-22 | api/labels.spec.ts |
| 004-api-23 | api/labels.spec.ts |
| 004-api-24 | api/milestones.spec.ts |
| 004-api-25 | api/milestones.spec.ts |
| 004-api-26 | api/milestones.spec.ts |
| 004-api-27 | api/milestones.spec.ts |
| 004-api-28 | api/commits.spec.ts |
| 004-api-29 | api/commits.spec.ts |
| 004-api-30 | api/commits.spec.ts |
| 004-api-31 | api/references.spec.ts |
| 004-api-32 | api/blocks.spec.ts |
| 004-api-33 | api/blocks.spec.ts |
| 004-api-34 | api/issues.spec.ts |
| 004-api-35 | api/collaborators.spec.ts |
| 004-ui-03 | ui/new-issue.spec.ts |
| 004-ui-04 | ui/new-issue.spec.ts |
| 004-ui-09 | ui/references.spec.ts |

## Ca bị bỏ

`snapshots/ui.md` không có phần tử bên trong các dropdown và form nhãn; wiki không có trang màn hình; project không có mã giao diện (app là file nhị phân). Không đoán locator.

| TC-ID | Lý do |
|---|---|
| 004-ui-01 | Bước "nếu reader có điều khiển chọn nhãn thì chọn kb-x, bỏ chọn qa-bug" cần locator mục trong dropdown Labels. Không sinh một phần: bỏ bước này thì kỳ vọng về nhãn đạt mà không được thử |
| 004-ui-02 | Thiếu locator mục trong dropdown Labels và Assignees |
| 004-ui-05 | Thiếu role và tên các trường trong form New Label (tên, màu, exclusive, nút lưu) |
| 004-ui-06 | Như 004-ui-05 |
| 004-ui-07 | Thiếu locator mục trong bộ lọc Label của danh sách issue |
| 004-ui-08 | Như 004-ui-07 |
| 004-ui-10 | Thiếu locator mục trong dropdown Labels của trang issue |

Để sinh được 7 ca này cần bản chụp lúc đã mở: form New Label, dropdown Labels và Assignees trên trang issue (góc nhìn writer, reader), bộ lọc Label trên danh sách issue.
