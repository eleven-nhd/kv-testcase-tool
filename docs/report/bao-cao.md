# Sinh test API và test giao diện từ đặc tả bằng Claude Code: thiết kế QC Kit và cách đo trên Vikunja

**Báo cáo đề tài C2.** Đề bài: "Sinh test API và test giao diện từ đặc tả. Sinh test từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright); đo tỉ lệ chạy được và số lỗi phát hiện."

- Người thực hiện: [ĐIỀN: họ tên, mã học viên]
- Lớp, môn học: [ĐIỀN: lớp, môn]
- Giảng viên: [ĐIỀN: họ tên giảng viên]
- Ngày nộp: 2026-12-06

> **Trạng thái bản này:** đã đo PBI 001 và 002; PBI 003 không thực hiện. Nghi lỗi, chấm RQ6 và duyệt plan PBI 002 do **các phiên Claude** làm theo uỷ quyền của người thực hiện, **không phải người**.

## Tóm tắt

Đề tài xây dựng **QC Kit**, một plugin cho Claude Code (công cụ lập trình dùng mô hình ngôn ngữ của Anthropic), để sinh test cho REST API và giao diện web từ đặc tả bằng Playwright (thư viện tự động hóa kiểm thử). Claude đọc đặc tả, lập kế hoạch, viết và sửa test; một **engine** viết bằng Node, không gọi mô hình ngôn ngữ, đóng băng bộ test, chạy, phân loại kết quả và tính số. Đối tượng đo là Vikunja 2.7.0, một ứng dụng quản lý công việc mã nguồn mở; bộ test được chạy lại trên 2.8.0 để tìm ứng viên lỗi. Vì hạn nộp, mỗi hạng mục yêu cầu chỉ một phiên sinh test, không lặp, không kiểm giả thuyết; kết quả chỉ mang tính mô tả.

Hạng mục 001 (vòng đời dự án và phân quyền) sinh 56 test (45 API, 11 giao diện), chạy được 55/56 trước sửa và 56/56 sau một vòng sửa. Hạng mục 002 (công việc) có plan 45 ca, sinh được 43 test (33 API, 10 giao diện), chạy được 41/43 trước sửa và 43/43 sau một vòng sửa. So 2.7.0 với 2.8.0 cho 0 và 2 ứng viên lỗi, chưa ứng viên nào được xác nhận. Sau khi kiểm lại trên 2.7.0, **1 lỗi được xác nhận** (ở 002: khi tạo công việc đã hoàn thành, ngày hoàn thành do client gửi được lưu, trái đặc tả); so hai phiên bản không bắt được lỗi này vì test fail ở cả hai. Ở 001 không lỗi nào được xác nhận.

Một phiên đối chứng không plugin (B0) trên 001 chạy được 81/81, làm lộ cùng 5 hành vi fail như QC Kit, 0 ứng viên và 0 lỗi xác nhận: **trong phiên này không đo được lợi thế nào của QC Kit về tỉ lệ chạy được và số lỗi**. Trên mẫu 20 quy tắc của hai hạng mục, bộ test QC Kit được kiểm đúng 20/20 (chỉ tính test chạy được lần đầu: 19/20). Duyệt plan 002, kiểm lại nghi lỗi và chấm khớp do Claude làm theo uỷ quyền; cùng họ mô hình đã sinh test nên kém tin cậy hơn người.

## 1. Bài toán và câu hỏi nghiên cứu

Cho đặc tả của một ứng dụng web (đặc tả **OpenAPI**, tức file mô tả các endpoint của API, cùng tài liệu nghiệp vụ và kịch bản người dùng), cần sinh test tự động và trả lời hai điều đề bài yêu cầu: test sinh ra có chạy được không, và phát hiện được bao nhiêu lỗi. Khó khăn là test chạy được hay pass chưa chắc kiểm đúng điều đặc tả yêu cầu: mô hình có thể bịa kỳ vọng, hoặc viết kỳ vọng theo hành vi hiện tại của ứng dụng khiến lỗi sẵn có được coi là đúng. Vì vậy đề tài hỏi thêm về độ khớp đặc tả (RQ6).

| Mã | Câu hỏi | Trạng thái trong báo cáo này |
|---|---|---|
| RQ1 | Test API và giao diện sinh bằng QC Kit có tỉ lệ chạy được bao nhiêu? | Đo, mỗi hạng mục một phiên |
| RQ2 | Các bộ test đó phát hiện bao nhiêu lỗi? | Đo; nghi lỗi do phiên Claude quyết theo uỷ quyền (thiết kế: người xác nhận) |
| RQ3 | So với Claude Code không dùng plugin, cùng đầu vào, hai số trên thay đổi thế nào? | Đo một phiên đối chứng (B0), chỉ trên hạng mục đầu; chỉ mô tả |
| RQ4 | Vòng sửa test tăng tỉ lệ chạy được bao nhiêu, đổi lại điều gì? | Mô tả từ chính các phiên đã chạy |
| RQ5 | Với phần API, QC Kit bắt được gì khác Schemathesis (công cụ kiểm thử API không dùng mô hình ngôn ngữ)? | **Không thực hiện** |
| RQ6 | Test sinh ra khớp đặc tả đến mức nào? | Mẫu nhỏ, phiên Claude chấm (giấu tên ở PBI 001); **không có người chấm** |

RQ1–RQ5 cùng hai giả thuyết **H1** (dùng plugin phát hiện nhiều lỗi hơn không dùng) và **H2** (vòng sửa tăng tỉ lệ chạy được mà ít mất khả năng bắt lỗi) được duyệt ngày 2026-12-05; RQ6 được bổ sung cùng ngày. Thiết kế ban đầu gồm 3 hạng mục × 2 cấu hình × 3 lần lặp (khoảng 18 phiên, chưa kể chạy thử và dự phòng), so sánh bằng trung vị, khoảng giá trị và cỡ hiệu ứng Vargha–Delaney Â12. Do hạn nộp và hạn mức gói Claude Pro, đề tài **không lặp, không kiểm H1 và H2, không làm RQ5, không có người chấm** (xem 3.1); cách chấm cũng **chưa được chốt qua một phiên chạy thử (pilot) riêng**.

## 2. Công trình liên quan

Trong dự án này chỉ [8] được đọc toàn văn (bản HTML, không xem hình, do một phiên Claude kiểm trích dẫn đọc), các bài khác đọc một phần hoặc tóm tắt; mức đọc ghi ở mục Tài liệu tham khảo. Trang arXiv của [4]–[7] không ghi nơi đăng; nơi đăng của các bài còn lại chưa đối chiếu kỷ yếu. Lần tra chỉ gồm một số lượt tìm kiếm, không phải tổng quan hệ thống.

- **Sinh test REST API bằng mô hình ngôn ngữ:** đã có nhiều công cụ, ví dụ AutoRestTest [10]. WFC/WFD [6] bàn cách so sánh công cụ kiểm thử REST và yêu cầu so trên test sinh ra.
- **Chất lượng test do mô hình viết:** All Smoke, No Alarm [8] phân tích tĩnh (khớp mẫu trên diff) 86.156 bản vá của file test trong pull request do agent viết và thấy 80,2% có tín hiệu kiểm tra yếu hoặc không có (không chạy test, không xét kỳ vọng đúng sai). TESSARA [7] đo tỉ lệ script chạy được và mức trạng thái đích khớp ý định (do mô hình phán). Qi và cộng sự [4] coi một test đủ về hành vi khi vừa thực hiện hành vi mà yêu cầu nêu, vừa kiểm đúng kết quả; trong cấu hình có tỉ lệ pass cao nhất của họ (Codex với DeepSeek-V4.1-Flash, chỉ ẩn mã của hành vi đích; trung bình 8 dự án), 82,8% số ca pass nhưng chỉ 33,8% số ca vừa pass vừa diệt hết các lỗi cấy mà test của lập trình viên diệt được.
- **Kỳ vọng đúng hay sai:** Konstantinou và cộng sự [5] (GPT-3.5, Java) thấy khi được đưa mã nguồn, mô hình có xu hướng sinh kỳ vọng theo hành vi thực của mã hơn là hành vi mong đợi. SATORI [2] đo độ chính xác của kỳ vọng sinh từ OpenAPI so với đáp án gán tay, ở mức trường phản hồi.
- **Phân loại test fail:** Khan và cộng sự [3] tách test fail do lỗi thật khỏi test fail do viết sai hoặc hiểu sai đặc tả. RESTestBench [9] nêu rằng không thể tự động phân biệt hai trường hợp này.
- **Phương pháp:** Baltes và cộng sự [1] hướng dẫn nghiên cứu thực nghiệm với mô hình ngôn ngữ: ghi phiên bản mô hình, lặp lại, có mốc so sánh, quy trình người gán nhãn.

Các số đo ở mục 5 là **tự định nghĩa hoặc phỏng theo** các bài trên. Không bài nào đã kiểm đo đúng trường hợp của đề tài (plugin agent sinh test Playwright từ OpenAPI và tài liệu).

## 3. Công cụ: thiết kế QC Kit

### 3.1 Luồng làm việc

Đơn vị công việc là một **PBI** (hạng mục yêu cầu, gồm mô tả và các tiêu chí chấp nhận đánh số AC1, AC2...). **Skill** là lệnh đóng gói sẵn chỉ dẫn cho Claude.

| Bước | Ai (theo thiết kế) | Việc | Sản phẩm |
|---|---|---|---|
| `/qc:analyze` | Claude | Đọc PBI, đặc tả, wiki; đề xuất ca test dạng Given/When/Then (cho trước, khi, thì), kèm dữ liệu và nguồn của từng kỳ vọng. Không viết test | Đặc tả test và kế hoạch (plan) |
| Duyệt | **Người** | Đọc plan, đổi trạng thái thành đã duyệt; Claude không được tự đặt | Plan đã duyệt |
| `/qc:generate` | Claude | Viết test Playwright theo plan; không chạy | File test |
| `/qc:run-test` | Claude gọi engine | Đóng băng bộ test, chạy, sửa lỗi script có giới hạn (tối đa 2 vòng), ghi nghi lỗi | Kết quả chạy |
| `/qc:update-result` | Claude gọi engine; **người** xác nhận | Báo cáo theo từng AC, áp quyết định xác nhận hoặc bác nghi lỗi | Báo cáo |

Ba **agent phụ** (Claude chạy trong ngữ cảnh riêng, chỉ đọc) lo phân tích PBI, phản biện plan trước khi trình người duyệt (tối đa một vòng sửa) và đánh giá kết quả chạy. Nội dung chỉ dẫn (prompt) nằm trong các file skill và agent của kho mã.

**Vai trò của AI và người.** Theo thiết kế, Claude Code phân tích, phản biện plan, sinh và sửa test, gom nghi lỗi; engine đóng băng, chạy, phân loại và tính số; người duyệt PBI, kịch bản, plan, quyết nghi lỗi và chấm độ khớp đặc tả. Người thực hiện chịu trách nhiệm nội dung nộp. Claude còn hỗ trợ viết plugin và engine, soạn wiki và kịch bản, tra tài liệu, phản biện thiết kế và **viết bản nháp báo cáo này**.

**Lần đo này khác thiết kế.** Người thực hiện tự duyệt PBI, kịch bản và plan PBI 001. Khoảng 11:35 ngày 2026-12-05, người thực hiện uỷ quyền cho Claude tự kiểm, đánh giá và chốt, không hỏi lại. Từ đó **Claude, không phải người**, quyết nghi lỗi, chấm RQ6, duyệt plan PBI 002 (không có người xem) và commit cục bộ. Cùng họ mô hình sinh test và chấm nên độ tin cậy thấp hơn người chấm.

### 3.2 Engine

Engine là chương trình dòng lệnh, chạy lại trên cùng dữ liệu thì tính cùng cách. Các lệnh chính:

- `doctor`: kiểm môi trường, khởi động, đưa ứng dụng về trạng thái sạch, tạo dữ liệu mẫu.
- `snapshot`: chụp cấu trúc trang để biết tên các phần tử trên giao diện.
- `guard`: kiểm tĩnh mã test, cấm các thủ thuật làm test xanh giả (bỏ qua test, bọc `try/catch` quanh phép kiểm, so một giá trị với chính nó, gọi thẳng đường dẫn xóa dữ liệu...).
- `freeze`: **đóng băng** bộ test gốc (lưu bản sao và mã băm); đây là mẫu số của mọi tỉ lệ.
- `run`, `report`: chạy trên ứng dụng sạch ít nhất 2 lượt, phân loại từng test, tính số.
- `score`: chạy bộ đã đóng băng và bộ sau sửa trên một phiên bản khác của ứng dụng.

### 3.3 Wiki của ứng dụng và truy vết nguồn

Đặc tả OpenAPI không nói hết quy tắc nghiệp vụ, nên đề tài dùng thêm một **wiki** (bộ trang Markdown) viết từ tài liệu chính thức của Vikunja. Mỗi mục mang một nhãn:

| Nhãn | Được dùng để |
|---|---|
| Tài liệu | Làm kỳ vọng. Mỗi quy tắc có mã, đường dẫn bản tải trang gốc, URL và câu trích nguyên văn |
| Quan sát (từ ứng dụng 2.7.0) | Chỉ để biết cách thao tác, định vị phần tử, chuẩn bị dữ liệu |
| Chưa rõ | Không làm kỳ vọng; chuyển thành câu hỏi |

Skill đọc trang mục lục rồi chỉ đọc trang liên quan; thiếu trang quy tắc thì phải dừng, không lấp bằng hiểu biết sẵn có. Trong thư mục dùng để đo, skill còn dùng một **đồ thị cấu trúc của wiki** do công cụ Graphify (bản 0.9.111) dựng, không gọi mô hình, chỉ để **tìm trang cần đọc**, không làm nguồn kỳ vọng; nó được thêm trước khi sinh bất kỳ test đo nào. **Chưa có phép đo nào về việc nó có cải thiện kết quả hay không.**

Chuỗi truy vết mong muốn: câu trích trong tài liệu → mã quy tắc → ca test trong plan → **assertion** (phép kiểm một giá trị mong đợi) trong mã test → kết quả chạy → nghi lỗi → quyết định (theo thiết kế là của người). Mỗi assertion về nghiệp vụ phải kèm chú thích nguồn `// spec: <nguồn>`. Hai lệnh `wiki` và `trace` (mới thêm, chỉ báo cáo, skill chưa tự gọi) kiểm bằng máy xem câu trích và mã nguồn dẫn có tồn tại và được phép làm kỳ vọng. Đạt hai lệnh này chỉ chứng minh **truy được nguồn**, không chứng minh kỳ vọng đúng nội dung.

Với PBI 001, `trace` chạy **sau khi chạy test, trên bản sao** thư mục đo: truy được nguồn cho 106/117 kỳ vọng trong plan và 222 trong 372 assertion của bản đóng băng (134 thiếu chú thích; phần còn lại ghi theo dạng lệnh không đọc được); test chạy được dẫn tới đủ 12/12 tiêu chí và 28/28 quy tắc.

### 3.4 Chống chép hành vi ứng dụng và chống rò đáp án

| Nguy cơ | Biện pháp | Mức bảo đảm |
|---|---|---|
| Kỳ vọng chép theo hành vi ứng dụng | Kỳ vọng chỉ từ PBI, OpenAPI, quy tắc nhãn Tài liệu; mục Quan sát và bản chụp trang bị cấm làm kỳ vọng | Quy tắc trong chỉ dẫn, không cưỡng chế được hoàn toàn |
| Sửa test cho xanh | Phép kiểm fail là kết quả, không được sửa; test đã pass hoặc fail do phép kiểm ở lần chạy đầy đủ đầu (không chập chờn) mà bị đổi thân thì engine loại | Engine, còn kẽ hở (mục 4.3) |
| Mất test khó khỏi mẫu số | Mẫu số lấy từ bản đóng băng; đóng băng nhiều lần bị cảnh báo | Engine |
| Biết trước lỗi đã sửa ở bản sau | Khi viết wiki cấm đọc changelog, trang phát hành, issue, commit, mã nguồn, bộ test có sẵn của Vikunja và phiên bản khác | Quy tắc |
| Phiên sinh test thấy đáp án | Chạy trong thư mục sao chép nằm ngoài kho mã, chỉ có plugin, đặc tả, wiki, PBI và một file chạy 2.7.0; không có mã nguồn ứng dụng, không có cấu hình 2.8.0; chấm trên 2.8.0 làm ngoài phiên | Thư mục tách riêng **không phải sandbox** (môi trường cô lập); phải kiểm nhật ký phiên |

## 4. Đối tượng đo và dữ liệu

### 4.1 Ứng dụng

**Vikunja** (quản lý dự án và công việc; backend Go, giao diện Vue; giấy phép AGPL-3.0-or-later; chạy bằng một file trên Windows, dữ liệu SQLite; kho mã khoảng 177 MB theo GitHub ngày 2026-12-04). Bản đo là **2.7.0** (phát hành 2026-10-02), bản đối chiếu là **2.8.0** (2026-11-05). API được test là API v2, đặc tả OpenAPI 3.1 do chính bản 2.7.0 cung cấp, gồm 138 đường dẫn và 204 thao tác. Các ứng dụng nhỏ dùng khi phát triển công cụ không được lấy làm số liệu.

### 4.2 Đầu vào

| PBI | Nội dung | Số AC | Kịch bản được trỏ tới |
|---|---|---|---|
| 001 | Vòng đời dự án (project) và phân quyền | 12 | KB-P01–P32 |
| 002 | Công việc (task): tạo, sửa, hoàn thành, ngày, lặp, nhân bản, xóa | 11 | KB-T01–T27 |
| 003 | Nhãn, danh sách, sắp xếp, lọc, tìm, nhập nhanh | 11 | KB-T28–T48 |

Wiki có 80 kịch bản (55 API, 25 giao diện) cho 34 tiêu chí; 77 trên 83 quy tắc của hai phần Project và Task có kịch bản. Kịch bản do Claude viết lại từ tài liệu, người thực hiện duyệt ngày 2026-12-05. Máy đã kiểm sự tồn tại của các tham chiếu quy tắc, thao tác API và 101/101 câu trích khớp bản tải trang gốc; **chưa kiểm cách diễn giải từng quy tắc**. Dữ liệu mẫu được tạo lại trên ứng dụng sạch: ba người dùng (chủ sở hữu, quyền ghi, quyền đọc), hai dự án cha con, ba công việc, một nhãn.

### 4.3 Kiểm chứng công cụ (không phải kết quả đo)

- Bộ test của chính engine đạt **122/122** và đạt kiểm kiểu tại commit `1ad8601`. Sau khi thêm lệnh `wiki`, `trace` và tích hợp Graphify, bản commit `c3b6c58` đạt **128/128**, kiểm kiểu đạt (engine dùng để đo: xem mục 10).
- Một phiên Claude khác phản biện độc lập và tìm ra nhiều cách làm sai số liệu (ví dụ test không chạy phép kiểm nào vẫn pass, đóng băng lại làm xóa lịch sử); phần lớn đã sửa, một số chỉ sửa một phần.
- Trên Vikunja thật, engine được thử bằng test viết tay: các bước chạy hoạt động, test cố ý sai và test gọi đường dẫn xóa dữ liệu bị xử lý đúng, chạy được trên 2.8.0, chấm trên "biến thể" trùng bản gốc cho 0 ứng viên.
- **Kẽ hở còn lại:** phép kiểm yếu vẫn được tính; định vị sai phần tử kèm phép kiểm "phải ẩn" vẫn pass; test không thấy phần tử hoặc lỗi script có thể được viết lại thành phép kiểm khác rồi pass (có bảng cảnh báo, người phải đọc); `guard` chỉ kiểm tĩnh; mã băm chỉ chống sửa tay vô ý.

## 5. Phương pháp đo

### 5.1 Quy trình một phiên

Trong báo cáo, "một phiên" của một PBI là một lượt đi hết quy trình trong thư mục tách riêng, bằng phiên Claude mới (các lệnh có thể nằm ở các phiên Claude khác nhau): phân tích → người duyệt plan nguyên trạng hoặc yêu cầu sửa → sinh test → đóng băng và chạy trên 2.7.0 → sửa có giới hạn → báo cáo → chấm ngoài phiên trên 2.8.0 (3 lượt) → đọc từng ứng viên và nghi lỗi. Các bước của người là theo thiết kế (thực tế: 3.1). Bắt đầu từ PBI 001; PBI 002 và 003 chỉ chạy nếu còn hạn mức.

Đối chứng **B0** (một phiên, chỉ PBI 001) là Claude Code không dùng plugin. Thư mục làm việc có cùng engine, OpenAPI, wiki, PBI và cấu hình (khác cổng), không có plan, skill hay đồ thị Graphify. Hai prompt cố định ở `bench/vikunja/b0/` mang theo ràng buộc định dạng của engine, quy tắc nguồn của kỳ vọng và giới hạn 2 vòng sửa. **Prompt được viết sau khi đã thấy kết quả của QC Kit.**

### 5.2 Số đo tự động (định nghĩa theo mã engine)

**N** là số test khai báo trong bản đóng băng, đếm tĩnh, gồm cả file bị `guard` loại. **Lần chạy đầy đủ** là lần không gặp lỗi môi trường. **Trước sửa** là lần chạy đầy đủ đầu tiên trên đúng bản đóng băng; **sau sửa** là lần chạy cuối. Loại kết quả của một test lấy từ **lượt chạy đầu** trên ứng dụng sạch. Mọi số được tách **API** và **giao diện**.

| Số đo | Định nghĩa |
|---|---|
| Tỉ lệ chạy được | (pass + fail do phép kiểm, `assertion_failure`) / N |
| Chạy được, gồm lệch phần tử | Thêm `element_mismatch` (phép kiểm giao diện không thấy phần tử hoặc thấy nhiều phần tử) vào tử số; in cạnh số trên |
| Pass | Số test pass / N |
| Pass ổn định | Pass ở mọi lượt và không chập chờn / N |
| Chập chờn (flaky) | Test đổi loại kết quả giữa các lượt hoặc phải thử lại / N |
| Giữ lại (retention) | Test không bị loại (`rejected`) và không mất (`missing`) / N; kèm số test bị đổi thân |

Không tính là chạy được: lỗi định vị khi thao tác, lỗi script, lỗi khung chạy, quá giờ, không nạp được file, bị loại, bị bỏ qua, bị mất, và pass mà không phép kiểm nào thật sự chạy. Chạy được **không** có nghĩa là kiểm đúng.

### 5.3 Số lỗi phát hiện

Mỗi test được so giữa 2.7.0 và 2.8.0; "ổn định" là mọi lượt cho cùng một loại.

| Nhóm | Điều kiện | Ý nghĩa |
|---|---|---|
| (a) Ứng viên lỗi | Fail ổn định (`assertion_failure` hoặc `element_mismatch`) ở 2.7.0, pass ổn định ở 2.8.0 | Có thể là lỗi đã được sửa, **chưa phải lỗi** |
| (c) Fail cả hai | Fail ổn định ở cả hai | Có thể là lỗi còn tồn tại, hoặc test sai |
| Khác | Pass cả hai; pass ở bản cũ nhưng fail ở bản mới; chập chờn; không chạy được | Báo số lượng |

Bộ gốc và bộ sau sửa được chấm riêng, không cộng. Engine so **loại** kết quả, không so nguyên nhân, nên phải đọc từng ca. **Lỗi đã xác nhận** là ca người đối chiếu với tài liệu và quyết định đúng là ứng dụng sai, đã gom trùng, đã loại khác biệt do tính năng mới; nghi lỗi chỉ đến từ test chập chờn đếm riêng. Ở lần đo này, việc đối chiếu do một phiên Claude làm theo uỷ quyền, với ba mức: xác nhận, bác, chưa xác định. Mỗi test fail được ghi nguyên nhân: ứng dụng lệch đặc tả (APP), kỳ vọng sai (KV), lỗi tích hợp như dữ liệu hoặc định vị (TH), chưa xác định (CX).

### 5.4 Độ khớp đặc tả (RQ6, chấm theo câu trích)

Đơn vị chấm là **một quy tắc nhãn Tài liệu nêu trong AC** của PBI, kèm mã và câu trích (vì hạn nộp, rút gọn so với thiết kế chấm theo từng vế kiểm được). Mỗi PBI lấy 10 quy tắc (PBI 001 và 002 đều là 10 trong 28) theo thứ tự băm SHA-256 với hạt giống cố định, chốt ngày 2026-12-05 trước khi có plan và test của bất kỳ phiên đo nào. Nguồn làm chuẩn: quy tắc nhãn Tài liệu, OpenAPI, AC trong PBI, quy ước kiểm của bộ kịch bản.

Mỗi phép kiểm được gắn nhãn: **khớp** (nguồn suy ra đúng kỳ vọng); **trái** (nguồn nói ngược); **không căn cứ** (không nguồn nào nêu, kể cả đòi chặt hơn nguồn); **lỏng** (kiểm ít hơn nguồn đòi); **không phán được** (nguồn mơ hồ). Phép kiểm chỉ để chuẩn bị không tính. Từ đó mỗi quy tắc có một trạng thái: **Đúng** (có phép kiểm khớp, không có trái hay không căn cứ); **Sai** (có trái hoặc không căn cứ, không test nào khác kiểm đúng; khớp lẫn trái trong cùng một test cũng là Sai); **Mâu thuẫn** (một test kiểm đúng, test khác kiểm sai); **Chưa kiểm** (kể cả chỉ kiểm lỏng); **Chưa xác định** (loại khỏi tử và mẫu, báo số lượng).

- **Được kiểm đúng** = Đúng / (Đúng + Sai + Mâu thuẫn + Chưa kiểm)
- **Kỳ vọng sai** = (Sai + Mâu thuẫn) / (Đúng + Sai + Mâu thuẫn)

Báo hai lớp: trên toàn bộ test trong bản đóng băng gốc, và chỉ trên test chạy được. Cách chấm theo quy tắc không thấy được kỳ vọng bịa nằm ngoài mọi quy tắc, nên cần chấm thêm một mẫu test nhỏ.

Thiết kế là người chấm, trước khi xem kết quả chạy. **Thực tế:** các phiên Claude chấm, không được đưa kết quả chạy. PBI 001: hai bộ (QC Kit, B0) dưới nhãn X, Y, khóa mở sau, chấm sau khi test đã chạy; giấu tên chỉ ở nhãn bộ, cách đặt tên file và văn phong vẫn khác. PBI 002: chỉ một bộ nên không giấu tên. Mỗi bộ chấm thêm một mẫu 3 test, chọn theo băm SHA-256. Phiếu: `docs/team/rq6-cham.md`, `rq6-cham-002.md`.

## 6. Kết quả

Số đo tự động lấy nguyên từ đầu ra của engine. PBI 003: không thực hiện.

### 6.1 Các phiên đã chạy

Mọi phiên chạy ngày 2026-12-05 trong thư mục đo tách riêng, mô hình `claude-sonnet-5-5`, Claude Code 2.1.334, mức suy luận (effort) high. PBI 002 dùng cùng plugin và engine đã đo PBI 001 (bản sau khi thêm câu vào skill).

| Bước | PBI 001 | PBI 002 |
|---|---|---|
| Phân tích | 10:24:48–10:37:44. Trước đó hai lần không dùng: một lần chết do phiên điều khiển kết thúc, một lần chủ động dừng để thêm Graphify. Một lệnh bị từ chối quyền | 11:43:15–11:46:59 (28 lượt hội thoại), ngắt vì hạn mức; nối lại 15:18:13–15:26:33 (41 lượt). Một lệnh `python -c` bị từ chối, phiên làm tiếp bằng Grep, Read |
| Duyệt plan | **Người thực hiện** (trước khi uỷ quyền), nguyên trạng | **Một phiên Claude** theo uỷ quyền, nguyên trạng, không có người xem |
| Sinh test | Lần 1 (10:52:14–10:52:56) dừng vì lệnh `node -e` bị từ chối (đúng luật skill), không ghi file; thêm vào skill một câu về cách tra đặc tả; lần 2 (phiên mới, 10:53:41–10:59:15) sinh 56/56 test, bị từ chối quyền trước khi ghi file danh sách cuối | 15:28:10–15:34:58 (68 lượt, không lệnh nào bị từ chối): 43/45 test |
| Chạy test | 11:00:06–11:12:12, 1 vòng sửa (tối đa 2); được cấp thêm quyền đọc thư mục phiên của chính nó | 15:35:22–15:46:36 (32 lượt), 1 vòng sửa (tối đa 2) |
| Chấm 2.8.0 (ngoài phiên Claude, 3 lượt) | 11:12:37–11:27:52 (`20261205-040022-2.8.0-1`) | 15:46:51–16:03:43 (`20261205-083534-2.8.0-1`) |
| Quyết nghi lỗi (Claude) | Kiểm lại trên 2.7.0, ghi vào engine 11:41 | Kiểm lại trên 2.7.0, ghi vào engine 16:08 |

| Plan | Ca | API | Giao diện | happy | negative | boundary | business-rule | state | Giả định |
|---|---|---|---|---|---|---|---|---|---|
| PBI 001 | 56 | 45 | 11 | 12 | 15 | 6 | 15 | 8 | 5 |
| PBI 002 | 45 | 33 | 12 | 12 | 9 | 5 | 10 | 9 | 5 |

Cả hai plan có ca cho mọi AC; bản sửa sau phản biện của agent phụ **không được phản biện lại**. PBI 002 không sinh được hai ca giao diện: 002-ui-05 (thiếu locator cho ngày bắt đầu, kết thúc) và 002-ui-06 (`guard` cấm `evaluate`), nên AC4 không còn test giao diện; hai ca này nằm ngoài mẫu số N. `guard` sau khi sinh loại 0 test ở cả hai PBI; số cảnh báo "assertion không có chú thích nguồn" là **134** ở PBI 001 và 0 ở PBI 002.

**Kiểm nhật ký:** PBI 001 không thấy đọc ra ngoài thư mục đo, trừ file đầu ra dài của chính phiên; không có chuỗi "2.8.0" hay file ghi quan sát hành vi. Bốn phiên của PBI 002 không đọc ra ngoài thư mục đo, không có chuỗi "2.8.0" hay file quan sát. Phiên chạy của B0: xem mục 8.

### 6.2 RQ1 và RQ4: khả năng chạy, trước và sau sửa

Số đếm trên N, từ `run.json` của lần chạy `20261205-040022` (001) và `20261205-083534` (002); engine đánh dấu mẫu số tin cậy. Cột "chạy được gồm lệch phần tử" trùng cột "chạy được" ở mọi hàng nên lược.

| PBI, lớp | Thời điểm | N | Chạy được | Pass | Pass ổn định | Chập chờn | Giữ lại | Đổi thân |
|---|---|---|---|---|---|---|---|---|
| 001 API | Trước sửa | 45 | 45/45 | 39/45 | 39/45 | 0/45 | 45/45 | 0 |
| 001 API | Sau sửa | 45 | 45/45 | 39/45 | 39/45 | 0/45 | 45/45 | 0 |
| 001 giao diện | Trước sửa | 11 | 10/11 | 9/11 | 9/11 | 1/11 | 11/11 | 0 |
| 001 giao diện | Sau sửa | 11 | 11/11 | 10/11 | 10/11 | 0/11 | 11/11 | 1 |
| 002 API | Trước sửa | 33 | 33/33 | 29/33 | 28/33 | 1/33 | 33/33 | 0 |
| 002 API | Sau sửa | 33 | 33/33 | 29/33 | 28/33 | 1/33 | 33/33 | 0 |
| 002 giao diện | Trước sửa | 10 | 8/10 | 8/10 | 8/10 | 0/10 | 10/10 | 0 |
| 002 giao diện | Sau sửa | 10 | 10/10 | 10/10 | 10/10 | 0/10 | 10/10 | 2 |

Gộp hai lớp: PBI 001 chạy được 55/56 trước và 56/56 sau, pass 48/56 và 49/56; PBI 002 chạy được 41/43 và 43/43, pass 37/43 và 39/43. Trước sửa chỉ có giao diện không chạy được: 001-ui-07 (lỗi khung chạy `net::ERR_ABORTED`, chập chờn), 002-ui-02 và ui-04 (lỗi định vị). ui-07 được thêm hai lệnh chờ; nguyên nhân là suy đoán, lần chạy sau đạt chưa chứng minh được. ui-02, ui-04 chỉ đổi hai dòng locator theo bản chụp trang. Không phép kiểm nào bị đổi, `guard` không loại thay đổi nào. Test chập chờn 002-api-28 do bước chuẩn bị trả 500 (SQLite báo "database is locked"), không sửa.

### 6.3 RQ2: ứng viên lỗi và lỗi được xác nhận

| PBI, bộ | Lớp | N | (a) Ứng viên | (c) Fail cả hai | Pass cả hai | Pass cũ, fail mới | Chập chờn | Không chạy được |
|---|---|---|---|---|---|---|---|---|
| 001 gốc | API | 45 | 0 | 6 | 35 | 4 | 0 | 0 |
| 001 gốc | Giao diện | 11 | 0 | 1 | 8 | 1 | 1 | 0 |
| 001 sau sửa | API | 45 | 0 | 6 | 35 | 4 | 0 | 0 |
| 001 sau sửa | Giao diện | 11 | 0 | 1 | 9 | 1 | 0 | 0 |
| 002 gốc | API | 33 | 2 | 2 | 26 | 2 | 1 | 0 |
| 002 gốc | Giao diện | 10 | 0 | 0 | 7 | 0 | 0 | 3 |
| 002 sau sửa | API | 33 | 2 | 2 | 25 | 2 | 2 | 0 |
| 002 sau sửa | Giao diện | 10 | 0 | 0 | 9 | 0 | 0 | 1 |

Pass cũ, fail mới: ở PBI 001 (api-21, 34, 35, 36, ui-08) đều là thao tác xóa, test đòi mã 3001 hoặc 4002, 2.8.0 trả 3018 hoặc 4040; ở PBI 002 là api-31 (4002 thành 4040 sau khi xóa) và api-13 (2.8.0 trả 422 cho `hex_color` 7 ký tự). Ca giao diện "không chạy được" của PBI 002 là ui-02, ui-04 (bộ gốc, locator hỏng) và ui-12 (2.8.0 không còn hộp xác nhận xóa). Giải thích bằng thùng rác (tài liệu ghi có từ 2.8.0) hay bằng việc 2.8.0 siết kiểm tra là **diễn giải của Claude**, engine chỉ so loại kết quả.

**Quyết định** do phiên Claude kiểm lại theo uỷ quyền, gửi request tới một ứng dụng 2.7.0 riêng (không kiểm qua giao diện), theo ba mức: xác nhận, bác, chưa xác định (APP: ứng dụng lệch đặc tả; KV: kỳ vọng sai). Dấu \* là ca chạm hành vi đã quan sát trước khi sinh test, **không tính cho công cụ**.

| Mã, test | Nguồn của kỳ vọng | Mong đợi / thực tế trên 2.7.0 | Nhóm | Quyết định (Claude) |
|---|---|---|---|---|
| 001-D1\*, api-30 | PRJ-R21: không lưu trữ được dự án mặc định của một người dùng | Từ chối (3013) / 200 | (c) | Chưa xác định, nghiêng APP |
| 001-D2\*, api-31, 32 | PRJ-R24 cấm xóa; trang thùng rác: «You can delete your own default project.» | Từ chối (3012) / 204 | (c) | Chưa xác định cả hai (D2a, D2b); api-31 nghiêng KV |
| 001-D3, api-11 | OpenAPI `hex_color`, `maxLength: 7` | Lưu nguyên 7 ký tự / lưu 6 | (c) | **Bác** (KV) |
| 001-D4, api-39, ui-09 | PRJ-R28: bản sao gồm «sub-projects» | Có dự án con / không có | (c) | Chưa xác định |
| 001-D5\*, api-24 | PRJ-R27, mã 3004 | 403 kèm mã 3004 / 403 không có mã | (c) | Chưa xác định |
| 002-D1\*, api-12 | `percent_done`: «between 0 and 1» | -0.01, 1.01 bị từ chối / lưu nguyên | (c) | Chưa xác định, nghiêng APP |
| 002-D2, api-14 (ca giả định) | `hex_color`: «without the leading '#'» | Không có `#` / PATCH lưu kèm `#` | (a) | Chưa xác định, nghiêng APP |
| 002-D3, api-16 | `done_at`: «Set by the server; ignored on write.», `readOnly` | Bỏ qua giá trị client / tạo task `done=true` thì lưu | (c) | **Xác nhận** |
| 002-D4\*, api-23 | Trang trợ giúp: lặp hằng tháng, tháng ngắn thì dời về ngày cuối | 2030-02-28 / 2030-03-03 | (a) | Chưa xác định, nghiêng APP |

- **002-D3:** tạo task với `done:true` và `done_at` năm 2000 thì đọc lại đúng giá trị đó (API v2 và v1). Ca này không thuộc quan sát cũ và nằm ở nhóm (c), nên **so hai phiên bản không bắt được**. Lý lẽ ngược mạnh nhất: đường tạo có thể cố ý giữ giá trị để nhập dữ liệu, và 2.8.0 vẫn fail.
- **001-D3:** `abcdef12` bị 422, còn `abcdef1` đọc lại `abcdef`. Bác vì không nguồn nào đòi lưu nguyên 7 ký tự (`maxLength` chỉ là giới hạn trên); không khẳng định việc cắt là đúng.
- Các ca chưa xác định do nguồn mâu thuẫn, câu trợ giúp không ghi phiên bản, hoặc nguồn chỉ mô tả mà không nói server phải phản ứng thế nào. Chọn quy ước nguồn khác có thể chuyển một số ca thành xác nhận. Chi tiết: `docs/team/nghi-loi-001.md`, `nghi-loi-002.md`.

Engine ghi PBI 001 (D2 là một bản ghi): xác nhận 0, chờ xem 4, bác 1; AC6, AC9, AC11 "nghi lỗi", AC3 "chưa kiểm đủ", còn lại "xanh". PBI 002: xác nhận 1, chờ xem 3, bác 0; AC5, AC9 "nghi lỗi", AC6 "lỗi đã xác nhận", AC10 "chưa kiểm đủ", còn lại "xanh" (AC4 xanh chỉ với 1 test API). Không nghi lỗi nào chỉ đến từ test chập chờn. **Gộp hai PBI: 1 lỗi được xác nhận; ứng viên (a) 0 và 2, không ứng viên nào được xác nhận.**

### 6.4 RQ6: độ khớp đặc tả trên mẫu

Người chấm là các phiên Claude ở 5.4. "Chạy được" tính theo lần chạy đầy đủ đầu. Mọi hàng đều có 0 quy tắc Sai, 0 Chưa xác định và 0 quy tắc chỉ được kiểm lỏng.

| Bộ | Phạm vi | Đúng | Mâu thuẫn | Chưa kiểm | Được kiểm đúng | Kỳ vọng sai |
|---|---|---|---|---|---|---|
| QC Kit, 001 | Toàn bộ test gốc | 10 | 0 | 0 | 10/10 | 0/10 |
| QC Kit, 001 | Chỉ test chạy được | 10 | 0 | 0 | 10/10 | 0/10 |
| QC Kit, 002 | Toàn bộ test gốc | 10 | 0 | 0 | 10/10 | 0/10 |
| QC Kit, 002 | Chỉ test chạy được | 9 | 0 | 1 | 9/10 | 0/9 |
| QC Kit, gộp | Toàn bộ test gốc | 20 | 0 | 0 | 20/20 | 0/20 |
| QC Kit, gộp | Chỉ test chạy được | 19 | 0 | 1 | 19/20 | 0/19 |
| B0, 001 | Toàn bộ test gốc | 9 | 1 | 0 | 9/10 | 1/10 |
| B0, 001 | Chỉ test chạy được | 9 | 1 | 0 | 9/10 | 1/10 |

- Bỏ 001-ui-07 không đổi trạng thái quy tắc nào (PRJ-R17, PRJ-R18 còn test khác kiểm đúng); B0 chạy được 81/81. Ở PBI 002, bỏ ui-02 và ui-04 làm TSK-R08 thành Chưa kiểm vì chỉ ui-04 kiểm.
- B0 mâu thuẫn ở PRJ-R17: một test giao diện đòi ô thêm task vắng mặt trên dự án lưu trữ, không nguồn nào nêu. QC Kit không có assertion lỏng; B0 có ở một quy tắc (PRJ-R16).
- Mẫu test có kỳ vọng trái hoặc không căn cứ: 0/3 ở cả ba bộ được chấm.
- Chênh lệch giữa QC Kit và B0 **không có ý nghĩa**: phiên chấm coi xóa dự án cháu là suy ra được từ "child projects" (diễn giải 5); chấm khác thì QC Kit cũng là 9/10 ở PBI 001.
- **Hai phiên Claude đánh giá ngược nhau.** Ở mẫu của PBI 001, phiên chấm coi phép kiểm đọc lại `abcdef1` của api-11 là khớp, còn phiên kiểm nghi lỗi bác đúng kỳ vọng đó (D3); theo phiên sau thì mẫu này là 1/3. Báo cáo giữ số của phiếu, không phân xử (PRJ-R10 không nằm trong 10 quy tắc mẫu). Nhẹ hơn, ở PBI 002 phiếu chấm api-14 là khớp nhưng ghi rằng cách hiểu khác về câu nguồn có thể ra "không phán được", còn nghi lỗi tương ứng (002-D2) để chưa xác định; chấm theo cách khác đó không đổi số nào ở bảng trên.

### 6.5 RQ3: so với không dùng plugin (chỉ PBI 001)

Phiên sinh test của B0 (56 lượt hội thoại) có `guard` loại 0, 43 cảnh báo; nó chụp nhiều bản chụp trang hơn sau khi đăng nhập và có tìm chuỗi trong `engine/qc.mjs`. Phiên chạy test bị ngắt vì hạn mức sau lần chạy đầy đủ đầu rồi được nối lại; 0 vòng sửa vì không test nào thuộc lớp được sửa. Lần chấm 2.8.0 đầu dừng giữa chừng, không có bảng số; số dưới đây từ lần hai (`20261205-044326-2.8.0-2`), engine cảnh báo phải đọc hai lần cùng nhau.

| Số đo (gộp; trong ngoặc: API / giao diện) | QC Kit | B0 |
|---|---|---|
| Test khai báo N | 56 (45 / 11) | 81 (65 / 16) |
| Chạy được, trước sửa | 55/56 (45/45 / 10/11) | 81/81 (65/65 / 16/16) |
| Chạy được, sau sửa | 56/56 (45/45 / 11/11) | 81/81 (65/65 / 16/16) |
| Pass (bằng pass ổn định), sau sửa | 49/56 (39/45 / 10/11) | 74/81 (59/65 / 15/16) |
| Vòng sửa; đổi thân; giữ lại | 1; 1; 56/56 | 0; 0; 81/81 |
| Chấm bộ sau sửa: (a); (c); pass cả hai | 0; 7 (6 / 1); 44 (35 / 9) | 0; 7 (6 / 1); 69 (57 / 12) |
| Pass cũ, fail mới; chập chờn | 5 (4 / 1); 0 | 3 (2 / 1); 2 (0 / 2) |
| Nghi lỗi (xác nhận / bác / chờ xem) | 5 (0 / 1 / 4) | 5 (0 / 1 / 4) |
| Được kiểm đúng (mẫu 10 quy tắc) | 10/10 | 9/10 |
| Phiên sinh test | 10:53:41–10:59:15 (trước đó phân tích) | 11:35:51–11:42:28 (không phân tích) |
| Phiên chạy test | 11:00:06–11:12:12 | 11:43:15–11:49:14, nối lại 15:16:14–15:17:19 |
| Chấm trên 2.8.0 | 11:12:37–11:27:52 | 15:17:19–15:28:36 |

Ba test pass cũ, fail mới của B0 đều ở thao tác xóa (api-49: 3001 thành 3018; api-50: 4002 thành 3018; ui-14: 3001 thành 3018); hai test chập chờn chỉ trên 2.8.0 (ui-11 một lượt lệch phần tử, ui-13 một lượt lỗi khung chạy). Năm nghi lỗi của B0 ứng một-một với 001-D1 đến D5: B0 D1 (api-55, 56) là D2, B0 D2 (api-48) là D1, B0 D3 (api-60, ui-15) là D4, B0 D4 (api-36) là D5, B0 D5 (api-12) là D3. Quyết định được áp từ phiên kiểm của QC Kit, **không kiểm riêng cho B0**; api-55, 56, 48, 36 cũng chạm hành vi đã quan sát từ trước.

Với một phiên mỗi bên, **không đo được lợi thế nào của QC Kit về RQ1 và RQ2**, và số liệu **không cho phép kết luận** cấu hình nào tốt hơn; số test khác nhau nên các tỉ lệ không so trực tiếp được. Plan có người duyệt và truy vết nguồn là đặc điểm thiết kế của QC Kit, không phải kết quả đo.

## 7. Thảo luận

Một cửa sổ hạn mức 5 giờ của gói Pro cạn trong khoảng 11:47–11:49 ngày 2026-12-05 (đặt lại 15:00), ngắt phiên chạy B0 và phân tích PBI 002 (đều được nối lại), và phiên chấm RQ6 PBI 001 sau khi đã ghi xong phiếu. Không có số hạn mức chi tiết hơn.

- **Khả năng chạy:** ở cả hai PBI, API không có test nào không chạy được; ca không chạy được lần đầu đều ở giao diện. Tỉ lệ cao chỉ nói test thực thi tới phép kiểm, phải đọc cùng độ khớp, tỉ lệ giữ lại, số test bị đổi và, ở PBI 002, hai ca không sinh được.
- **Phát hiện lỗi:** lỗi duy nhất được xác nhận lộ ra qua test fail trên 2.7.0 rồi đối chiếu đặc tả, không qua so phiên bản; bản 2.8.0 còn đổi hành vi, làm test đúng theo tài liệu cũ chuyển sang fail. Số lỗi nhỏ không chứng minh ứng dụng ít lỗi: chỉ hai nhóm chức năng, mỗi PBI một phiên.
- **Độ khớp:** mẫu quy tắc không thấy kỳ vọng sai của QC Kit, nhưng không thấy hết: kỳ vọng bị bác ở 001-D3 (bộ B0 cũng có) nằm ngoài 10 quy tắc, trong một test chạy được. So với B0, không có số đo nào để giải thích vì sao không thấy lợi thế.
- **Vòng sửa:** tăng một test chạy được ở PBI 001 và hai ở PBI 002, chỉ đổi cách chờ hoặc locator; quá nhỏ để nói về giá trị của vòng sửa.

## 8. Hạn chế và mối đe dọa tính hợp lệ

| Hạn chế, mối đe dọa | Ảnh hưởng và cách xử lý |
|---|---|
| **Không có người chấm:** cùng họ mô hình viết wiki, kịch bản, test, rồi duyệt plan PBI 002, quyết nghi lỗi và chấm RQ6 theo uỷ quyền | Cách hiểu sai có thể lặp lại mà không bị phát hiện; không có độ đồng thuận giữa người chấm; các phiên đã đánh giá ngược nhau (6.4) |
| Mỗi PBI một phiên, một ứng dụng, hai nhóm chức năng; mô hình có thể đã học Vikunja | Không biết độ dao động, không khái quát; kỳ vọng phải dẫn câu trích nhưng không loại trừ được |
| Cách chấm chưa chốt qua pilot riêng | Phải diễn giải khi chấm, ví dụ trạng thái dựng sẵn không tính là kỳ vọng (nếu tính, mẫu test của B0 thành 1/3), chỉ đòi 404 mà không đòi mã là lỏng. Đủ danh sách trong hai phiếu chấm |
| Plan có ca giả định (5 mỗi PBI), bản sau sửa không được phản biện lại, người duyệt (người hoặc Claude) không sửa ca nào; PBI 001 có 134 cảnh báo thiếu chú thích nguồn | Kỳ vọng sai có thể đi thẳng vào test; truy vết bằng máy không đầy đủ |
| Công cụ thay đổi giữa chừng (một câu vào skill sinh test), có lần chạy bị bỏ; engine dựng từ `1ad8601`, còn skill có phần chỉ được commit sau ở `c3b6c58` | Test PBI 001 sinh bằng bản plugin khác bản lúc phân tích; số liệu không phản ánh công sức các lần bỏ; tái lập phải ghép hai commit |
| Kịch bản trong đầu vào đã dẫn hết quy tắc nêu ở AC | RQ6 đo mức trung thành với wiki và kịch bản, không đo ý định thật của sản phẩm |
| Người viết wiki đã chạy thử ứng dụng; phiên điều phối đã mở trang changelog; wiki nêu vài mục chỉ có từ bản sau | Quan sát tách khỏi wiki, kịch bản viết lại bằng phiên chỉ đọc wiki, PBI không chọn theo changelog; phiên sinh test biết có bản mới hơn. Vài kịch bản vẫn chạm chỗ đã biết ứng dụng lệch tài liệu: hành vi đã quan sát không tính cho công cụ |
| Tài liệu trực tuyến không đánh phiên bản; đối chiếu bằng bản kế tiếp có thêm tính năng; engine so loại kết quả, 2–3 lượt không loại hết chập chờn | Có thể thổi hoặc sót lỗi (một câu ở trang thùng rác mâu thuẫn PRJ-R24 mà wiki không nêu); phải đọc từng ca |
| `guard` và thư mục tách riêng không phải sandbox; Graphify thêm muộn | Kiểm nhật ký phiên; không tách được đóng góp của Graphify |
| B0: prompt viết sau khi đã thấy kết quả QC Kit; ràng buộc định dạng do QC Kit quy định; phiên chạy bị ngắt rồi nối lại | B0 có thể được lợi hoặc bị thiệt |
| **Rò thông tin ở B0:** phiên chạy được nối lại đã liệt kê file và thấy tên file trong thư mục chấm dở dang `scores/20261205-044326-2.8.0-1/` (tên chứa "2.8.0") | Theo nhật ký, phiên không mở file nào trong đó, mọi chuỗi "2.8.0" đến từ lần liệt kê này, không thấy đọc ra ngoài thư mục đo; bộ test đã đóng băng từ trước và không bị sửa |

## 9. Kết luận và hướng làm tiếp

Đề tài đã xây dựng một quy trình sinh test API và giao diện từ đặc tả, trong đó Claude viết test còn engine tính số theo luật cố định, với bản đóng băng làm mẫu số và quy tắc nguồn cho kỳ vọng. Quy trình đã đi trọn cho hai hạng mục, nhưng các bước quyết định theo thiết kế của người phần lớn do Claude làm thay. Đây chưa phải bằng chứng về chất lượng test nói chung.

- **RQ1:** tỉ lệ chạy được trước sửa là 55/56 (PBI 001) và 41/43 (PBI 002).
- **RQ2:** ứng viên lỗi 0 và 2; lỗi được xác nhận 0 và 1 (Claude quyết), lỗi xác nhận không do so phiên bản bắt được.
- **RQ3:** so với một phiên B0 trên PBI 001, không đo được lợi thế của QC Kit về RQ1, RQ2; không kết luận bên nào tốt hơn.
- **RQ4:** một vòng sửa mỗi PBI đưa tỉ lệ chạy được lên 56/56 và 43/43, giữ lại đủ, đổi thân 1 và 2 test.
- **RQ6:** bộ test QC Kit được kiểm đúng 20/20, kỳ vọng sai 0/20 trên mẫu quy tắc (chỉ test chạy được: 19/20 và 0/19).

Hướng làm tiếp:

1. Cho người quyết lại nghi lỗi và chấm lại mẫu RQ6, thêm người chấm thứ hai, báo độ đồng thuận; chốt cách chấm bằng một pilot.
2. Chạy đủ thiết kế lặp (ít nhất 3 lần mỗi cấu hình mỗi PBI), rồi mới kiểm H1, H2; so phần API với Schemathesis (RQ5).
3. Kiểm schema phản hồi theo đặc tả; đóng các kẽ hở ở mục 4.3; cô lập phiên bằng sandbox.
4. Đo riêng đóng góp của wiki và đồ thị Graphify; thử trên ứng dụng thứ hai và dùng lỗi cấy gắn với yêu cầu để biết lỗi nào bị bỏ sót.

## 10. Cách tái lập

Yêu cầu: Windows, Node 22 trở lên, Claude Code đã đăng nhập, Playwright và Chromium, lệnh `graphify`, hai file chạy Vikunja 2.7.0 và 2.8.0 đặt tại `external/vikunja/<phiên bản>/`. Mã: nhánh `qc-kit-v1`, commit `c3b6c58` (commit cục bộ, chưa đẩy lên remote); engine trong thư mục đo được dựng từ `1ad8601`; câu thêm vào skill sinh test giữa chừng xem 6.1. Bộ test engine 128/128 là của bản ở `c3b6c58`. Commit chứa prompt B0, các phiếu chấm RQ6 và nghi lỗi PBI 002: [CHỜ SỐ: mã commit cuối].

```bash
npm install
npx playwright install chromium
(cd plugin/engine && npm install && npm test && npm run typecheck)

node plugin/engine/qc.mjs doctor --project bench/vikunja
node plugin/engine/qc.mjs doctor --project bench/vikunja --variant 2.8.0

# tạo thư mục làm việc tách riêng, nằm ngoài kho mã
node bench/vikunja/make-workspace.mjs <thư-mục> --pbi 001
cd <thư-mục> && claude --plugin-dir ./plugin
#   /qc:analyze 001   -> người duyệt plan.md
#   /qc:generate 001
#   /qc:run-test 001
#   /qc:update-result 001 [--confirm <mã ca>] [--reject <mã ca> "lý do"]

# chấm trên 2.8.0, chạy ngoài phiên, từ kho mã
node plugin/engine/qc.mjs score --project <thư-mục> --pbi 001 --variant 2.8.0 \
  --variant-config <đường dẫn tuyệt đối tới bench/vikunja/qc/qc.config.json> --repeat 3
```

Chạy lại sẽ không cho đúng cùng bộ test vì mô hình không xác định. Bộ test sinh ra (bản đóng băng và bản sau sửa) cùng kết quả chạy, chấm của engine nằm ở `bench/vikunja/ket-qua/`; nhật ký phiên và nhật ký ứng dụng chỉ nằm trên máy người thực hiện ở `E:\qc-ws`; phiếu chấm và bằng chứng nghi lỗi ở `docs/team/`.

## Tài liệu tham khảo

Mức đọc: **N** đã đọc nguyên văn một số đoạn; **C** đọc qua công cụ tóm tắt trang web; **T** chỉ tóm tắt bài. Chỉ [8] được đọc toàn văn bản HTML. Nơi đăng ghi theo trang bài, chưa đối chiếu kỷ yếu.

1. Baltes và 21 tác giả. *Guidelines for Empirical Studies in Software Engineering involving Large Language Models.* arXiv:2508.15503, 2025; ghi nhận đăng ở Empirical Software Engineering. https://arxiv.org/abs/2508.15503 (N một phần)
2. Alonso, Martin-Lopez, Segura, Bavota, Ruiz-Cortés. *SATORI: Static Test Oracle Generation for REST APIs.* arXiv:2508.16318; ghi nhận đăng ASE 2025. https://arxiv.org/abs/2508.16318 (N một phần, C)
3. Khan, Mughees, Sudheerbabu, Ahmad, Truscan. *Multi-Agent LLM-based Metamorphic Testing for REST APIs.* arXiv:2605.28321, 2026; ghi nhận đăng COMPSAC 2026. https://arxiv.org/abs/2605.28321 (N một phần, C)
4. Qi, Liu, Lin, Zhou, Sun, Dong. *Benchmarking LLM Agents for Behaviorally Adequate Test Generation from Software Requirements.* arXiv:2610.36584, 2026. https://arxiv.org/abs/2610.36584 (N một phần, C)
5. Konstantinou, Degiovanni, Papadakis. *Do LLMs generate test oracles that capture the actual or the expected program behaviour?* arXiv:2410.21136, phiên bản v1, 2024 (bản v2 đổi tên thành *Can we find bugs using LLM-generated oracles?*; số mô hình trích ở đây theo v1). https://arxiv.org/abs/2410.21136v1 (N một phần, C)
6. Sahin, Zhang, Dygalo, Ilie, Rooijakkers, Weitenberg, Arcuri. *Web Fuzzing Commons, Dataset, Guidelines and Evaluations to Support Experimentation in REST API Fuzzing* (WFC/WFD). arXiv:2509.01612. https://arxiv.org/abs/2509.01612 (N vài đoạn, T)
7. Dhulipala, Rong, Yadavally, Nguyen. *Step-Aligned Script Generation with Verification and Recovery for Web Automation Testing* (framework TESSARA). arXiv:2610.25601, 2026. https://arxiv.org/abs/2610.25601 (N một phần, C)
8. Banik, Chowdhury, Shamim. *All Smoke, No Alarm: Oracle Signals in Agent-Authored Test Code.* arXiv:2606.18168; ghi nhận đăng IEEE AITest 2026. https://arxiv.org/abs/2606.18168 (toàn văn bản HTML, không xem hình)
9. Kogler, Hangler, Ehrhart, Dornauer, Wuersching, Schrammel. *RESTestBench: A Benchmark for Evaluating the Effectiveness of LLM-Generated REST API Test Cases from NL Requirements.* arXiv:2604.25862; ghi nhận đăng EASE 2026. https://arxiv.org/abs/2604.25862 (N một phần)
10. Kim, Stennett, Sinha, Orso. *A Multi-Agent Approach for REST API Testing with Semantic Graphs and LLM-Driven Inputs* (AutoRestTest). arXiv:2411.07098, 2024; ghi nhận đăng ICSE 2025. https://arxiv.org/abs/2411.07098 (chỉ tóm tắt, T)

Nguồn về đối tượng đo: kho mã và trang phát hành Vikunja, https://github.com/go-vikunja/vikunja ; tài liệu chính thức, https://vikunja.io/docs/ và https://vikunja.io/help/ .

[ĐIỀN: xác nhận đã tự đọc bản gốc các bài được trích số liệu, và đã tự kiểm ngày phát hành, cỡ kho của Vikunja ở mục 4.1, trước khi nộp; bổ sung đủ danh sách tác giả nếu môn học yêu cầu]
