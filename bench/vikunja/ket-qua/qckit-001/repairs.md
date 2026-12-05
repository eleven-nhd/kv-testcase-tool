# Nhật ký sửa, run 20261205-040022

## Vòng 1

### 001-ui-07 (`harness_error`, flaky)

- **File:** `tests/ui/project-lifecycle.spec.ts`, dòng 89-91 (chèn thêm, trước lệnh `page.goto` cũ ở dòng 89).
- **Lỗi gốc (iter-0, một trong hai lượt):** `page.goto: net::ERR_ABORTED at http://127.0.0.1:3457/projects/289/1791`. Lượt còn lại pass.
- **Nguyên nhân (suy đoán, chưa chứng minh trực tiếp):** `expect.poll` chỉ chờ máy chủ báo `is_archived=false`; `goto` có thể chạy khi giao diện còn đang đóng hộp thoại và rời route `/settings/archive`, nên bị điều hướng đó cắt ngang.
- **Cách sửa:** chỉ thêm cách chờ, ngay trong thân test này:
  - `await page.getByRole('dialog').waitFor({ state: 'hidden' });`
  - `await page.waitForURL((u) => !u.pathname.endsWith('/settings/archive'));`
- **Không đổi:** assertion, kỳ vọng, hook, hàm dùng chung. Không thêm retry.
- **Guard so với bản đóng băng:** `exitCode` 0, `rejectedTests` rỗng.
- **Sau sửa (iter-1):** 001-ui-07 không còn trong `notStablePass`.

## Không sửa

001-api-11, 001-api-24, 001-api-30, 001-api-31, 001-api-32, 001-api-39, 001-ui-09 là `assertion_failure`: giữ nguyên, ghi trong `defects.json`.
