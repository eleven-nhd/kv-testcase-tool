# Màn hình: Task và Label

[Mục lục](index.md) · [Màn hình chung và Project](man-hinh.md) · [Nghiệp vụ task](nghiep-vu-task.md)

Toàn bộ là **[Quan sát: app 2.7.0]**, chỉ để thao tác và đặt locator. `main = page.getByRole('main')`. Đăng nhập: xem [man-hinh.md](man-hinh.md).
Sau mỗi thao tác lưu, chờ toast hoặc kiểm bằng API (`expect.poll`); tránh chờ cứng.

## List view: `/projects/<id>/<viewList>`

```
main: textbox "Add a task…"; button "Add" (disabled khi rỗng); list: checkbox "Mark '<title>' as done"; nhãn ưu tiên (High, Urgent, DO NOW); link "<title>" -> /tasks/<id>; text label; button "– Due …"; button "Add to Favorites"
```
- Tạo: `main.getByRole('textbox', { name: 'Add a task…' }).fill(t)`; `main.getByRole('button', { name: 'Add', exact: true }).click()`. Title chỉ khoảng trắng rồi Add/Enter: hiện `Please specify a title.`
- Đánh dấu xong: checkbox bị ẩn (`is-sr-only`), `check()` và `click()` thất bại. Dùng `cb.locator('xpath=..').click()` hoặc `cb.focus()` + `page.keyboard.press('Space')`. Toast `The task was successfully marked as done.` + `UNDO`. Task còn trên list đến khi reload.
- Sort: button "Sort" → combobox "Sort by" (`Manually`, `Title (A–Z)`, `Due date (Earliest first)`, `Priority (Highest first)`...), button "Apply sort".
- Filters: button "Filters" → dialog "Filters": textbox "Filter query", checkbox "Checkbox Include Tasks which don't have a value set", button "Show results", "Clear Filters".

## Table và Kanban

- Table: `main.getByRole('table')`; cột `#`, `Done`, `Title`, `Labels`, `Assignees`, `Due Date`; button "Sort by Title"...; button "Columns", "Filters". Hiện cả task đã xong.
- Kanban: heading cấp 2 `To-Do`, `Doing`, `Done`; mỗi thẻ là heading cấp 3 chứa link title; button "Add a task"/"Add another task".

## Chi tiết task: `/tasks/<id>` (bấm link title cũng mở trang này, không phải modal)

```
main: button "Back to project"; button "<mã vd QA-1>"; text "Done" (khi xong); heading "Title" [level=1]; navigation "Breadcrumb" (+ button "Kanban bucket: To-Do")
combobox "Priority" (chỉ hiện khi đã có priority); Due Date + button "Remove due date"; button "Remove label <tên>"; combobox "Type to add a label…"; heading "Description" [level=2]
button "Mark task done!" | "Mark as undone"; "Add Labels"; "Set Priority"; "Set Progress"; "Set Color"; "Assign to User"; "Add Attachments"; "Add Relation"; "Move"; "Duplicate"; "Set Due Date"; "Set Start Date"; "Set End Date"; "Set Reminders"; "Set Repeating Interval"; "Delete"
```
Chờ trang sẵn sàng: `await main.getByRole('button', { name: 'Delete', exact: true }).waitFor()`.

| Việc | Cách làm đã chạy |
|---|---|
| Sửa title | `const h = main.getByRole('heading', { name: 'Title', level: 1 }); await h.fill('mới'); await h.press('Enter')`. Rỗng: toast `The task title can't be empty.` |
| Xong / mở lại | button `Mark task done!` / `Mark as undone` |
| Priority | nếu chưa có: button `Set Priority`; `main.getByRole('combobox', { name: 'Priority' }).selectOption('Urgent')` |
| Progress | button `Set Progress`; `main.getByRole('combobox').filter({ has: page.locator('option', { hasText: '50%' }) }).selectOption('50%')` |
| Mô tả | `const sec = main.getByRole('heading', { name: 'Description' }).locator('xpath=..')`; nếu đã có mô tả: `sec.getByRole('button', { name: 'Edit', exact: true })`; gõ vào `sec.locator('[contenteditable="true"]').first()`; `sec.getByRole('button', { name: 'Save', exact: true })`; toast `Saved!` |

### Due Date
button `Set Due Date` mở `page.getByRole('dialog', { name: 'Due Date' })`:
- button `Today …`, `Tomorrow …`, `Next Monday …`, `Next Week …`, `End of Month …`, `In a Month …` (dùng regex `/^Tomorrow/`).
- combobox "Month", textbox "Year" (fill rồi Enter), button theo ngày `March 15, 2030`, button `09:00`/`12:00`/`17:00`, button "Confirm", "Clear".
- Bấm "Confirm" để đóng. Xóa hạn: `main.getByRole('button', { name: 'Remove due date' })`.

### Label trên task
- Nếu task chưa có label: button `Add Labels`.
- `const c = main.getByRole('combobox', { name: 'Type to add a label…' }); await c.pressSequentially('qa-nhan', { delay: 80 })`.
- Chọn có sẵn: `page.getByRole('option', { name: /^qa-nhan Click/ })`. Tạo mới: option `<tên> Add this as new label`.
- Gõ ngay sau khi tải trang có thể chỉ thấy lựa chọn tạo mới: chờ `networkidle` trước.
- Gỡ: button `Remove label qa-nhan`.

### Reminders, lặp, chuyển, nhân bản, xóa
- Reminders: button `Set Reminders` → `Add a reminder…` → `On the due date`, `1 day before Due Date`, ..., `Custom`, `Date and time`.
- Lặp: button `Set Repeating Interval` → button `Every Day`, `Every Week`, `Every 30 Days`; combobox "Repeat mode:" (`Default`, `Monthly`, `From completion date`); spinbutton "Specify an amount…" + combobox `Hours|Days|Weeks`; button "Remove repeat interval".
- Move: button `Move` → heading "Move task to a different project"; combobox "Type to search for a project…" (`pressSequentially('Inbox')`) → `page.getByRole('option', { name: /^Inbox/ })`.
- Duplicate: button `Duplicate` (exact) → mở bản sao, toast `The task was duplicated successfully.`
- Delete: button `Delete` (exact) → dialog "Delete this task" ("... cannot be undone!"), button "Cancel", "Do it!" → về project, toast `The task has been deleted successfully.`

## Dashboard `/`, Upcoming `/tasks/by/upcoming`, tìm nhanh

- Dashboard: textbox "Add a task…" (Enter để tạo), heading "Current Tasks", "Last viewed".
- Upcoming: heading `Tasks from <ngày> until <ngày>`; button "Select a date range"; checkbox "Checkbox Show tasks without date", "Checkbox Show overdue tasks" (bấm chữ để bật).
- Tìm: button "Open the search/quick action bar" → dialog "Search and quick actions", textbox "Type a command or search…": gõ bằng `pressSequentially` (`fill` không kích hoạt tìm, ra `No results`); kết quả là button chứa tên task, nhóm `Tasks`.

## Labels: `/labels`, `/labels/new`

```
main: link "New label"; heading "Manage labels"; link "<tên> Edit Label" chứa button "Edit Label"
dialog "Create a label": textbox "Title"; textbox "Project color"; button "Cancel", "Create" (disabled khi rỗng)
panel sau "Edit Label": textbox "Title"; Description; textbox "Project color"; button "Save", "Delete this label"
dialog "Delete this label": "... This will remove it from all tasks and cannot be restored."; button "Cancel", "Do it!"
```
Mở panel: `main.getByRole('link', { name: /^qa-nhan/ }).getByRole('button', { name: 'Edit Label' })`.
