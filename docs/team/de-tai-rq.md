# Đề C2: câu hỏi nghiên cứu và cách đo trên Vikunja

Trạng thái: **người dùng đã duyệt ngày 2026-12-05** (RQ1–RQ5, H1, H2). Sau khi engine sửa xong (W8) thì gộp vào [SPEC](../SPEC.md) mục 10. Cài Schemathesis cho RQ5 vẫn cần xin phép riêng.

**Đề C2:** "Sinh test API và test giao diện từ đặc tả. Sinh test từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright); đo tỉ lệ chạy được và số lỗi phát hiện."

**Đối tượng đo:** Vikunja 2.7.0, hai module Project và Task. Đầu vào: đặc tả **OpenAPI 3.1** của API v2 (`/api/v2/openapi.json`) và wiki viết từ tài liệu chính thức. Đổi từ Swagger 2.0 của API v1 ngày 2026-12-05 (người dùng trả lời "ok" cho đề xuất); đã chạy thử vài thao tác trên 2.7.0, chưa thử trên 2.8.0.

## 1. Câu hỏi nghiên cứu

| RQ | Câu hỏi | Liên hệ C2 | Mức |
|---|---|---|---|
| RQ1 | Test API và test giao diện sinh từ đặc tả bằng QC Kit có tỉ lệ chạy được bao nhiêu? | "đo tỉ lệ chạy được" | Chính |
| RQ2 | Các bộ test đó phát hiện được bao nhiêu lỗi? | "đo số lỗi phát hiện" | Chính |
| RQ3 | So với Claude Code không dùng skill, cùng đầu vào, QC Kit làm hai số trên thay đổi thế nào? | Giá trị của sản phẩm | Chính |
| RQ4 | Vòng sửa test tăng tỉ lệ chạy được bao nhiêu, và đổi lại điều gì? | Độ tin của tỉ lệ chạy được | Phụ, không tốn thêm phiên |
| RQ5 | Với phần API, QC Kit bắt được gì mà Schemathesis không bắt, và ngược lại? | Mốc so sánh không dùng LLM | Phụ, nếu cài được Schemathesis |
| RQ6 | Test sinh ra khớp đặc tả đến mức nào? (**thêm, người dùng duyệt 2026-12-05**; đọc ngay sau RQ1) | Test chạy được chưa chắc kiểm đúng | Chính, chỉ mô tả |

## 2. Cách trả lời

| RQ | Số đo | Cách lấy | Cần làm trước |
|---|---|---|---|
| RQ1 | Tỉ lệ chạy được = (pass + fail do assertion) ở lần chạy sạch đầu / số test khai báo trong bản đóng băng. Kèm pass rate, flaky, retention. **Tách API và giao diện** | Engine | W8, W16 |
| RQ2 | (a) Ứng viên: test fail ổn định ở 2.7.0 và pass ổn định ở 2.8.0. (b) Lỗi đã xác nhận: ứng viên được người dùng đối chiếu, gom trùng, loại ca do tính năng mới. (c) Báo riêng: nghi lỗi fail ở cả hai bản, xác nhận theo tài liệu | Engine ra (a); người dùng quyết (b), (c) | W6, wiki |
| RQ3 | Số đo của RQ1 và RQ2 cho hai cấu hình: S (dùng skill) và B0 (không skill, một prompt cố định) | Cùng đặc tả, cùng tài liệu, cùng model, cùng trần vòng sửa | Prompt B0 |
| RQ4 | Chênh lệch trước và sau sửa của cùng một phiên: tỉ lệ chạy được, retention, assertion bị đổi, số ứng viên lỗi | Engine, từ phiên S | W8 |
| RQ5 | Ứng viên lỗi API chỉ S bắt, chỉ Schemathesis bắt, cả hai bắt | Chạy máy, không tốn hạn mức Claude | Người dùng cho phép cài |
| RQ6 | Được kiểm đúng = Đúng / (Đúng + Sai + Mâu thuẫn + Chưa kiểm); Kỳ vọng sai = (Sai + Mâu thuẫn) / (Đúng + Sai + Mâu thuẫn). Rút gọn vì hạn nộp: đơn vị là quy tắc [Tài liệu] nêu ở AC, 10 quy tắc mỗi PBI | Người dùng chấm trên [mẫu chốt trước](rq6-mau.md); `bench/vikunja/rq6.mjs` gom bằng chứng và đếm | Mẫu chốt trước khi sinh |

**Phạm vi rút gọn vì hạn nộp 2026-12-06:** mỗi PBI một phiên với plugin, không lặp, không kiểm H1 và H2, không làm RQ5. Quy mô ở mục 3 là thiết kế đầy đủ, chưa thực hiện.

## 3. Quy mô

3 PBI × 2 cấu hình (S, B0) × 3 lần lặp = **khoảng 18 phiên**, phải chạy thử một phiên mỗi cấu hình trước rồi mới chốt. Đơn vị mẫu là một phiên. Báo từng giá trị, trung vị, nhỏ nhất, lớn nhất và Â12 mô tả. Với n = 3 **không kiểm định thống kê**, không viết "có ý nghĩa".

## 4. Giả thuyết (đã duyệt; commit trước khi chạy khối chính)

| ID | Giả thuyết | Ủng hộ khi |
|---|---|---|
| H1 (RQ3) | S phát hiện nhiều lỗi hơn B0 | Â12 ≥ 0,71 trên ít nhất 2/3 PBI và không PBI nào ≤ 0,29 |
| H2 (RQ4) | Vòng sửa tăng tỉ lệ chạy được mà ít mất khả năng bắt lỗi | Tăng ≥ 10 điểm %, số ứng viên lỗi không giảm; nếu trước sửa đã ≥ 90% thì ghi "không đủ khoảng trống" |

Ngoài các trường hợp trên ghi "không kết luận được". RQ1, RQ2, RQ5 chỉ mô tả, không đặt ngưỡng.

## 5. Mối đe dọa tính hợp lệ

| Đe dọa | Xử lý |
|---|---|
| Tài liệu hiện tại có thể mô tả hành vi mới hơn 2.7.0, làm thổi số lỗi ở RQ2 | Tìm tài liệu cùng thời; đối chiếu tay từng ứng viên |
| Model có thể đã học Vikunja, kể cả các bản sửa | Ghi hạn chế; kỳ vọng phải dẫn câu trích trong tài liệu |
| Phiên quản lý đã mở trang changelog để kiểm số mục sửa lỗi | Phiên viết wiki và phiên sinh test là phiên riêng; PBI và module không chọn theo changelog |
| Guard yêu cầu định dạng của kit, B0 có thể bị loại vì định dạng | Prompt B0 nêu cùng yêu cầu định dạng; báo số test bị loại theo từng lý do |
| Một người vừa làm kit, vừa duyệt plan, vừa xác nhận lỗi | Ghi hạn chế; nếu có người thứ hai, nhờ gán nhãn lại một phần |
| Người viết wiki đã chạy thử app trước và trong lúc viết kịch bản; vài kịch bản chạm chỗ app lệch tài liệu (KB-P02, P10, P11, T08, T11) | Quan sát hành vi đã tách khỏi wiki; nên viết lại kịch bản bằng phiên mới chỉ đọc wiki đã tách. Chỗ lệch thấy khi viết wiki không tính là lỗi công cụ phát hiện nếu không có test fail |
| Chỉ một app, hai module | Không khái quát ra ngoài phạm vi này |

## 6. Ý tham khảo: lấy và bỏ

| Lấy | Bỏ |
|---|---|
| Wiki dẫn nguồn, kịch bản Given/When/Then kèm dữ liệu | Tỉ lệ chạy được = pass / tổng |
| Số liệu tách API và giao diện | Chạy lại test fail cho tới khi ổn |
| Kiểm schema phản hồi theo đặc tả | AI phân loại rồi đếm luôn là lỗi |
| Duyệt plan trước khi sinh | Truy vấn database thật lấy dữ liệu; TFS, Excel, MTM |

## 7. Cơ sở tham khảo

Mức đọc lấy theo [PRD](../PRD.md) mục 7. **Phải đọc bản gốc trước khi trích trong bài nộp.**

| Nguồn | Gợi ý cho | Mức đã đọc |
|---|---|---|
| [Guidelines for Empirical Studies in SE involving LLMs](https://arxiv.org/abs/2508.15503) | RQ3, RQ5 (có baseline, gồm baseline không LLM), ghi phiên bản model, lặp lại | Phần lớn |
| [WFC/WFD](https://arxiv.org/abs/2509.01612) | RQ2 (gom trùng lỗi, đo trên test chạy lại được), thống kê | Một phần |
| [TESSARA](https://arxiv.org/pdf/2610.25601) | RQ1 (chạy được và ổn định) | Chỉ đoạn trích |
| [All Smoke, No Alarm](https://arxiv.org/html/2606.18168v1) | RQ1, RQ4 (test chạy được nhưng assertion yếu) | Chỉ đoạn trích |
| [Playwright Test Agents](https://playwright.dev/docs/test-agents) | RQ4 (healer được phép bỏ qua test) | Trang tài liệu |
