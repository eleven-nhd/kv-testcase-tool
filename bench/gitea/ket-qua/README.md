# Kết quả đo trên Gitea, ngày 2026-12-05

Chép nguyên từ thư mục đo tách riêng `E:\qc-ws\gitea-004`. Không gồm nhật ký phiên Claude và nhật ký ứng dụng.

| Thư mục | Cấu hình, hạng mục | Lần chạy | Lần chấm trên 1.27.3 |
|---|---|---|---|
| `qckit-004` | QC Kit, PBI 004, Gitea 1.27.0 | `20261205-131602` | `20261205-131602-1.27.3-1` |

Không có vòng sửa nên `test-goc` và `test-sau-sua` giống nhau. Quyết định nghi lỗi do phiên Claude đưa ra theo uỷ quyền, xem `docs/team/nghi-loi-004.md`.

Cách chạy lại: tải hai bản Gitea ghi trong `../phien-ban.txt` vào `external/gitea/<phiên bản>/`, rồi `node bench/gitea/make-workspace.mjs <thư mục ngoài kho>`.
