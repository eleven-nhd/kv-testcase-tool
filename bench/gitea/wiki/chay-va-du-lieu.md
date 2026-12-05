# Chạy app, reset, đăng nhập, dữ liệu test

[Mục lục](index.md) · [Chưa rõ](chua-ro.md)

## Khởi động và reset

Đối tượng đo: Gitea 1.27.0. App chạy qua lớp bọc `wrapper.mjs` theo `qc/qc.config.json` (mục `target`, `reset`, `seed`, `auth`). Engine tự khởi động, reset và seed; test không tự làm các việc đó. Trang này mô tả theo cấu hình, không phải quan sát app.

## Người dùng (`auth.users`)

| Khóa | Tài khoản | Vai trò trên `qa-repo` |
|---|---|---|
| `owner` | qa_owner | chủ repository |
| `writer` | qa_writer | cộng tác viên quyền `write` |
| `reader` | qa_reader | cộng tác viên quyền `read` |

Mật khẩu và cách đăng nhập (API và giao diện) nằm trong config; không chép vào test.

## Dữ liệu dựng sẵn (`seed`)

| Dữ liệu | Mô tả | Tên đã lưu |
|---|---|---|
| Ba người dùng | qa_owner, qa_writer, qa_reader | `ownerId`, `writerId`, `readerId` |
| Repository `qa_owner/qa-repo` | riêng tư, `auto_init: true` | `repoId`, `defaultBranch` |
| Cộng tác viên | qa_writer `write`, qa_reader `read` | |
| Nhãn `qa-bug` | màu `#e11d21` | `labelId` |
| Milestone `qa-m1` | | `milestoneId` |
| Issue "QA issue open" | đang mở, có nhãn `qa-bug` và milestone `qa-m1` | `issueOpenId`, `issueOpenNumber` |
| Issue "QA issue closed" | đã đóng, không nhãn, không milestone | `issueClosedId`, `issueClosedNumber` |

Đường dẫn issue trên API dùng số issue (`issueOpenNumber`, `issueClosedNumber`), không dùng id. Dữ liệu test tạo thêm đặt tên có tiền tố `KB`. Không ghi id cố định.
