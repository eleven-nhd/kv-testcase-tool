# Bảng công việc của nhóm

Đề C2: "Sinh test từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright); đo tỉ lệ chạy được và số lỗi phát hiện" (tên đề: sinh test **API và giao diện**).
Thiết kế: [docs/SPEC.md](../SPEC.md); áp dụng wiki cho C2: [wiki-c2.md](wiki-c2.md). Cập nhật bảng này sau mỗi đợt; phiên mới đọc file này để làm tiếp.

## Vai trò
| Vai | Ai | Việc | Được ghi vào |
|---|---|---|---|
| Quản lý | phiên Claude Code chính | Chia việc, ghép kết quả, kiểm chứng, báo người dùng | mọi nơi trong repo |
| Phân tích | subagent | Nghiên cứu app đo, dự án và bài liên quan | `docs/team/research-*.md` |
| Thực thi | subagent | Viết mã theo nhiệm vụ được giao, kèm test | phạm vi file ghi trong nhiệm vụ |
| Đánh giá | subagent | Phản biện độc lập, tìm chỗ số liệu có thể sai | `docs/team/review-*.md` |
| Tổng hợp | subagent (khi đã có số liệu) | Viết báo cáo đề tài từ kết quả engine | `docs/report/` |

## Việc của người dùng (nhóm không tự quyết)
- Duyệt plan của PBI; xác nhận hoặc bác nghi lỗi (đang chờ: D1 của PBI 001).
- Hạn nộp, số giờ mỗi tuần; thầy cô có chấp nhận lỗi chèn/mutant là "lỗi phát hiện" không; có bạn học gieo lỗi cho app giữ lại không.
- Commit.

## Việc
| ID | Việc | Vai | Trạng thái |
|---|---|---|---|
| W1 | Engine: doctor, guard, freeze, run, report | Quản lý | xong (đã commit) |
| W2 | Luồng API trên PBI 001, thử 4 ca | Quản lý | xong |
| W3 | Luồng giao diện: lệnh snapshot, PBI 002 (thử 4 ca: chạy được 4/4, pass 4/4) | Quản lý | xong |
| W4 | Nghiên cứu app đo (repo cỡ vừa-lớn, theo yêu cầu người dùng) và cách đếm lỗi | Phân tích | xong ([research-benchmarks.md](research-benchmarks.md)); người dùng đã chốt Vikunja (W7) |
| W5 | Phản biện tính đúng của số liệu engine | Đánh giá | xong ([review-engine.md](review-engine.md)): **chưa được lấy số liệu** trước khi W8 xong |
| W6 | Lệnh `score`: chạy bộ đã đóng băng trên biến thể khác (2.8.0) | Thực thi | xong ([vikunja-engine.md](vikunja-engine.md)); Quản lý kiểm: bộ test thử chạy trên 2.8.0 đủ 3/3, kể cả đăng nhập giao diện; biến thể trùng bản gốc ra 0 ứng viên. `score` so theo loại kết quả, không so nguyên nhân: **phải đọc từng ứng viên**; lấy số dùng `--repeat 3` |
| W7 | Repo đo: **Vikunja** (người dùng chốt 2026-12-05), đặt trong `external/vikunja/`. API đo là **v2** (OpenAPI 3.1); seed qua API v1 | Quản lý + Thực thi | xong ([vikunja-engine.md](vikunja-engine.md)); Quản lý kiểm trên 2.7.0: doctor, guard, freeze, run, report chạy; gọi thẳng reset bị chặn |
| W12 | Wiki của dự án được test (`bench/vikunja/wiki/`): nghiệp vụ, màn hình và locator, dữ liệu, cách chạy; không đọc changelog hay bản 2.8.0 | Phân tích nghiệp vụ | xong; Quản lý kiểm: 101 câu trích có trong `raw/`, 34 kịch bản chỉ dẫn quy tắc [Tài liệu]. Đã tách quan sát hành vi sang [wiki-quan-sat.md](wiki-quan-sat.md). Chưa kiểm: diễn giải từng quy tắc, locator. Kịch bản chờ người dùng duyệt |
| W13 | Cho skill đọc wiki (kỳ vọng chỉ lấy từ mục có nguồn tài liệu) | Thực thi | xong; Quản lý thêm quy tắc vào hai file agent. **Chưa chạy trong phiên Claude thật** (kiểm ở pilot) |
| W8 | Sửa các vấn đề từ W5 ([fix-engine.md](fix-engine.md)) | Thực thi | xong; Quản lý kiểm: 113/113 test, typecheck đạt; trên bản sao, luồng PBI 001 và 002 chạy trọn, đổi đối tượng assertion cho test đang fail bị `rejected`. Còn hở: test `element_mismatch`/lỗi script vẫn viết lại cho xanh được, **phải xem bảng "không pass → pass" trước khi lấy số**. Bản đóng băng cũ của PBI 001, 002 phải `freeze`, `run` lại |
| W14 | Skill `/qc:wiki`: dựng wiki từ trang tài liệu của project (lệnh thu thập cố định trong engine, chặn changelog và release; mỗi mục ghi URL nguồn; không suy diễn; chỗ thiếu ghi "tài liệu không đề cập"). Cấu trúc: `raw/` + `index.md` ngắn + trang module + `log.md`; lệnh engine kiểm wiki (câu trích có trong `raw/`, không link gãy, không trang mồ côi) | Thực thi | sẵn sàng làm, không chặn pilot |
| W15 | `analyze` đọc spec và wiki một lần, ghi vào `plan.json` kịch bản Given/When/Then, dữ liệu, kỳ vọng và nguồn; `generate` làm việc từ plan để đỡ tốn hạn mức | Thực thi | xong; **chưa chạy trong phiên Claude thật** |
| W16 | Báo cáo tách số liệu **API** và **giao diện** | Thực thi | xong; Quản lý kiểm: engine 122/122 test, typecheck đạt, `qc.mjs` khớp mã nguồn |
| W17 | Helper kiểm phản hồi API theo schema trong đặc tả (OpenAPI 3.1 của API v2); ca âm tính chỉ theo mã lỗi đặc tả hoặc tài liệu có nêu | Thực thi | sẵn sàng làm |
| W18 | Câu hỏi nghiên cứu cho C2 trên Vikunja ([de-tai-rq.md](de-tai-rq.md)); gộp vào SPEC mục 10 | Quản lý | **đã duyệt 2026-12-05**; chưa gộp SPEC |
| W19 | Viết lại kịch bản theo API v2 và 3 PBI (`bench/vikunja/qc/pbi/001..003`) bằng phiên chỉ đọc wiki | Phân tích nghiệp vụ | xong; **người dùng duyệt 2026-12-05**, gồm: giá trị ngoài giới hạn chỉ kiểm "bị từ chối, dữ liệu không đổi"; giữ KB-T05. 80 kịch bản (55 API, 25 giao diện), 34 AC; 77/83 quy tắc PRJ/TSK có kịch bản. Quản lý kiểm: tham chiếu quy tắc và operationId đều có thật. Kịch bản chạm quan sát đã biết: cuối [wiki-quan-sat.md](wiki-quan-sat.md) |
| W9 | Pilot PBI 001: đo thời gian và hạn mức. Phiên sinh test chạy trong **bản sao tách riêng** tạo bằng `bench/vikunja/make-workspace.mjs` (ngoài repo). Bản sao không phải sandbox: kiểm transcript sau phiên | Quản lý + người dùng | đang làm: người dùng cho phép `E:qc-ws` và chạy `/qc:analyze 001` (2026-12-05) |
| W10 | Thí nghiệm có đối chứng (skill, không skill, Schemathesis) | Quản lý + người dùng | chờ W9 |
| W11 | Báo cáo đề tài, README | Tổng hợp | chờ W10 |

## Quy tắc chung
- Số liệu chỉ lấy từ engine. Không bịa, không làm tròn.
- Không đọc `bugs.json` hay thư mục đáp án khi sinh test.
- Không commit, không đẩy lên remote, không cài thứ gì ngoài repo nếu chưa được phép.
- Tiết kiệm hạn mức: tối đa hai subagent chạy cùng lúc.
