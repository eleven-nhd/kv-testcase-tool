# Kết quả đo trên InvenTree, ngày 2026-12-05

Chép nguyên từ thư mục đo tách riêng `E:qc-wsinventree-005`. Không gồm nhật ký phiên Claude và nhật ký ứng dụng.

| Thư mục | Cấu hình, hạng mục | Lần chạy | Lần chấm trên 1.7.5 |
|---|---|---|---|
| `qckit-005` | QC Kit, PBI 005, InvenTree 1.7.0 | `20261205-144113` | `20261205-144113-1.7.5-1` |

Không có vòng sửa nên `test-goc` và `test-sau-sua` giống nhau. Quyết định nghi lỗi do phiên Claude đưa ra theo uỷ quyền, xem `docs/team/nghi-loi-005.md`.

Cách chạy lại: cài hai bản InvenTree ghi trong `../phien-ban.txt` vào `external/inventree/<phiên bản>/` theo các bước ở file đó, rồi `node bench/inventree/make-workspace.mjs`.
