# Màn hình: đăng nhập, khung chung, Project

[Mục lục](index.md) · [Màn hình Task](man-hinh-task.md) · [Chạy và dữ liệu](chay-va-du-lieu.md)

Toàn bộ trang này là **[Quan sát: app 2.7.0]** (Chromium, `locale: 'en-US'`, viewport 1280x800, dữ liệu [DP1](chay-va-du-lieu.md)). Chỉ dùng để thao tác và đặt locator, KHÔNG làm kỳ vọng.
`main = page.getByRole('main')`. Toast nằm trong `page.getByRole('status')` (nhiều vùng status: `.filter({ hasText })` theo phần thông điệp, KHÔNG ghép tiền tố `Success`/`Error` vì cách dòng; vd `validation failed`).

## Đăng nhập: `/login` (chưa đăng nhập vào `/` cũng ra đây)

```
main: heading "Login"; textbox "Username Or Email Address"; textbox "Password"; checkbox "Stay logged in"; button "Login"; link "Create account"
```

```ts
await page.goto('/login');
await page.getByLabel('Username Or Email Address').fill('qa_owner');
await page.getByLabel('Password', { exact: true }).fill('Qa-Passw0rd!2026');
await page.getByRole('button', { name: 'Login', exact: true }).click();
await page.waitForURL((u) => u.pathname === '/');
```
Sai mật khẩu: trong `main` có alert `Wrong username or password.`

## Khung chung (sau đăng nhập)

```
banner "main navigation": link "Vikunja home"; [trong project: tên project, link "Project description", button "Open project settings menu"]; button "Open the search/quick action bar"; button "Notifications"; button "<username>"
navigation "Main navigation": link "Overview" /, "Upcoming" /tasks/by/upcoming, "Projects" /projects, "Labels" /labels, "Teams" /teams
navigation "Saved filters": link "My Open Tasks"
navigation "Projects": mỗi project: link "<tên>", button "Mark this project as favorite", button "Open project settings menu" (project có con thêm button "Toggle sub-projects")
```
Nút "Open project settings menu" xuất hiện nhiều lần: luôn giới hạn trong `page.getByRole('banner', { name: 'main navigation' })`.

## Danh sách project: `/projects`

```
main: checkbox "Checkbox Show Archived"; link "New Saved Filter"; link "New project"; list > listitem: link "<tên>", button "Mark this project as favorite"
```
- Project đã archive chỉ hiện sau khi bật: `main.getByText('Show Archived').click()`; mục đó có chữ `Archived`.

## Tạo project: `/projects/new` (con: `/projects/<id>/new`)

```
dialog "New project": textbox "Title"; combobox "Type to search for a project…" (Parent Project); textbox "Project color"; button "Cancel"; button "Create" (disabled khi Title rỗng)
```
```ts
await page.goto('/projects');
await page.getByRole('main').getByRole('link', { name: 'New project', exact: true }).click();
const d = page.getByRole('dialog', { name: 'New project' });
await d.getByRole('textbox', { name: 'Title' }).fill('UI Du an moi');
await d.getByRole('button', { name: 'Create', exact: true }).click();
await page.waitForURL(/\/projects\/\d+\/\d+/); // toast "The project was successfully created."
```
- Chọn cha: `d.getByRole('combobox', { name: 'Type to search for a project…' }).pressSequentially('QA Du')` rồi `page.getByRole('option', { name: /^QA Du an/ }).click()`.

## Trang project: `/projects/<id>/<viewId>`

```
main: link "List", "Gantt", "Table", "Kanban"; button "Sort"; button "Filters"; textbox "Add a task…"; button "Add"; list task
project mới: "This project is currently empty." + button "Create a task."
project archive: "This project is archived. It is not possible to create new or edit tasks for it." (không còn ô "Add a task…")
```
`viewId` lấy từ `views[].id` của API, hoặc vào `/projects/<id>` rồi bấm link view.

## Menu project

```ts
await page.getByRole('banner', { name: 'main navigation' }).getByRole('button', { name: 'Open project settings menu' }).click();
```
Project thường: link "Edit", "Views", "Background settings", "Share", "Duplicate", "Archive", button "Subscribe", link "Webhooks", "Create project", "Delete".
Project đã archive: chỉ còn link "Un-Archive".
Có thể đi thẳng: `/projects/<id>/settings/edit|duplicate|archive|delete`.

## Sửa: `/projects/<id>/settings/edit`

```
dialog "Edit This Project": textbox "Title"; combobox "Type to search for a project…"; Description (button "Edit"); textbox "Project Identifier"; textbox "Project color"; button "Delete", "Cancel", "Save"
```
- Lưu: `dialog.getByRole('button', { name: 'Save' })`; xong quay về trang project.
- Title rỗng rồi Save: ở lại hộp thoại, toast `Error` + `validation failed`.

## Archive / Un-Archive: `/projects/<id>/settings/archive`

```
dialog "Archive this project": "You won't be able to edit this project or create tasks until you un-archive it."; button "Cancel", "Do it!"
dialog "Un-Archive this project": "You will be able to create tasks or edit it."; button "Cancel", "Do it!"
```

## Xóa: `/projects/<id>/settings/delete`

```
dialog "Delete this project": "Are you sure you want to delete this project and all of its contents?"; "This will irrevocably remove approx. 2 tasks and 2 projects."; "This cannot be undone!"; button "Cancel", "Do it!"
```
- Xác nhận: `page.getByRole('dialog').getByRole('button', { name: 'Do it!' })`; về `/`, toast `The project was successfully deleted.`
- Vào lại URL project hoặc task đã xóa: `main` trống (chỉ còn button "Keyboard Shortcuts"), title trang `Vikunja`.

## Nhân bản: `/projects/<id>/settings/duplicate`

```
dialog "Duplicate this project": combobox "Type to search for a project…"; checkbox "Checkbox Copy shares (users, teams and link shares) to the duplicate" (đang chọn); button "Cancel", "Duplicate"
```
Xong mở project `<tên> - duplicate`, toast `The project was successfully duplicated.`
