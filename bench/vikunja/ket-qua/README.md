# Kết quả đo ngày 2026-12-05

Chép nguyên từ các thư mục đo tách riêng (`E:\qc-ws`). Số trong báo cáo lấy từ `run.json`, `score.md` ở đây. Không gồm nhật ký phiên Claude và nhật ký ứng dụng.

| Thư mục | Cấu hình, hạng mục | Lần chạy | Lần chấm trên 2.8.0 |
|---|---|---|---|
| `qckit-001` | QC Kit, PBI 001 | `20261205-040022` | `20261205-040022-2.8.0-1` |
| `qckit-002` | QC Kit, PBI 002 | `20261205-083534` | `20261205-083534-2.8.0-1` |
| `b0-001` | B0 (không plugin), PBI 001 | `20261205-044326` | `20261205-044326-2.8.0-2` |

`test-goc` là bản đóng băng; `test-sau-sua` là bộ test sau vòng sửa. Quyết định nghi lỗi do phiên Claude đưa ra theo uỷ quyền, xem `docs/team/nghi-loi-001.md`, `nghi-loi-002.md`.

Các file test cần thư mục `_qc/` do engine sinh khi chạy, nên không chạy được trực tiếp từ đây (cách chạy: mục 10 của báo cáo).
