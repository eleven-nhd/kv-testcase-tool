# Sinh test API và test giao diện từ đặc tả bằng Claude Code: thiết kế QC Kit và cách đo trên Vikunja

**Báo cáo đề tài C2.** Đề bài: "Sinh test API và test giao diện từ đặc tả. Sinh test từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright); đo tỉ lệ chạy được và số lỗi phát hiện."

- Người thực hiện: [ĐIỀN: họ tên, mã học viên]
- Lớp, môn học: [ĐIỀN: lớp, môn]
- Giảng viên: [ĐIỀN: họ tên giảng viên]
- Ngày nộp: 2026-12-06

> **Trạng thái bản này:** đã có số liệu phân tích, sinh test, chạy trên 2.7.0 và chấm trên 2.8.0 cho hạng mục đầu tiên; **người chưa quyết nghi lỗi nào và chưa chấm RQ6**. Chỗ cần điền ghi `[CHỜ SỐ: ...]`; ô trống trong bảng là chưa có dữ liệu.

## Tóm tắt

Đề tài xây dựng **QC Kit**, một plugin cho Claude Code (công cụ lập trình dùng mô hình ngôn ngữ của Anthropic), để sinh test cho REST API và giao diện web từ đặc tả bằng Playwright (thư viện tự động hóa kiểm thử). Công việc được chia đôi: Claude đọc đặc tả, lập kế hoạch, viết và sửa test; một **engine** viết bằng Node, không gọi mô hình ngôn ngữ, đóng băng bộ test, chạy, phân loại kết quả và tính các số đo tự động. Đối tượng đo là Vikunja 2.7.0, một ứng dụng quản lý công việc mã nguồn mở; bộ test được chạy lại trên bản 2.8.0 để tìm ứng viên lỗi. Vì hạn nộp, mỗi hạng mục yêu cầu chỉ một phiên sinh test, không lặp, không kiểm giả thuyết; kết quả chỉ mang tính mô tả cho các phiên đã chạy.

Ở hạng mục đầu tiên (vòng đời dự án và phân quyền), bước phân tích đề xuất 56 ca test (45 API, 11 giao diện) và bước sinh test viết đủ 56/56 test. Ở lần chạy đầy đủ đầu tiên trên 2.7.0, trước khi sửa, tỉ lệ chạy được là 55/56 (API 45/45, giao diện 10/11); sau một vòng sửa là 56/56. Có 7 test fail do phép kiểm, được gom thành 5 nghi lỗi chờ người xác nhận.

Khi chạy lại trên 2.8.0 (3 lượt), cách so hai phiên bản cho **0 ứng viên lỗi**: cả 7 test fail trên 2.7.0 vẫn fail trên 2.8.0, và 5 test pass trên 2.7.0 lại fail trên 2.8.0, khớp với tính năng thùng rác mà trang tài liệu ghi là có từ 2.8.0. Trong 5 nghi lỗi, 3 nghi lỗi (4 test) chạm hành vi đã quan sát từ trước nên không được tính là do công cụ tìm ra. [CHỜ SỐ: số lỗi được người xác nhận; kết quả mẫu chấm khớp đặc tả]

## 1. Bài toán và câu hỏi nghiên cứu

Cho đặc tả của một ứng dụng web (đặc tả **OpenAPI**, tức file mô tả các endpoint của API, cùng tài liệu nghiệp vụ và kịch bản người dùng), cần sinh test tự động và trả lời hai điều đề bài yêu cầu: test sinh ra có chạy được không, và phát hiện được bao nhiêu lỗi. Khó khăn là test chạy được hay pass chưa chắc kiểm đúng điều đặc tả yêu cầu: mô hình có thể bịa kỳ vọng, hoặc viết kỳ vọng theo hành vi hiện tại của ứng dụng khiến lỗi sẵn có được coi là đúng. Vì vậy đề tài hỏi thêm về độ khớp đặc tả (RQ6).

| Mã | Câu hỏi | Trạng thái trong báo cáo này |
|---|---|---|
| RQ1 | Test API và giao diện sinh bằng QC Kit có tỉ lệ chạy được bao nhiêu? | Đo, mỗi hạng mục một phiên |
| RQ2 | Các bộ test đó phát hiện bao nhiêu lỗi? | Đo, người xác nhận |
| RQ3 | So với Claude Code không dùng plugin, cùng đầu vào, hai số trên thay đổi thế nào? | Nhiều nhất một phiên đối chứng, chỉ trên hạng mục đầu, nếu còn hạn mức |
| RQ4 | Vòng sửa test tăng tỉ lệ chạy được bao nhiêu, đổi lại điều gì? | Mô tả từ chính các phiên đã chạy |
| RQ5 | Với phần API, QC Kit bắt được gì khác Schemathesis (công cụ kiểm thử API không dùng mô hình ngôn ngữ)? | **Không thực hiện** |
| RQ6 | Test sinh ra khớp đặc tả đến mức nào? | Chấm tay một mẫu nhỏ |

RQ1–RQ5 cùng hai giả thuyết **H1** (dùng plugin phát hiện nhiều lỗi hơn không dùng) và **H2** (vòng sửa tăng tỉ lệ chạy được mà ít mất khả năng bắt lỗi) được duyệt ngày 2026-12-05; RQ6 được bổ sung cùng ngày. Thiết kế ban đầu gồm 3 hạng mục × 2 cấu hình × 3 lần lặp (khoảng 18 phiên, chưa kể chạy thử và dự phòng), so sánh bằng trung vị, khoảng giá trị và cỡ hiệu ứng Vargha–Delaney Â12. Do hạn nộp và hạn mức gói Claude Pro, đề tài **không lặp, không kiểm H1 và H2, không làm RQ5, không có người chấm thứ hai**; cách chấm cũng **chưa được chốt qua một phiên chạy thử (pilot) riêng**.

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

| Bước | Ai | Việc | Sản phẩm |
|---|---|---|---|
| `/qc:analyze` | Claude | Đọc PBI, đặc tả, wiki; đề xuất ca test dạng Given/When/Then (cho trước, khi, thì), kèm dữ liệu và nguồn của từng kỳ vọng. Không viết test | Đặc tả test và kế hoạch (plan) |
| Duyệt | **Người** | Đọc plan, đổi trạng thái thành đã duyệt; Claude không được tự đặt | Plan đã duyệt |
| `/qc:generate` | Claude | Viết test Playwright theo plan; không chạy | File test |
| `/qc:run-test` | Claude gọi engine | Đóng băng bộ test, chạy, sửa lỗi script có giới hạn (tối đa 2 vòng), ghi nghi lỗi | Kết quả chạy |
| `/qc:update-result` | Claude gọi engine; **người** xác nhận | Báo cáo theo từng AC, áp quyết định xác nhận hoặc bác nghi lỗi | Báo cáo |

Ba **agent phụ** (Claude chạy trong ngữ cảnh riêng, chỉ đọc) lo phân tích PBI, phản biện plan trước khi trình người duyệt (tối đa một vòng sửa) và đánh giá kết quả chạy. Nội dung chỉ dẫn (prompt) nằm trong các file skill và agent của kho mã.

**Vai trò của AI và người.** Trong phiên đo, Claude Code phân tích, phản biện plan, sinh và sửa test, gom nghi lỗi; engine đóng băng, chạy, phân loại và tính số; người duyệt PBI, kịch bản, plan, xác nhận hoặc bác nghi lỗi, chấm độ khớp đặc tả và chịu trách nhiệm nội dung nộp. Ngoài phiên đo, Claude còn hỗ trợ viết plugin và engine, soạn wiki và kịch bản, tra tài liệu, phản biện thiết kế và **viết bản nháp báo cáo này**.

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

Chuỗi truy vết mong muốn: câu trích trong tài liệu → mã quy tắc → ca test trong plan → **assertion** (phép kiểm một giá trị mong đợi) trong mã test → kết quả chạy → nghi lỗi → quyết định của người. Mỗi assertion về nghiệp vụ phải kèm chú thích nguồn `// spec: <nguồn>`. Hai lệnh `wiki` và `trace` (mới thêm, chỉ báo cáo, skill chưa tự gọi) kiểm bằng máy xem câu trích và mã nguồn dẫn có tồn tại và được phép làm kỳ vọng. Đạt hai lệnh này chỉ chứng minh **truy được nguồn**, không chứng minh kỳ vọng đúng nội dung.

Với PBI 001, lệnh `trace` được chạy **sau khi chạy test, trên bản sao** thư mục đo: 106/117 kỳ vọng trong plan truy được nguồn, 11 còn lại ghi theo dạng lệnh không đọc được; trong 372 assertion của bản đóng băng, 222 truy được nguồn, 134 thiếu chú thích, 16 ghi theo dạng không đọc được. Test chạy được dẫn tới đủ 12/12 tiêu chí và 28/28 quy tắc của PBI.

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

- Bộ test của chính engine đạt **122/122** và đạt kiểm kiểu tại commit `1ad8601`. Sau khi thêm lệnh `wiki`, `trace` và tích hợp Graphify, bản làm việc ngày 2026-12-05 (chưa commit) đạt **128/128**, kiểm kiểu đạt. [CHỜ SỐ: mã commit của bản dùng để đo]
- Một lượt phản biện độc lập (do một phiên Claude khác) tìm ra nhiều cách làm sai số liệu, ví dụ test không chạy phép kiểm nào vẫn pass, hoặc đóng băng lại làm xóa lịch sử. Phần lớn đã sửa, một số chỉ sửa một phần.
- Trên Vikunja thật, engine được thử bằng test viết tay: khởi động, đóng băng, chạy, báo cáo hoạt động; test cố ý sai bị phân loại đúng; test gọi thẳng đường dẫn xóa dữ liệu bị loại; chạy được trên 2.8.0; chấm trên một "biến thể" trùng bản gốc cho 0 ứng viên.
- **Kẽ hở còn lại:** phép kiểm yếu vẫn được tính; định vị sai phần tử kèm phép kiểm "phải ẩn" vẫn pass; test không thấy phần tử hoặc lỗi script có thể được viết lại thành phép kiểm khác rồi pass (có bảng cảnh báo, người phải đọc); `guard` chỉ kiểm tĩnh; mã băm chỉ chống sửa tay vô ý.

## 5. Phương pháp đo

### 5.1 Quy trình một phiên

Trong báo cáo, "một phiên" của một PBI là một lượt đi hết quy trình trong thư mục tách riêng, bằng phiên Claude mới (các lệnh có thể nằm ở các phiên Claude khác nhau): phân tích → người duyệt plan nguyên trạng hoặc yêu cầu sửa → sinh test → đóng băng và chạy trên 2.7.0 → sửa có giới hạn → báo cáo → chấm ngoài phiên trên 2.8.0 (3 lượt) → người đọc từng ứng viên và nghi lỗi. Bắt đầu từ PBI 001; PBI 002 và 003 chỉ chạy nếu còn hạn mức. Đối chứng **B0** (nếu còn hạn mức, nhiều nhất một phiên trên PBI 001) là Claude Code không dùng skill, một prompt cố định, cùng thư mục đầu vào và cùng ràng buộc của engine.

[CHỜ SỐ: có chạy B0 không; prompt đã dùng; B0 được nhận những gì]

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

Bộ gốc và bộ sau sửa được chấm riêng, không cộng. Engine so **loại** kết quả, không so nguyên nhân, nên người phải đọc từng ca. **Lỗi đã xác nhận** là ca người đối chiếu với tài liệu và quyết định đúng là ứng dụng sai, đã gom trùng, đã loại khác biệt do tính năng mới; nghi lỗi chỉ đến từ test chập chờn đếm riêng. Mỗi test fail được ghi nguyên nhân: ứng dụng lệch đặc tả (APP), kỳ vọng sai (KV), lỗi tích hợp như dữ liệu hoặc định vị (TH), chưa xác định (CX).

### 5.4 Độ khớp đặc tả (RQ6, chấm tay)

Đơn vị chấm là **một quy tắc nhãn Tài liệu nêu trong AC** của PBI, kèm mã và câu trích (vì hạn nộp, rút gọn so với thiết kế chấm theo từng vế kiểm được). Mỗi PBI lấy 10 quy tắc (PBI 001: 10 trong 28) theo thứ tự băm SHA-256 với hạt giống cố định, chốt ngày 2026-12-05 trước khi có plan và test của bất kỳ phiên đo nào. Nguồn làm chuẩn: quy tắc nhãn Tài liệu, OpenAPI, AC trong PBI, quy ước kiểm của bộ kịch bản.

Mỗi phép kiểm được gắn nhãn: **khớp** (nguồn suy ra đúng kỳ vọng); **trái** (nguồn nói ngược); **không căn cứ** (không nguồn nào nêu, kể cả đòi chặt hơn nguồn); **lỏng** (kiểm ít hơn nguồn đòi); **không phán được** (nguồn mơ hồ). Phép kiểm chỉ để chuẩn bị không tính. Từ đó mỗi quy tắc có một trạng thái: **Đúng** (có phép kiểm khớp, không có trái hay không căn cứ); **Sai** (có trái hoặc không căn cứ, không test nào khác kiểm đúng; khớp lẫn trái trong cùng một test cũng là Sai); **Mâu thuẫn** (một test kiểm đúng, test khác kiểm sai); **Chưa kiểm** (kể cả chỉ kiểm lỏng); **Chưa xác định** (loại khỏi tử và mẫu, báo số lượng).

- **Được kiểm đúng** = Đúng / (Đúng + Sai + Mâu thuẫn + Chưa kiểm)
- **Kỳ vọng sai** = (Sai + Mâu thuẫn) / (Đúng + Sai + Mâu thuẫn)

Báo hai lớp: trên toàn bộ test trong bản đóng băng gốc, và chỉ trên test chạy được. Cách chấm theo quy tắc không thấy được kỳ vọng bịa nằm ngoài mọi quy tắc, nên cần chấm thêm một mẫu test nhỏ. Nên chấm trước khi xem kết quả chạy.

[CHỜ SỐ: số quy tắc và số test được chấm; chấm trước hay sau khi xem kết quả chạy]

## 6. Kết quả

Số đo tự động lấy nguyên từ đầu ra của engine. PBI không chạy sẽ ghi "không thực hiện".

### 6.1 Các phiên đã chạy cho PBI 001

Các phiên phân tích và sinh test dưới đây chạy ngày 2026-12-05 trong thư mục đo tách riêng, mô hình `claude-sonnet-5-5`, Claude Code 2.1.334, mức suy luận (effort) high.

| Bước | Thời gian | Diễn biến |
|---|---|---|
| Phân tích, hai lần không dùng | | Một lần chết do phiên điều khiển kết thúc; một lần chủ động dừng để thêm đồ thị wiki (Graphify) |
| Phân tích, lần tính là lần đo | 10:24:48–10:37:44 | Ra plan 56 ca. Một lệnh bị từ chối quyền, phiên chuyển sang công cụ tìm kiếm |
| Người duyệt plan | | Duyệt nguyên trạng, không sửa ca nào |
| Sinh test, lần 1 | 10:52:14–10:52:56 | Dừng vì một lệnh `node -e` bị từ chối quyền (đúng luật của skill); không ghi file nào |
| Thay đổi công cụ | Giữa hai lần | Thêm một câu hướng dẫn cách tra đặc tả vào skill sinh test |
| Sinh test, lần 2 (phiên mới) | 10:53:41–10:59:15 | Sinh 56/56 test trong 9 file. Dừng trước khi ghi file danh sách `generated.md` vì bị từ chối đọc file đầu ra của chính nó |
| Chạy test (`/qc:run-test`) | 11:00:06–11:12:12 | Đóng băng một lần, chạy đầy đủ 2 lượt, 1 vòng sửa (tối đa 2), không ca nào bị bỏ. Phiên này được cấp thêm quyền đọc thư mục phiên của chính nó để đọc đầu ra dài của engine |
| Chấm trên 2.8.0 (`score`, ngoài phiên Claude) | 11:12:37–11:27:52 | Bộ gốc và bộ sau sửa, mỗi bộ 3 lượt; engine không báo cảnh báo |

**Plan:** 56 ca, mọi tiêu chí AC1–AC12 đều có ca.

| Tổng | API | Giao diện | Luồng chuẩn (happy) | Âm tính (negative) | Giá trị biên (boundary) | Quy tắc nghiệp vụ (business-rule) | Trạng thái (state) |
|---|---|---|---|---|---|---|---|
| 56 | 45 | 11 | 12 | 15 | 6 | 15 | 8 |

Trong đó 5 ca dựa trên giả định. Plan qua một vòng phản biện của agent phụ, sửa 2 vấn đề chặn và 7 vấn đề nên sửa; **bản sau sửa không được phản biện lại**.

**Kiểm tĩnh sau khi sinh:** `guard` loại 0 file và 0 test, nhưng đưa ra **134 cảnh báo** "assertion không có chú thích nguồn ngay trước hoặc cùng dòng", tức yêu cầu chú thích nguồn ở mục 3.3 chưa được đáp ứng đầy đủ theo cách kiểm này. Cảnh báo không loại test.

**Kiểm nhật ký:** ở phiên phân tích được tính, không thấy đọc ra ngoài thư mục đo. Phiên sinh test lần 2 và phiên chạy test chỉ chạm ra ngoài ở file đầu ra dài của chính phiên (lần sinh test bị từ chối, lần chạy test được phép). Trong nhật ký các phiên được tính không có chuỗi "2.8.0" hay tên file ghi quan sát hành vi.

[CHỜ SỐ: PBI 002 và 003 có chạy không; nếu có, thông tin phiên như trên]

### 6.2 RQ1 và RQ4: khả năng chạy, trước và sau sửa (PBI 001)

Số đếm trên N, lấy từ `run.json` của lần chạy `20261205-040022`; engine đánh dấu mẫu số tin cậy.

| Lớp | Thời điểm | N | Chạy được | Gồm lệch phần tử | Pass | Pass ổn định | Chập chờn | Giữ lại | Test đổi thân |
|---|---|---|---|---|---|---|---|---|---|
| API | Trước sửa | 45 | 45/45 | 45/45 | 39/45 | 39/45 | 0/45 | 45/45 | 0 |
| API | Sau sửa | 45 | 45/45 | 45/45 | 39/45 | 39/45 | 0/45 | 45/45 | 0 |
| Giao diện | Trước sửa | 11 | 10/11 | 10/11 | 9/11 | 9/11 | 1/11 | 11/11 | 0 |
| Giao diện | Sau sửa | 11 | 11/11 | 11/11 | 10/11 | 10/11 | 0/11 | 11/11 | 1 |

Phân loại test không chạy được ở lần trước sửa (sau sửa không còn test nào không chạy được):

| Lớp | Bị loại (theo luật) | Lỗi định vị | Lỗi script, khung chạy | Quá giờ | Không phép kiểm nào chạy | Khác |
|---|---|---|---|---|---|---|
| API | 0 | 0 | 0 | 0 | 0 | 0 |
| Giao diện | 0 | 0 | 1 | 0 | 0 | 0 |

Gộp cả hai lớp: chạy được 55/56 trước sửa, 56/56 sau sửa; pass 48/56 và 49/56. Test duy nhất được sửa là một ca giao diện (001-ui-07) chập chờn vì lỗi khung chạy (`net::ERR_ABORTED` khi mở trang); phiên chạy test thêm hai lệnh chờ, không đổi phép kiểm nào, và `guard` không loại thay đổi này. Nguyên nhân nêu trong nhật ký sửa là suy đoán, lỗi vốn chập chờn nên lần chạy sau đạt chưa chứng minh được nguyên nhân. PBI 002, 003: [CHỜ SỐ: có chạy hay "không thực hiện"]

### 6.3 RQ2: ứng viên lỗi và lỗi được xác nhận

Lần chấm `20261205-040022-2.8.0-1`, số lấy nguyên từ engine. PBI 002, 003: [CHỜ SỐ: có chạy hay "không thực hiện"]

| Bộ (PBI 001) | Lớp | N | (a) Ứng viên | (c) Fail cả hai | Pass cả hai | Pass cũ, fail mới | Chập chờn | Không chạy được |
|---|---|---|---|---|---|---|---|---|
| Gốc | API | 45 | 0 | 6 | 35 | 4 | 0 | 0 |
| Gốc | Giao diện | 11 | 0 | 1 | 8 | 1 | 1 | 0 |
| Sau sửa | API | 45 | 0 | 6 | 35 | 4 | 0 | 0 |
| Sau sửa | Giao diện | 11 | 0 | 1 | 9 | 1 | 0 | 0 |

**Năm test pass trên 2.7.0 nhưng fail trên 2.8.0** (001-api-21, 34, 35, 36 và 001-ui-08) đều ở thao tác xóa: test đòi mã 3001 (dự án không tồn tại) hoặc 4002 (công việc không tồn tại), 2.8.0 trả 3018 hoặc 4040. Trang tài liệu về thùng rác ghi tính năng này có từ 2.8.0, xóa là chuyển vào thùng rác. Đọc đây là khác biệt do tính năng mới là **diễn giải của người đọc**, engine chỉ so loại kết quả.

Số lỗi đã xác nhận: [CHỜ SỐ: người quyết từng nghi lỗi]. Nhóm (a) có 0 ca; cả 7 test fail thuộc nhóm (c). Không có nghi lỗi nào chỉ đến từ test chập chờn. Cột "nguyên nhân" dưới đây là **đề xuất của một phiên Claude đánh giá**, chỉ đọc tài liệu và kết quả chạy trên 2.7.0 (APP: ứng dụng lệch đặc tả; KV: kỳ vọng không đủ căn cứ; CX: chưa xác định).

| Mã lỗi | Test, lớp | Quy tắc và câu trích | Mong đợi / thực tế trên 2.7.0 | Nhóm, nguyên nhân đề xuất | Quyết định của người |
|---|---|---|---|---|---|
| D1 (đã quan sát từ trước) | 001-api-30, API | PRJ-R21: «This project cannot be archived because a user has set it as their default project.» | Từ chối lưu trữ (3013) / 200, đã lưu trữ | (c); APP | |
| D2 (đã quan sát từ trước) | 001-api-31, 32, API | PRJ-R24: «This project cannot be deleted because a user has set it as their default project.» Trang thùng rác lại ghi: «You can delete your own default project.» | Từ chối xóa (3012) / 204 | (c); CX | |
| D3 | 001-api-11, API | OpenAPI `hex_color`: «without the leading #», `maxLength: 7` | Giá trị 7 ký tự được lưu nguyên / lưu còn 6 ký tự | (c); KV: nguồn chỉ đặt giới hạn trên | |
| D4 | 001-api-39, 001-ui-09, cả hai | PRJ-R28: «Vikunja creates a new project with copies of its tasks, views, sub-projects, and settings.» Mô tả OpenAPI không nhắc dự án con | Bản sao có dự án con / không có | (c); CX | |
| D5 (đã quan sát từ trước) | 001-api-24, API | PRJ-R27: «The user needs to have read permissions on that project to perform that action.» (mã 3004) | 403 kèm mã 3004 / 403, không đọc được mã | (c); CX | |

### 6.4 RQ6: độ khớp đặc tả trên mẫu chấm tay

[CHỜ SỐ: kết quả chấm mẫu]

| PBI 001, phạm vi | Đúng | Sai | Mâu thuẫn | Chưa kiểm (trong đó chỉ lỏng) | Chưa xác định | Được kiểm đúng | Kỳ vọng sai |
|---|---|---|---|---|---|---|---|
| Toàn bộ test gốc | | | | | | | |
| Chỉ test chạy được | | | | | | | |

[CHỜ SỐ: trong mẫu test, số test có ít nhất một kỳ vọng trái hoặc không căn cứ / số test được chấm; ví dụ tiêu biểu]

### 6.5 RQ3: so với không dùng skill (PBI 001)

[CHỜ SỐ: chỉ điền bảng nếu đã chạy B0; nếu không, ghi "không thực hiện do hết hạn mức hoặc thời gian"]

| Số đo (API / giao diện) | QC Kit | B0 |
|---|---|---|
| Test khai báo N | | |
| Chạy được, trước sửa | | |
| Chạy được, sau sửa | | |
| Ứng viên lỗi (a) | | |
| Lỗi đã xác nhận | | |
| Được kiểm đúng (mẫu) | | |
| Thời gian phiên | | |

Với một phiên mỗi bên, bảng này chỉ là minh họa, **không cho phép kết luận** cấu hình nào tốt hơn.

## 7. Thảo luận

**Cách đọc các con số.** Tỉ lệ chạy được cao chỉ nói test thực thi tới phép kiểm, nên phải đọc cùng độ khớp đặc tả; tỉ lệ sau sửa phải đọc cùng tỉ lệ giữ lại và số test bị đổi. Số lỗi bằng 0, nếu xảy ra, không chứng minh ứng dụng không lỗi: phạm vi chỉ gồm vài phần của ứng dụng, mỗi PBI một phiên, và các bản sửa của 2.8.0 có thể không nằm trong phạm vi test.

**Vận hành.** Đến hết bước sinh test của PBI 001, quy trình không chạy một mạch: hai lần phân tích bị bỏ, một lần sinh test dừng vì quyền và phải sửa chỉ dẫn của skill, và cả hai bước được tính đều gặp lệnh bị từ chối quyền (ở bước sinh test là khi ghi file danh sách cuối cùng). Bước chạy test hoàn tất trong một phiên 12 phút, người không phải can thiệp. [CHỜ SỐ: hạn mức đã dùng]

- Khả năng chạy: trong phiên này API không có test nào không chạy được; giao diện có 1/11 trước sửa, do một lỗi chập chờn khi mở trang. Tỉ lệ này không nói test kiểm đúng.
- Phát hiện lỗi: so hai phiên bản không cho ứng viên nào ở PBI 001. Hai nghi lỗi không trùng quan sát cũ (D3, D4) chưa đủ căn cứ để coi là lỗi nếu chưa có người đối chiếu thêm. Bản đối chiếu không chỉ sửa lỗi mà còn đổi hành vi (thùng rác), làm 5 test đúng theo tài liệu cũ chuyển sang fail. Con số 0 không chứng minh ứng dụng không lỗi trong phạm vi này.
- Độ khớp: [CHỜ SỐ: kỳ vọng sai thuộc loại nào; có test chạy được hoặc pass mà kiểm lỏng hay sai không]
- Vòng sửa: chỉ sửa cách chờ của một test giao diện, không làm yếu hay đổi phép kiểm; mức tăng chạy được (một test) quá nhỏ để nói gì về giá trị của vòng sửa.

## 8. Hạn chế và mối đe dọa tính hợp lệ

| Hạn chế, mối đe dọa | Ảnh hưởng và cách xử lý |
|---|---|
| Mỗi PBI một phiên, mô hình không xác định | Không biết độ dao động. Chỉ mô tả, không kiểm định, không khái quát |
| Một ứng dụng, tối đa ba nhóm chức năng | Không suy ra cho ứng dụng khác |
| Công cụ thay đổi giữa chừng: thêm một câu vào skill sinh test sau khi lần sinh đầu dừng | Test được sinh bằng bản plugin khác bản đã dùng lúc phân tích và lúc sinh lần đầu; ghi ở 6.1 |
| Có các lần chạy bị bỏ (hai lần phân tích, một lần sinh test) | Lý do ghi ở 6.1; số liệu không phản ánh công sức của các lần này |
| Mã dùng để đo có phần chưa commit | Khó tái lập đúng phiên bản cho đến khi gắn commit |
| Plan có 5 ca dựa trên giả định, bản sau sửa không được phản biện lại, người duyệt không sửa ca nào | Kỳ vọng sai trong plan có thể đi thẳng vào test |
| 134 cảnh báo assertion không có chú thích nguồn đúng chỗ | Truy vết bằng máy từ assertion về tài liệu không đầy đủ |
| Tài liệu trực tuyến có thể mới hơn 2.7.0 | Có thể thổi số lỗi; người đối chiếu từng ca. Sau khi đo phát hiện một câu ở trang thùng rác mâu thuẫn với PRJ-R24 mà wiki không nêu |
| Đối chiếu bằng phiên bản kế tiếp, có thêm tính năng | Chỉ thấy lỗi đã được sửa ở bản sau; lỗi còn tồn tại ở cả hai nằm ở nhóm (c) và phải xét bằng tài liệu |
| Bốn test fail chạm hành vi đã quan sát trước khi sinh test | Không tính là lỗi do công cụ tìm ra, dù người quyết thế nào |
| Mô hình có thể đã học Vikunja | Kỳ vọng phải dẫn câu trích; không loại trừ được |
| Wiki nêu vài mục tài liệu chỉ có từ bản sau 2.7.0 | Phiên sinh test biết có bản mới hơn; wiki cấm dùng các mục đó |
| Phiên Claude dùng để điều phối dự án đã mở trang changelog khi nghiên cứu ứng dụng đo | Phiên viết wiki và phiên sinh test là phiên riêng; PBI không chọn theo changelog |
| Người viết wiki đã chạy thử ứng dụng trước và trong khi viết kịch bản | Quan sát được tách khỏi wiki, kịch bản viết lại bằng phiên chỉ đọc wiki. Vài kịch bản vẫn chạm chỗ đã biết ứng dụng lệch tài liệu; chỗ chỉ thấy khi viết wiki mà không có test fail thì không tính |
| Kịch bản trong đầu vào đã dẫn hết các quy tắc nêu ở AC | RQ6 đo mức trung thành với wiki và kịch bản, không đo ý định thật của sản phẩm |
| Cùng loại mô hình viết wiki, kịch bản và test | Cách hiểu sai có thể lặp lại mà không bị phát hiện |
| Một người vừa làm công cụ, duyệt plan, xác nhận lỗi và chấm khớp | Chấm không mù, không có độ đồng thuận giữa người chấm |
| Cách chấm chưa chốt qua pilot riêng | Quy tắc chấm có thể phải diễn giải trong lúc chấm; ghi lại mọi chỗ đã diễn giải: [CHỜ SỐ: danh sách] |
| Engine so loại kết quả, không so nguyên nhân; 2 đến 3 lượt không loại hết chập chờn | Đọc từng ứng viên |
| `guard` và thư mục tách riêng không phải sandbox | Kiểm nhật ký phiên |
| Đồ thị Graphify là thành phần thêm muộn | Không tách được đóng góp của nó |
| Nếu chạy B0: công cụ và ràng buộc định dạng do QC Kit quy định | B0 có thể bị thiệt hoặc được lợi từ ràng buộc của engine; báo số test bị loại theo lý do |

## 9. Kết luận và hướng làm tiếp

Đề tài đã xây dựng được một quy trình sinh test API và giao diện từ đặc tả, trong đó Claude viết test còn engine tính số theo luật cố định, với bản đóng băng làm mẫu số, quy tắc nguồn cho kỳ vọng, bước người duyệt plan và người xác nhận lỗi. Công cụ đã được kiểm bằng bộ test riêng và đã đi qua phân tích, sinh test, chạy và chấm cho PBI 001. Đây là bằng chứng quy trình chạy được trên một hạng mục, chưa phải bằng chứng về chất lượng test sinh ra.

Trên PBI 001, một phiên:

- **RQ1:** tỉ lệ chạy được trước sửa là 55/56 (API 45/45, giao diện 10/11).
- **RQ2:** 0 ứng viên lỗi theo cách so 2.7.0 với 2.8.0; 7 test fail ở cả hai bản, gom thành 5 nghi lỗi. [CHỜ SỐ: số lỗi được người xác nhận]
- **RQ4:** một vòng sửa đưa tỉ lệ chạy được lên 56/56, giữ lại 56/56, đổi thân 1 test (chỉ cách chờ).
- **RQ6:** [CHỜ SỐ: kết quả chấm mẫu]
- **RQ3:** [CHỜ SỐ: có làm hay "không thực hiện"]

Hướng làm tiếp:

1. Chốt cách chấm bằng một pilot, đóng băng quy tắc chấm trước khi đo.
2. Chạy đủ thiết kế lặp (ít nhất 3 lần mỗi cấu hình mỗi PBI), rồi mới kiểm H1, H2.
3. So phần API với Schemathesis (RQ5).
4. Thêm người chấm thứ hai trên một phần mẫu, báo độ đồng thuận.
5. Kiểm schema phản hồi theo đặc tả; đóng các kẽ hở ở mục 4.3; cô lập phiên bằng sandbox.
6. Đo riêng đóng góp của wiki và của đồ thị Graphify.
7. Thử trên ứng dụng thứ hai; dùng lỗi cấy gắn với yêu cầu để biết lỗi nào bị bỏ sót.

## 10. Cách tái lập

Yêu cầu: Windows, Node 22 trở lên, Claude Code đã đăng nhập, Playwright và Chromium, lệnh `graphify`, hai file chạy Vikunja 2.7.0 và 2.8.0 đặt tại `external/vikunja/<phiên bản>/`. Phiên bản mã dùng để đo: [CHỜ SỐ: commit hoặc tag]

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

Chạy lại sẽ không cho đúng cùng bộ test vì mô hình không xác định. Kết quả thô của các phiên: [CHỜ SỐ: nơi lưu bản đóng băng, kết quả chạy, kết quả chấm, phiếu chấm tay và nhật ký phiên nộp kèm]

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
