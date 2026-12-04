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
| W6 | Lệnh `score`: chạy bộ đã đóng băng trên biến thể khác (2.8.0) | Thực thi | sẵn sàng làm |
| W7 | Repo đo: **Vikunja** (người dùng chốt 2026-12-05), đặt trong `external/vikunja/`. v2.7.0 và v2.8.0 đã tải, mã băm khớp; v2.7.0 chạy được, reset và đăng nhập hoạt động | Quản lý | còn (chờ W8): config `bench/vikunja/qc/`; reset kèm header `Authorization`; mỗi test tự đăng nhập (JWT 600 giây); env `VIKUNJA_RATELIMIT_NOAUTHLIMIT`; script Node gọi `127.0.0.1` thay `localhost`; locale `en-US` và timezone cho Playwright; seed lấy id từ response. **API v2** (OpenAPI 3.1): Quản lý đề xuất, người dùng trả lời "ok nào xong báo" (hiểu là đồng ý, đã báo cách hiểu); chạy thử 2.7.0 ổn. Còn: sửa [de-tai-rq.md](de-tai-rq.md), viết lại kịch bản bằng phiên mới chỉ đọc wiki đã tách |
| W12 | Wiki của dự án được test (`bench/vikunja/wiki/`): nghiệp vụ, màn hình và locator, dữ liệu, cách chạy; không đọc changelog hay bản 2.8.0 | Phân tích nghiệp vụ | xong; Quản lý kiểm: 101 câu trích có trong `raw/`, 34 kịch bản chỉ dẫn quy tắc [Tài liệu]. Đã tách quan sát hành vi sang [wiki-quan-sat.md](wiki-quan-sat.md). Chưa kiểm: diễn giải từng quy tắc, locator. Kịch bản chờ người dùng duyệt |
| W13 | Cho skill đọc wiki (kỳ vọng chỉ lấy từ mục có nguồn tài liệu) | Thực thi | chờ W8, W12 |
| W8 | Sửa các vấn đề từ W5 ([fix-engine.md](fix-engine.md)) | Thực thi | xong; Quản lý kiểm: 113/113 test, typecheck đạt; trên bản sao, luồng PBI 001 và 002 chạy trọn, đổi đối tượng assertion cho test đang fail bị `rejected`. Còn hở: test `element_mismatch`/lỗi script vẫn viết lại cho xanh được, **phải xem bảng "không pass → pass" trước khi lấy số**. Bản đóng băng cũ của PBI 001, 002 phải `freeze`, `run` lại |
| W14 | Skill `/qc:wiki`: dựng wiki từ trang tài liệu của project (lệnh thu thập cố định trong engine, chặn changelog và release; mỗi mục ghi URL nguồn; không suy diễn; chỗ thiếu ghi "tài liệu không đề cập"). Cấu trúc: `raw/` + `index.md` ngắn + trang module + `log.md`; lệnh engine kiểm wiki (câu trích có trong `raw/`, không link gãy, không trang mồ côi); `analyze` dừng nếu wiki thiếu module của PBI | Thực thi | chờ W8, W12 |
| W15 | `analyze` đọc spec và wiki một lần, ghi vào `plan.json` kịch bản Given/When/Then, dữ liệu, kỳ vọng và nguồn; `generate` làm việc từ plan để đỡ tốn hạn mức | Thực thi | chờ W13 |
| W16 | Báo cáo tách số liệu **API** và **giao diện** (mã ca đã có `api`/`ui`; engine hiện chưa tách) | Thực thi | chờ W8 |
| W17 | Helper kiểm phản hồi API theo schema trong đặc tả (OpenAPI 3.1 của API v2); ca âm tính chỉ theo mã lỗi đặc tả hoặc tài liệu có nêu | Thực thi | sẵn sàng làm |
| W18 | Câu hỏi nghiên cứu cho C2 trên Vikunja ([de-tai-rq.md](de-tai-rq.md)); gộp vào SPEC mục 10 | Quản lý | **đã duyệt 2026-12-05**; gộp SPEC chờ W8 |
| W9 | Pilot: đo thời gian và hạn mức. Phiên sinh test chạy trong **bản sao tách riêng** (plugin, config, đặc tả, wiki), không thấy `docs/team/`, `external/` (có 2.8.0 và wiki gốc) | Quản lý + người dùng | chờ W6, W7 |
| W10 | Thí nghiệm có đối chứng (skill, không skill, Schemathesis) | Quản lý + người dùng | chờ W9 |
| W11 | Báo cáo đề tài, README | Tổng hợp | chờ W10 |

## Quy tắc chung
- Số liệu chỉ lấy từ engine. Không bịa, không làm tròn.
- Không đọc `bugs.json` hay thư mục đáp án khi sinh test.
- Không commit, không đẩy lên remote, không cài thứ gì ngoài repo nếu chưa được phép.
- Tiết kiệm hạn mức: tối đa hai subagent chạy cùng lúc.
