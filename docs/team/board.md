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
- Duyệt plan của PBI; xác nhận hoặc bác nghi lỗi (đợt 2026-12-05 do Claude quyết theo uỷ quyền, xem W28; người có thể quyết lại).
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
| W20 | Xem lại RQ theo yêu cầu người dùng (2026-12-05): thiếu số đo **test sinh ra có khớp đặc tả không**. Nhóm 3 người: tài liệu ([rq-papers.md](rq-papers.md)), đo lường ([rq-do-luong.md](rq-do-luong.md)), rồi phản biện và tổng hợp ([rq-de-xuat.md](rq-de-xuat.md)) | Phân tích ×2, Đánh giá | xong; **Q1 chốt 2026-12-05: thêm RQ6** (đã ghi vào de-tai-rq.md). Q2, Q3 chưa chốt; khối lượng theo W22. **Hoãn chạy lại pilot** (lần chạy `analyze` 02:30 bị ngắt, chưa có spec/plan) |
| W21 | QC Kit kiểm nguồn theo wiki bằng máy (người dùng hỏi: có sinh test đúng theo wiki không): lệnh kiểm mã dẫn trong plan và từng assertion, kiểm wiki; chỉ báo cáo | Thực thi | xong (2026-12-05): lệnh `wiki` và `trace`; kiểm kiểu đạt, 128/128 test engine đạt, bundle khớp, wiki 101/101 câu trích khớp. Chưa commit |
| W22 | **Hạn nộp 2026-12-06.** Phạm vi rút gọn: mỗi PBI một phiên (001 trước), chạy trên 2.7.0 và chấm trên 2.8.0, người dùng xác nhận nghi lỗi và chấm mẫu nhỏ; không lặp, không kiểm H1/H2, không RQ5 | Quản lý + người dùng | `/qc:analyze 001` xong (2026-12-05, 10:24–10:37, lần chạy này tính là lần đo): 56 ca (45 API, 11 giao diện), AC1–AC12 đều có ca; rà nhật ký không thấy đọc ra ngoài bản sao. Người dùng duyệt plan nguyên trạng ngày 2026-12-05 ("làm phần code đi"). `generate` lần 1 (10:52:14–10:52:56) dừng, không ghi file: gọi `node -e`, bị từ chối, dừng đúng luật. Thêm một câu hướng dẫn tra đặc tả vào skill, chạy lại bằng phiên mới |
| W23 | Graphify (người dùng yêu cầu): dựng đồ thị cấu trúc từ wiki trong bản sao đo (không gọi mô hình), `analyze` và `generate` dùng để tìm trang; thêm trước khi sinh test đo. Dùng lệnh `graphify`, chưa cài gói MCP | Quản lý | xong; chưa đo được có cải thiện không |
| W24 | Báo cáo nộp ([../report/bao-cao.md](../report/bao-cao.md)): viết khung trước, điền số từ engine sau | Tổng hợp | đang làm |
| W25 | RQ6: `bench/vikunja/rq6.mjs` gom bằng chứng thành phiếu chấm và đếm trạng thái người chấm điền ([rq6-mau.md](rq6-mau.md)); máy không gán trạng thái | Quản lý + người dùng chấm | viết xong; phiếu PBI 001: [rq6-phieu-001.md](rq6-phieu-001.md). Chờ người dùng chấm |
| W26 | `/qc:run-test 001` trên Vikunja 2.7.0 | Quản lý | xong (2026-12-05, 11:00–11:12), runId `20261205-040022`, 1 vòng sửa. Trước sửa: chạy được 55/56 (API 45/45, giao diện 10/11), pass 48/56. Sau sửa: 56/56, pass 49/56. 7 test assertion fail gom thành 5 nghi lỗi, đều đang `candidate`. Rà nhật ký không thấy đọc ra ngoài bản sao (trừ file đầu ra của chính phiên). Chấm trên 2.8.0 xong (11:12–11:27, 3 lượt): 0 ứng viên lỗi; 7 fail ở cả hai bản; 5 pass ở 2.7.0 fail ở 2.8.0 (thao tác xóa, khớp tính năng thùng rác có từ 2.8.0); 1 chập chờn ở bộ gốc. Đã vào báo cáo. **Chờ người dùng quyết D1–D5 và chấm RQ6** |
| W27 | Nhóm 3 người (người dùng yêu cầu 2026-12-05): (a) gọn và điền báo cáo, thử xuất Word; (b) kiểm trích dẫn bằng bản gốc, ghi `kiem-trich-dan.md`; (c) đọc test fail, gom bằng chứng cho người dùng xác nhận (bắt đầu khi W26 xong) | Tổng hợp, Phân tích, Đánh giá | (a) xong: bài 7 trang, xuất [bao-cao.docx](../report/bao-cao.docx) bằng `docs/report/xuat-word.py`; (b) xong: [kiem-trich-dan.md](kiem-trich-dan.md), không con số trích nào sai; quản lý đã sửa tên bài [7], [10] và 3 câu trong báo cáo, điền kết quả chạy test; (c) xong: [nghi-loi-001.md](nghi-loi-001.md), đề xuất nhãn, cột quyết định để trống cho người dùng; đề nghị tách D2 thành api-31 và api-32 |
| W28 | **Uỷ quyền (2026-12-05, khoảng 11:35):** người dùng yêu cầu "làm hết cho xong, tự kiểm, đánh giá rồi chốt, không hỏi lại". Quyết nghi lỗi, chấm RQ6 và duyệt plan từ đây do Claude làm thay; **báo cáo phải ghi đúng như vậy** | Quản lý | commit cục bộ `c3b6c58` (không push) |
| W29 | Đối chứng B0 trên PBI 001: Claude Code không plugin, workspace `E:\qc-ws\b0-001` (cùng engine, đặc tả, wiki, PBI; không có plan, skill, đồ thị Graphify; cổng 3459); prompt ở `bench/vikunja/b0/`, **viết sau khi đã thấy kết quả của QC Kit** | Quản lý | xong (xem W36) |
| W32 | RQ6: một thành viên chấm giấu tên (X, Y) hai bộ đóng băng, không xem kết quả chạy; gói chấm dựng bằng script, khóa X/Y để riêng | Người chấm (Claude) | xong (xem W34) |
| W30 | Kiểm lại D1–D5 trên app 2.7.0 (instance riêng, cổng 3460) và chốt | Kiểm chứng | xong: 0 xác nhận, D3 bác, D1, D2a, D2b, D4, D5 chưa xác định ([nghi-loi-001.md](nghi-loi-001.md)). Quản lý ghi quyết định bác D3 bằng lệnh `report` của engine (11:41) |
| W31 | PBI 002 với plugin cùng phiên bản đo PBI 001, workspace `E:\qc-ws\pilot-002`, cổng 3458 | Quản lý | xong (xem W37) |
| W33 | 11:47–15:00 hết hạn mức 5 giờ: phiên chạy B0 (sau lần chạy đầy đủ đầu), phiên `analyze` 002 và lần chấm B0 bị ngắt. Từ 15:15 nối lại đúng hai phiên Claude; chấm chạy lại | Quản lý | xong |
| W34 | Kết quả RQ6 PBI 001: QC Kit 10/10 quy tắc được kiểm đúng, B0 9/10 (một Mâu thuẫn ở PRJ-R17); mẫu test 0/3 mỗi bộ ([rq6-cham.md](rq6-cham.md), [rq6-b0.md](rq6-b0.md)). Giải mã: X = B0, Y = QC Kit | Quản lý | xong; Claude chấm theo uỷ quyền |
| W35 | Nhóm đợt chiều: quản lý (phiên chính), nhân viên viết báo cáo, nhân viên vận hành PBI 002 (nối `analyze`, duyệt plan theo uỷ quyền, `generate`); tối đa hai nhân viên cùng lúc | Quản lý | xong |
| W36 | B0 chạy và chấm xong: 81 test, chạy được 81/81 trước và sau (0 vòng sửa), pass 74/81; chấm 2.8.0 (lần 20261205-044326-2.8.0-2, lần -1 bị ngắt): (a) 0, (c) 7, pass cũ fail mới 3, chập chờn 2. 5 nghi lỗi trùng 5 hành vi của QC Kit; 0 xác nhận, 1 bác. Phiên nối lại thấy tên file của thư mục chấm dở dang, không mở | Quản lý | xong |
| W37 | PBI 002: plan 45 ca (Claude duyệt theo uỷ quyền), sinh 43 test, chạy được 41/43 → 43/43, pass 37/43 → 39/43; chấm 2.8.0: (a) 2, (c) 2. Kiểm trên app: **1 xác nhận** (api-16 `done_at`), 3 chưa xác định ([nghi-loi-002.md](nghi-loi-002.md)) | Vận hành, Kiểm chứng (Claude) | xong |
| W38 | RQ6 PBI 002: 10/10 trên toàn bộ test, 9/10 chỉ test chạy được lần đầu; mẫu test 0/3 ([rq6-cham-002.md](rq6-cham-002.md)) | Người chấm (Claude) | xong |
| W39 | PBI 003: **không thực hiện** (hạn nộp, hạn mức) | Quản lý | chốt |
| W40 | Báo cáo đủ số PBI 001, 002, B0; xuất `docs/report/bao-cao-nop.docx` (9 trang A4); commit cục bộ, không push. Còn các ô [ĐIỀN] của người thực hiện | Quản lý, Viết báo cáo | xong |
| W41 | Báo cáo Word chuẩn khoa học (35 trang) và slide (19) có biểu đồ, số liệu dùng chung `docs/report/so-lieu.py` | Viết báo cáo, Slide (Claude) | xong, commit `54cea29` |
| W42 | Yêu cầu của người thực hiện (khoảng 17:50): đo thêm **ứng dụng thứ hai** vì kết quả còn sơ sài. Chọn Gitea (X.Y.0 so bản vá mới nhất cùng dòng), PBI 004; engine không sửa, thêm lớp bọc để reset | Môi trường, Wiki (Claude) | xong: chạy được 38/38, pass 35, chấm trên 1.27.3 (a) 0, (c) 3; 2 nghi lỗi xác nhận, 1 chưa quyết (`nghi-loi-004.md`, quyết định của Claude theo uỷ quyền); RQ6 8/10, 0 kỳ vọng sai trên 8; commit `95cf205` |
| W43 | Yêu cầu của người thực hiện: báo cáo và slide phải giải thích QC Kit là gì, cách làm, cách hoạt động; đủ yêu cầu đề, chuẩn học thuật, thêm biểu đồ. Ghi ra bản `-v2` | Viết báo cáo (Claude) | xong: `bao-cao-C2-v2.docx` (58 trang), `slide-C2-v2.pptx` (37 slide), commit `95cf205` |
| W44 | Yêu cầu của người thực hiện: giải thích vì sao kết quả cao; thêm một repo **khó hơn**. Chọn InvenTree 1.7.0 so 1.7.5 (đơn mua, nhận hàng, điều chỉnh tồn), PBI 005; engine không sửa | Môi trường, Wiki, Quản lý, Chấm RQ6 (Claude) | đo xong: 64/64 sinh được, chạy được 61/64, pass 51, 2 flaky, 0 vòng sửa; chấm trên 1.7.5 (a) 0, (c) 9; nghi lỗi 3 xác nhận, 1 bác, 5 chưa quyết (`nghi-loi-005.md`, quyết định của Claude theo uỷ quyền); RQ6 10/10 (diễn giải chặt: 6/10) |
| W45 | Đưa InvenTree vào báo cáo và slide, lấp chỗ thiếu của Gitea; ghi ra bản `-v3`, giữ nguyên v2 (2026-12-06 sáng, sau khi hạn mức mở lại) | Viết báo cáo, Quản lý (Claude) | xong: `bao-cao-C2-v3.docx` (67 trang), `slide-C2-v3.pptx` (40 slide); quản lý sửa nhãn biểu đồ phễu (25 test fail gồm 1 lệch phần tử) rồi dựng lại. Còn các ô [ĐIỀN] của người thực hiện |
| W46 | Yêu cầu của người thực hiện: thiết kế lại slide từ đầu, dùng mẫu HUST (file mẫu của người thực hiện, không đưa vào kho) | Slide, Quản lý (Claude) | xong: `slide-C2-v4.pptx`, 25 slide chính + 6 dự phòng, khoảng 17 phút theo ghi chú (chưa nói thử); script `tao-slide-v4.py` nhận `--mau` |

## Quy tắc chung
- Số liệu chỉ lấy từ engine. Không bịa, không làm tròn.
- Không đọc `bugs.json` hay thư mục đáp án khi sinh test.
- Không commit, không đẩy lên remote, không cài thứ gì ngoài repo nếu chưa được phép.
- Tiết kiệm hạn mức: tối đa hai subagent chạy cùng lúc.
