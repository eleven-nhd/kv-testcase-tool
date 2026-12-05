# Sửa test, run 20261205-083534

## Vòng 1 (1/2)

Chỉ đổi locator của hai thao tác hỏng. Không đổi assertion hay kỳ vọng. Hook, hàm và import dùng chung không đổi.

### 002-ui-02
- File, dòng: `tests/ui/task-edit.spec.ts`, dòng 86.
- Lỗi gốc (`locator_error`): `locator.waitFor: Timeout 10000ms exceeded`, chờ `getByRole('main').getByRole('heading', { name: 'Title', level: 1 })`.
- Bằng chứng: `iter-0/output/1-6/.../error-context.md` của ca này cho thấy với người dùng reader, heading level 1 trong `main` có tên là chính title của task (`heading "QA viec co han" [level=1]`), không phải `Title`.
- Cách sửa: `main.getByRole('heading', { level: 1 })`.

### 002-ui-04
- File, dòng: `tests/ui/task-edit.spec.ts`, dòng 159.
- Lỗi gốc (`locator_error`): `locator.click: Timeout 10000ms exceeded`, chờ `getByRole('option', { name: /^QA Con/ })`.
- Bằng chứng: error-context của ca này cho thấy option có tên `QA Du an > QA Con Click or press enter to select this project`, tên không bắt đầu bằng `QA Con`.
- Cách sửa: bỏ neo đầu chuỗi, `{ name: /QA Con/ }`.

Guard so với bản đóng băng sau vòng 1: `ok`, không có vi phạm.

## Không sửa

- `002-api-12`, `002-api-14`, `002-api-16`, `002-api-23` (`assertion_failure`): ghi trong `defects.json`.
- `002-api-28` (`flaky`, class `passed`): ở một số lượt, bước chuẩn bị `POST /api/v2/tasks/45/labels` trả 500. Log app (`iter-0/app-2.log`, `iter-1/app-1.log`, dòng 270) ghi `v2: internal server error: database is locked`. Không thấy điều kiện quan sát được nào để chờ; không thêm retry hay chờ cố định.

Dừng sau vòng 1: không còn lỗi script nào có cơ sở để sửa.
