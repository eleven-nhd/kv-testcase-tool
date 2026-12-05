# Sinh test API và test giao diện từ đặc tả bằng Claude Code: thiết kế QC Kit và cách đo trên Vikunja, Gitea và InvenTree

**Báo cáo đề tài C2.** Đề bài: "Sinh test API và test giao diện từ đặc tả. Sinh test từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright); đo tỉ lệ chạy được và số lỗi phát hiện."

- Người thực hiện: [ĐIỀN: họ tên, mã học viên]
- Lớp, môn học: [ĐIỀN: lớp, môn]
- Giảng viên: [ĐIỀN: họ tên giảng viên]
- Ngày nộp: 2026-12-06

> **Trạng thái bản này:** đã đo PBI 001, 002 (Vikunja), PBI 004 (Gitea) và PBI 005 (InvenTree); PBI 003 không thực hiện. Nghi lỗi, chấm RQ6, duyệt plan PBI 002, duyệt PBI và plan PBI 004 và 005 do **các phiên Claude** làm theo uỷ quyền của người thực hiện, **không phải người**.

## Tóm tắt

Đề tài xây dựng **QC Kit**, một plugin (gói cài thêm) cho Claude Code (công cụ lập trình dùng mô hình ngôn ngữ của Anthropic), để sinh test cho REST API và giao diện web từ đặc tả bằng Playwright (thư viện tự động hóa kiểm thử). Người dùng đưa vào mô tả yêu cầu, đặc tả API và tài liệu; nhận lại kế hoạch test, bộ test, kết quả chạy và báo cáo theo từng tiêu chí. Công việc được chia đôi: Claude đọc đặc tả, lập kế hoạch, viết và sửa test; một **engine** viết bằng Node, không gọi mô hình ngôn ngữ, đóng băng bộ test, chạy, phân loại kết quả và tính số. Công cụ được đo trên ba ứng dụng mã nguồn mở: Vikunja 2.7.0 (quản lý công việc, hai hạng mục yêu cầu), Gitea 1.27.0 (quản lý kho mã Git và issue, một hạng mục) và InvenTree 1.7.0 (quản lý kho và đơn mua, một hạng mục, được chọn làm ứng dụng khó hơn); bộ test được chạy lại trên một bản mới hơn (Vikunja 2.8.0, Gitea 1.27.3, InvenTree 1.7.5) để tìm ứng viên lỗi. Vì hạn nộp, mỗi hạng mục yêu cầu chỉ một phiên sinh test, không lặp, không kiểm giả thuyết; kết quả chỉ mang tính mô tả.

Hạng mục 001 (vòng đời dự án và phân quyền) sinh 56 test (45 API, 11 giao diện), chạy được 55/56 trước sửa và 56/56 sau một vòng sửa. Hạng mục 002 (công việc) có plan 45 ca, sinh được 43 test (33 API, 10 giao diện), chạy được 41/43 trước sửa và 43/43 sau một vòng sửa. Hạng mục 004 trên Gitea (issue, nhãn, milestone, quyền cộng tác viên) có plan 45 ca, sinh được 38 test (35 API, 3 giao diện; 7 ca giao diện không sinh được), chạy được 38/38 và không cần vòng sửa. Hạng mục 005 trên InvenTree (đơn mua, nhận hàng, điều chỉnh tồn kho) sinh 64 test (47 API, 17 giao diện), chạy được 61/64, pass 51/64, có 2 test chập chờn và không có vòng sửa nào. So bản đo với bản đối chiếu cho 0, 2, 0 và 0 ứng viên lỗi (001, 002, 004, 005), chưa ứng viên nào được xác nhận. Sau khi kiểm lại trên bản đo, **6 lỗi được xác nhận**: một ở 002 (khi tạo công việc đã hoàn thành, ngày hoàn thành do client gửi được lưu); hai ở 004 (lọc nhiều nhãn qua API chỉ trả issue mang đủ mọi nhãn dù đặc tả nói bất kỳ nhãn nào; tạo được issue mang hai nhãn exclusive cùng phạm vi); ba ở 005 (sửa một phần dòng đơn mua bị từ chối trái đặc tả; khi nhận hàng, vị trí đích ghi ở dòng không thắng vị trí đích của đơn; đếm tồn ra đúng số đang có thì không ghi ngày kiểm kê). Cả sáu fail ở cả hai bản nên so phiên bản không bắt được. Ở 001 không lỗi nào được xác nhận.

Một phiên đối chứng không plugin (B0) trên 001 chạy được 81/81, làm lộ cùng 5 hành vi fail như QC Kit, 0 ứng viên và 0 lỗi xác nhận: **trong phiên này không đo được lợi thế nào của QC Kit về tỉ lệ chạy được và số lỗi**. Trên mẫu 40 quy tắc của bốn hạng mục (mỗi hạng mục 10), bộ test QC Kit được kiểm đúng 38/40 (chỉ tính test chạy được lần đầu: 37/40) và không thấy kỳ vọng sai (0/38); hai quy tắc giao diện của Gitea chưa được kiểm vì ca bị bỏ. Con số này phụ thuộc người chấm: riêng ở InvenTree, người chấm ghi rằng nếu hiểu chặt theo câu trích thì chỉ 6/10 quy tắc được kiểm đúng và 3/9 có kỳ vọng sai. Việc duyệt, kiểm lại nghi lỗi và chấm khớp phần lớn do Claude làm theo uỷ quyền; cùng họ mô hình đã sinh test nên kém tin cậy hơn người.

## 1. Giới thiệu

### 1.1 Tổng quan trong một phút

**QC Kit là gì.** QC Kit là một gói cài thêm cho Claude Code. Nó đi từ một yêu cầu viết bằng chữ đến một bộ test chạy được và một báo cáo, qua bốn lệnh người dùng gõ.

**Vấn đề cần giải.** Viết test tay tốn công. Để mô hình ngôn ngữ viết thì nhanh nhưng khó tin: mô hình có thể bịa kết quả mong đợi, lấy hành vi hiện tại của ứng dụng làm kết quả mong đợi, sửa test cho đến khi pass, hoặc tự báo con số đẹp.

**Ý tưởng chính.** Tách việc cần suy luận khỏi việc cần đếm. Claude (mô hình) đọc và viết. Engine (chương trình thường, không gọi mô hình) chạy test, phân loại và đếm. Người duyệt kế hoạch và quyết định đâu là lỗi.

Đầu vào, đầu ra và người dùng được tóm tắt trong bảng sau.

| Mục | Nội dung |
|---|---|
| Ai dùng | Người làm kiểm thử hoặc lập trình viên có một ứng dụng web chạy được trên máy kiểm thử và đã cài Claude Code |
| Đầu vào | Một file mô tả yêu cầu có tiêu chí đánh số; đặc tả OpenAPI và kịch bản người dùng; tài liệu nghiệp vụ (wiki, nếu có); file cấu hình cách khởi động ứng dụng |
| Đầu ra | Kế hoạch test để duyệt; bộ test Playwright cho API và giao diện; kết quả chạy; danh sách nghi lỗi; báo cáo theo từng tiêu chí |
| Người phải làm | Viết hoặc duyệt yêu cầu; duyệt kế hoạch; xác nhận hoặc bác từng nghi lỗi |
| QC Kit không làm | Không sửa mã ứng dụng; không tự quyết đâu là lỗi; test pass không được coi là bằng chứng tính năng đúng |

**Một vòng làm việc:** viết yêu cầu, rồi `/qc:analyze` đề xuất kế hoạch, người duyệt, `/qc:generate` viết test, `/qc:run-test` đóng băng bộ test, chạy, sửa lỗi kịch bản và liệt kê nghi lỗi, người quyết, `/qc:update-result` lập báo cáo.

**Trong lần đo này** (ba ứng dụng: Vikunja với hai hạng mục yêu cầu, Gitea với một, InvenTree với một; mỗi hạng mục một phiên): trước khi sửa, 55/56, 41/43, 38/38 và 61/64 test chạy được; 6 lỗi được xác nhận; so với một phiên không dùng QC Kit (chỉ trên một hạng mục của Vikunja) thì không đo được lợi thế về hai số đó. Nhiều bước theo thiết kế là của người đã do Claude làm theo uỷ quyền (mục 5.10).

### 1.2 Đối chiếu với yêu cầu của đề

Đề C2 yêu cầu sinh test API và test giao diện từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright), đo tỉ lệ chạy được và số lỗi phát hiện. Bảng sau tách từng yêu cầu, nêu phần đáp ứng và chỗ còn yếu. Bốn số trong mỗi ô kết quả lần lượt thuộc PBI 001, PBI 002 (Vikunja), PBI 004 (Gitea) và PBI 005 (InvenTree).

| Yêu cầu của đề | Phần đáp ứng | Kết quả lần đo (001; 002; 004; 005) | Mức đáp ứng và chỗ còn yếu | Mục |
|---|---|---|---|---|
| Sinh test API | `/qc:generate` viết test Playwright gọi REST API | 45, 33, 35 và 47 test API; chạy được trước sửa 45/45, 33/33, 35/35 và 46/47 | Đáp ứng. Ba ứng dụng, mỗi PBI một phiên; chưa tự động kiểm cấu trúc phản hồi theo đặc tả | 5.5; 9.2 |
| Sinh test giao diện | Test Playwright điều khiển trình duyệt, locator theo vai trò và tên phần tử | 11, 10, 3 và 17 test giao diện; chạy được trước sửa 10/11, 8/10, 3/3 và 15/17, sau sửa 11/11, 10/10, 3/3 và 15/17 | Đáp ứng, **yếu hơn rõ phần API**: hai ca giao diện của PBI 002 và bảy ca của PBI 004 không sinh được; PBI 005 sinh đủ 17 ca dù bản chụp thiếu nhiều màn hình, 2 ca không chạy được, 2 ca chập chờn | 5.5; 9.1 |
| Từ đặc tả OpenAPI hoặc kịch bản người dùng | Đầu vào là đặc tả API của ứng dụng, wiki từ tài liệu chính thức, kịch bản người dùng và PBI | Vikunja: 138 đường dẫn, 204 thao tác, 80 kịch bản. Gitea: đặc tả Swagger 2.0 (tiền thân của OpenAPI) 308 đường dẫn, 482 thao tác, 29 kịch bản. InvenTree: OpenAPI 3.0.3, 292 đường dẫn, 617 thao tác, 30 kịch bản | Đáp ứng. Kịch bản do Claude viết từ tài liệu (Vikunja: người duyệt; Gitea và InvenTree: không có người xem); chưa đo riêng đóng góp của từng loại đầu vào | 8.2 |
| Dùng Playwright | Mọi test là file `.spec.ts` của Playwright; engine chạy và phân loại | 56, 43, 38 và 64 test trong bản đóng băng | Đáp ứng | 5.6; 6.4 |
| Đo tỉ lệ chạy được | Engine đóng băng bộ gốc làm mẫu số, chạy ít nhất 2 lượt trên ứng dụng sạch | Trước sửa 55/56, 41/43, 38/38 và 61/64; sau sửa 56/56, 43/43, 38/38 và 61/64 (PBI 004 và 005 không có vòng sửa) | Đáp ứng. Chưa biết độ dao động giữa các phiên; chạy được chưa phải kiểm đúng, nên đo thêm độ khớp đặc tả | 8.4; 9.2 |
| Đo số lỗi phát hiện | So bản đo với một bản mới hơn, rồi đối chiếu từng nghi lỗi với tài liệu | Ứng viên lỗi 0, 2, 0 và 0, chưa ứng viên nào được xác nhận; lỗi xác nhận 0, 1, 2 và 3 | **Đáp ứng yếu:** số lỗi nhỏ; quyết định do Claude, không phải người; 13 trong 21 bản ghi nghi lỗi chưa xác định (2 trong số đó chỉ đến từ test chập chờn); không có danh sách lỗi biết trước nên không biết đã bỏ sót bao nhiêu | 8.5; 9.3 |

### 1.3 Bài toán và câu hỏi nghiên cứu

Cho đặc tả của một ứng dụng web (đặc tả **OpenAPI**, tức file mô tả các endpoint của API, cùng tài liệu nghiệp vụ và kịch bản người dùng), cần sinh test tự động và trả lời hai điều đề bài yêu cầu: test sinh ra có chạy được không, và phát hiện được bao nhiêu lỗi. Khó khăn là test chạy được hay pass chưa chắc kiểm đúng điều đặc tả yêu cầu: mô hình có thể bịa kỳ vọng, hoặc viết kỳ vọng theo hành vi hiện tại của ứng dụng khiến lỗi sẵn có được coi là đúng. Vì vậy đề tài hỏi thêm về độ khớp đặc tả (RQ6).

| Mã | Câu hỏi | Trạng thái trong báo cáo này |
|---|---|---|
| RQ1 | Test API và giao diện sinh bằng QC Kit có tỉ lệ chạy được bao nhiêu? | Đo, mỗi hạng mục một phiên |
| RQ2 | Các bộ test đó phát hiện bao nhiêu lỗi? | Đo; nghi lỗi do phiên Claude quyết theo uỷ quyền (thiết kế: người xác nhận) |
| RQ3 | So với Claude Code không dùng plugin, cùng đầu vào, hai số trên thay đổi thế nào? | Đo một phiên đối chứng (B0), chỉ trên hạng mục đầu (Vikunja); chỉ mô tả |
| RQ4 | Vòng sửa test tăng tỉ lệ chạy được bao nhiêu, đổi lại điều gì? | Mô tả từ chính các phiên đã chạy |
| RQ5 | Với phần API, QC Kit bắt được gì khác Schemathesis (công cụ kiểm thử API không dùng mô hình ngôn ngữ)? | **Không thực hiện** |
| RQ6 | Test sinh ra khớp đặc tả đến mức nào? | Mẫu nhỏ, phiên Claude chấm (giấu tên ở PBI 001); **không có người chấm** |

RQ1–RQ5 cùng hai giả thuyết **H1** (dùng plugin phát hiện nhiều lỗi hơn không dùng) và **H2** (vòng sửa tăng tỉ lệ chạy được mà ít mất khả năng bắt lỗi) được duyệt ngày 2026-12-05; RQ6 được bổ sung cùng ngày. Thiết kế ban đầu gồm 3 hạng mục × 2 cấu hình × 3 lần lặp (khoảng 18 phiên, chưa kể chạy thử và dự phòng), so sánh bằng trung vị, khoảng giá trị và cỡ hiệu ứng Vargha–Delaney Â12. Do hạn nộp và hạn mức gói Claude Pro, đề tài **không lặp, không kiểm H1 và H2, không làm RQ5, không có người chấm** (xem 5.10); cách chấm cũng **chưa được chốt qua một phiên chạy thử (pilot) riêng**. Cùng ngày, sau khi có kết quả trên Vikunja, đề tài đo thêm ứng dụng thứ hai (Gitea, PBI 004) để kết quả bớt phụ thuộc vào một ứng dụng; sau đó, theo yêu cầu của người thực hiện (giải thích vì sao kết quả cao và thử một ứng dụng khó hơn), đo thêm ứng dụng thứ ba (InvenTree, PBI 005). Hai hạng mục này nằm ngoài thiết kế ban đầu.

### 1.4 Đóng góp

Trong phạm vi trên, đề tài tạo ra:

- QC Kit: plugin cho Claude Code cùng một engine đóng băng bộ test, chạy, phân loại kết quả và tính số theo luật cố định;
- một wiki có nhãn nguồn, chuỗi truy vết từ câu trích trong tài liệu đến phép kiểm trong mã test, và các biện pháp chống chép hành vi ứng dụng, chống rò đáp án;
- cách đo gồm tỉ lệ chạy được trên bản đóng băng, ứng viên lỗi qua so hai phiên bản và độ khớp đặc tả chấm theo câu trích;
- số đo mô tả trên ba ứng dụng thật (bốn hạng mục) và một phiên đối chứng, kèm bộ test và kết quả lưu trong kho mã.

## 2. Kiến thức nền và thuật ngữ

Chương này giải thích các khái niệm cần để hiểu phần sau.

### 2.1 Claude Code, plugin, skill, subagent

**Mô hình ngôn ngữ lớn** là mô hình trí tuệ nhân tạo sinh ra văn bản, gồm cả mã chương trình. **Claude** là họ mô hình của Anthropic. **Claude Code** là công cụ chạy trong cửa sổ dòng lệnh: người gõ yêu cầu, Claude đọc file, sửa file và chạy lệnh trên máy trong phạm vi quyền được cấp. Một lượt làm việc liên tục, có chung trí nhớ hội thoại, gọi là một **phiên**.

**Plugin** là gói cài thêm cho Claude Code. QC Kit là một plugin tên `qc`, gồm các skill, các subagent và một engine.

**Skill** là một lệnh đóng gói sẵn chỉ dẫn, viết bằng một file Markdown (văn bản có định dạng đơn giản): các điều cấm, các bước, mẫu đầu ra và danh sách công cụ được cấp quyền sẵn. Ví dụ, gõ `/qc:analyze 001` là gọi skill `analyze` của plugin `qc` với mã yêu cầu 001. Cả bốn skill của QC Kit chỉ chạy khi người gõ lệnh, Claude không tự gọi.

**Subagent** (agent phụ) là một lượt Claude khác được gọi giữa chừng, có ngữ cảnh riêng và chỉ dẫn riêng, nên nhìn vấn đề tách khỏi hội thoại chính. Ba subagent của QC Kit chỉ được đọc và tìm trong file.

### 2.2 REST API, OpenAPI, Playwright

**REST API** là cách một ứng dụng cho chương trình khác gọi vào qua HTTP; mỗi cặp phương thức và đường dẫn, ví dụ `POST /api/v2/projects/{id}/tasks`, là một **endpoint** (thao tác). **OpenAPI** là định dạng chuẩn để mô tả các endpoint: tham số, trường dữ liệu, mã trả về, mô tả từng trường.

**Playwright** là thư viện tự động hóa kiểm thử: test là mã TypeScript, có thể gửi request tới API hoặc điều khiển trình duyệt như người dùng. Phép kiểm một giá trị mong đợi gọi là **assertion**, viết bằng `expect(...)`. Cách chỉ ra một phần tử trên trang (nút, ô nhập) gọi là **locator**.

### 2.3 PBI và tiêu chí nghiệm thu

**PBI** (Product Backlog Item) là một hạng mục yêu cầu. Trong QC Kit, mỗi PBI là một file `pbi.md` gồm mô tả và các **tiêu chí nghiệm thu** (Acceptance Criterion, viết tắt **AC**) đánh số AC1, AC2... Mỗi ca test được đề xuất theo dạng **Given/When/Then**: cho trước trạng thái nào, thực hiện thao tác gì, thì mong đợi điều gì.

### 2.4 Wiki của ứng dụng

OpenAPI không nói hết quy tắc nghiệp vụ, ví dụ ai được xóa, xóa rồi thì sao. QC Kit cho phép kèm một **wiki** của ứng dụng: bộ trang Markdown ghi từng quy tắc, mỗi quy tắc có mã riêng, địa chỉ nguồn và câu trích nguyên văn từ tài liệu. Công cụ **Graphify** dựng thêm một **đồ thị wiki** (bản đồ các trang, đề mục và liên kết) để tìm nhanh trang cần đọc.

### 2.5 Engine

**Engine** của QC Kit là chương trình dòng lệnh viết bằng TypeScript, đóng gói thành một file `plugin/engine/qc.mjs`, chạy bằng Node (môi trường chạy JavaScript). Nó không gọi mô hình ngôn ngữ: cùng dữ liệu thì tính ra cùng kết quả.

### 2.6 Bảng thuật ngữ

| Thuật ngữ | Nghĩa trong báo cáo |
|---|---|
| QC Kit | Plugin cho Claude Code do đề tài xây dựng; QC là kiểm soát chất lượng |
| Claude; Claude Code | Mô hình ngôn ngữ của Anthropic; công cụ dòng lệnh để Claude làm việc trên máy |
| Plugin; skill; subagent | Gói cài thêm; lệnh đóng gói sẵn chỉ dẫn; Claude phụ chạy trong ngữ cảnh riêng, chỉ đọc |
| Phiên | Một lượt làm việc liên tục với Claude Code |
| Engine | Chương trình Node không gọi mô hình ngôn ngữ: đóng băng, chạy, phân loại, tính số |
| API; REST API; endpoint | Giao diện lập trình ứng dụng; API theo kiểu REST; một thao tác của API |
| OpenAPI | Định dạng mô tả các endpoint của API |
| Playwright | Thư viện tự động hóa kiểm thử API và trình duyệt |
| Assertion | Phép kiểm một giá trị mong đợi trong mã test |
| Locator | Cách định vị một phần tử trên giao diện trong test |
| PBI | Product Backlog Item: hạng mục yêu cầu, gồm mô tả và các tiêu chí nghiệm thu |
| AC | Acceptance Criterion: tiêu chí nghiệm thu của một PBI, đánh số AC1, AC2... |
| Plan | Kế hoạch test: danh sách ca test kèm nguồn của từng kết quả mong đợi |
| Wiki | Bộ trang Markdown ghi quy tắc nghiệp vụ, có mã quy tắc, nhãn và câu trích |
| Graphify | Công cụ dựng đồ thị cấu trúc của wiki |
| Guard | Lệnh engine kiểm tĩnh mã test, cấm các thủ thuật làm test pass giả |
| Bản đóng băng | Bản sao kèm mã băm của bộ test gốc; mẫu số của mọi tỉ lệ |
| Chập chờn (flaky) | Test đổi loại kết quả giữa các lượt hoặc phải thử lại |
| Nghi lỗi | Test fail do phép kiểm, chờ người xác nhận hoặc bác |
| Bản đối chiếu | Phiên bản khác của ứng dụng, dùng để chạy lại cùng bộ test |
| Ứng viên lỗi | Test fail ổn định ở bản đo và pass ổn định ở bản đối chiếu |
| Vikunja | Ứng dụng quản lý công việc mã nguồn mở, đối tượng đo |
| Gitea | Phần mềm mã nguồn mở quản lý kho mã Git và issue, đối tượng đo thứ hai |
| InvenTree | Phần mềm mã nguồn mở quản lý kho và sản xuất, đối tượng đo thứ ba |
| Lớp bọc (wrapper) | Chương trình đứng giữa engine và ứng dụng (Gitea, InvenTree), bổ sung thao tác đưa dữ liệu về trạng thái sạch |
| B0 | Cấu hình đối chứng: Claude Code không dùng plugin |
| RQ; H1, H2 | Câu hỏi nghiên cứu; hai giả thuyết (không kiểm trong đề tài này) |
| Schemathesis | Công cụ kiểm thử API không dùng mô hình ngôn ngữ |
| APP; KV; TH; CX | Nguyên nhân fail: ứng dụng lệch đặc tả; kỳ vọng sai; lỗi tích hợp; chưa xác định |
| SHA-256 | Hàm băm, dùng để nhận ra file bị đổi và chọn mẫu theo thứ tự cố định |

## 3. Công trình liên quan

Trong dự án này chỉ [8] được đọc toàn văn (bản HTML, không xem hình, do một phiên Claude kiểm trích dẫn đọc), các bài khác đọc một phần hoặc tóm tắt; mức đọc ghi ở mục Tài liệu tham khảo. Trang arXiv của [4]–[7] không ghi nơi đăng; nơi đăng của các bài còn lại chưa đối chiếu kỷ yếu. Lần tra chỉ gồm một số lượt tìm kiếm, không phải tổng quan hệ thống.

- **Sinh test REST API bằng mô hình ngôn ngữ:** đã có nhiều công cụ, ví dụ AutoRestTest [10]. WFC/WFD [6] bàn cách so sánh công cụ kiểm thử REST và yêu cầu so trên test sinh ra.
- **Chất lượng test do mô hình viết:** All Smoke, No Alarm [8] phân tích tĩnh (khớp mẫu trên diff) 86.156 bản vá của file test trong pull request do agent viết và thấy 80,2% có tín hiệu kiểm tra yếu hoặc không có (không chạy test, không xét kỳ vọng đúng sai). TESSARA [7] đo tỉ lệ script chạy được và mức trạng thái đích khớp ý định (do mô hình phán). Qi và cộng sự [4] coi một test đủ về hành vi khi vừa thực hiện hành vi mà yêu cầu nêu, vừa kiểm đúng kết quả; trong cấu hình có tỉ lệ pass cao nhất của họ (Codex với DeepSeek-V4.1-Flash, chỉ ẩn mã của hành vi đích; trung bình 8 dự án), 82,8% số ca pass nhưng chỉ 33,8% số ca vừa pass vừa diệt hết các lỗi cấy mà test của lập trình viên diệt được.
- **Kỳ vọng đúng hay sai:** Konstantinou và cộng sự [5] (GPT-3.5, Java) thấy khi được đưa mã nguồn, mô hình có xu hướng sinh kỳ vọng theo hành vi thực của mã hơn là hành vi mong đợi. SATORI [2] đo độ chính xác của kỳ vọng sinh từ OpenAPI so với đáp án gán tay, ở mức trường phản hồi.
- **Phân loại test fail:** Khan và cộng sự [3] tách test fail do lỗi thật khỏi test fail do viết sai hoặc hiểu sai đặc tả. RESTestBench [9] nêu rằng không thể tự động phân biệt hai trường hợp này.
- **Phương pháp:** Baltes và cộng sự [1] hướng dẫn nghiên cứu thực nghiệm với mô hình ngôn ngữ: ghi phiên bản mô hình, lặp lại, có mốc so sánh, quy trình người gán nhãn.

Các số đo ở mục 8 là **tự định nghĩa hoặc phỏng theo** các bài trên. Không bài nào đã kiểm đo đúng trường hợp của đề tài (plugin agent sinh test Playwright từ OpenAPI và tài liệu).

## 4. Công cụ QC Kit: thành phần

### 4.1 Kiến trúc

QC Kit chạy bên trong Claude Code, trên thư mục của dự án được kiểm thử. Mọi trao đổi giữa các bước đi qua file trong thư mục đó, nên người đọc được và kiểm lại được. Bảng sau liệt kê các thành phần.

| Thành phần | Nằm ở đâu | Vai trò |
|---|---|---|
| 4 skill | `plugin/skills/` | Bốn lệnh người dùng gõ; chỉ dẫn Claude làm gì ở mỗi bước |
| 3 subagent | `plugin/agents/` | Phân tích yêu cầu, phản biện kế hoạch, đánh giá kết quả |
| Engine | `plugin/engine/` | Khởi động ứng dụng, đóng băng, chạy, phân loại, tính số |
| Cấu hình | `qc/qc.config.json` | Cách khởi động ứng dụng, đưa về trạng thái sạch, dữ liệu mẫu, tài khoản, giới hạn |
| Yêu cầu | `qc/pbi/<mã>/pbi.md` | Mô tả và các tiêu chí nghiệm thu |
| Đặc tả và wiki | trong dự án, cấu hình trỏ tới | Nguồn của kết quả mong đợi |
| Sản phẩm | `qc/pbi/<mã>/` | Spec, plan, test, kết quả chạy, nghi lỗi, báo cáo |

### 4.2 Bốn skill

| Lệnh | Việc chính | Được ghi vào | Lệnh máy được cấp quyền sẵn |
|---|---|---|---|
| `/qc:analyze <mã> [api, ui hoặc all]` | Đọc yêu cầu, đặc tả, wiki; đề xuất đặc tả test và plan | `qc/pbi/<mã>/` | engine `snapshot`; ba lệnh tra của `graphify`; gọi subagent |
| `/qc:generate <mã> [mã ca]` | Viết test Playwright theo plan đã duyệt, không chạy | `qc/pbi/<mã>/tests/` | engine `guard`; ba lệnh tra của `graphify` |
| `/qc:run-test <mã>` | Đóng băng, chạy, sửa lỗi kịch bản có giới hạn, ghi nghi lỗi | `qc/pbi/<mã>/` | các lệnh engine (chỉ dẫn cấm chạy `score`) |
| `/qc:update-result <mã>` | Lập báo cáo theo từng AC, áp quyết định của người | `qc/pbi/<mã>/` | các lệnh engine (chỉ dẫn cấm chạy `score`); gọi subagent |

Quyền cấp sẵn do khai báo ở đầu file skill. Những ranh giới hẹp hơn, ví dụ khi sinh test chỉ được ghi trong `tests/` hay không được đọc thư mục chứa đáp án, là điều cấm viết trong chỉ dẫn, không phải cơ chế cưỡng chế.

### 4.3 Ba subagent

| Subagent | Được gọi ở | Việc | Trả về |
|---|---|---|---|
| `pbi-analyst` | `/qc:analyze` | Phân tích PBI: mỗi AC cần những ca nào | Ca đề xuất, bảng truy vết AC, nghi lệch, câu hỏi |
| `spec-reviewer` | cuối `/qc:analyze` | Phản biện độc lập bản nháp trước khi trình người | Kết luận đạt hoặc cần sửa, vấn đề theo ba mức; skill sửa tối đa một vòng |
| `result-evaluator` | `/qc:update-result` | Đánh giá kết quả chạy, soát lịch sử sửa, độ phủ AC | Nhận xét; skill ghi vào mục riêng của báo cáo |

### 4.4 Engine và các lệnh

Engine được gọi dạng `node plugin/engine/qc.mjs <lệnh> --pbi <mã>`. Mỗi lệnh in một đối tượng JSON và một mã thoát: 0 không có phát hiện, 1 có phát hiện, 2 sai đầu vào, 3 lỗi môi trường, 4 vượt giới hạn quy trình.

| Lệnh | Việc | Ai gọi |
|---|---|---|
| `doctor` | Kiểm môi trường; khởi động ứng dụng, đưa về trạng thái sạch, tạo dữ liệu mẫu | `/qc:run-test` |
| `snapshot` | Chụp cây trợ năng của trang (vai trò và tên các phần tử) để đặt locator theo trang thật | `/qc:analyze`, lớp giao diện |
| `guard` | Kiểm tĩnh mã test, cấm các thủ thuật làm test pass giả (bỏ qua test, bọc `try/catch` quanh phép kiểm, so một giá trị với chính nó, gọi thẳng đường dẫn xóa dữ liệu...) | `/qc:generate`, `/qc:run-test` |
| `freeze` | **Đóng băng** bộ test gốc (lưu bản sao và mã băm); đây là mẫu số của mọi tỉ lệ | `/qc:run-test` |
| `run` | Chạy trên ứng dụng sạch ít nhất 2 lượt, phân loại từng test, tính số | `/qc:run-test` |
| `report` | Tính lại số từ dữ liệu thô, áp quyết định nghi lỗi, ghi báo cáo | `/qc:update-result` |
| `score` | Chạy bộ đã đóng băng và bộ sau sửa trên một phiên bản khác của ứng dụng | Người, ngoài phiên Claude |
| `wiki`, `trace` | Kiểm bằng máy câu trích trong wiki và nguồn của từng kết quả mong đợi (mới thêm, chỉ báo cáo) | Chưa skill nào tự gọi |

### 4.5 Cấu hình dự án

| Trường trong `qc.config.json` | Ý nghĩa |
|---|---|
| `inputs.openapi`, `inputs.scenarios`, `inputs.wiki` | Đặc tả OpenAPI, file kịch bản, thư mục wiki |
| `target` | Lệnh, biến môi trường, cổng và đường dẫn kiểm sống để engine khởi động ứng dụng (hoặc dùng ứng dụng đang chạy sẵn) |
| `reset`, `seed` | Request đưa dữ liệu về trạng thái sạch; các request tạo dữ liệu mẫu |
| `auth` | Tài khoản thử và cách đăng nhập qua API, qua giao diện |
| `allowedHosts`, `guard` | Host duy nhất test được gọi; đường dẫn quản trị bị cấm |
| `maxRepair` | Số vòng sửa tối đa |
| `variants` | Cách chạy bản đối chiếu cho lệnh `score`; bị bỏ khỏi thư mục dùng để sinh test |

### 4.6 Wiki của ứng dụng và đồ thị wiki

Đặc tả OpenAPI không nói hết quy tắc nghiệp vụ, nên đề tài dùng thêm một **wiki** của ứng dụng được đo, viết từ tài liệu chính thức (mỗi ứng dụng một wiki; wiki của Gitea và InvenTree không có mục Quan sát). Mỗi mục mang một nhãn:

| Nhãn | Được dùng để |
|---|---|
| Tài liệu | Làm kỳ vọng. Mỗi quy tắc có mã, đường dẫn bản tải trang gốc, URL và câu trích nguyên văn |
| Quan sát (từ ứng dụng 2.7.0) | Chỉ để biết cách thao tác, định vị phần tử, chuẩn bị dữ liệu |
| Chưa rõ | Không làm kỳ vọng; chuyển thành câu hỏi |

Skill đọc trang mục lục rồi chỉ đọc trang liên quan; thiếu trang quy tắc thì phải dừng, không lấp bằng hiểu biết sẵn có. Trong thư mục dùng để đo, skill còn dùng một **đồ thị cấu trúc của wiki** do công cụ Graphify (bản 0.9.111) dựng, không gọi mô hình, chỉ để **tìm trang cần đọc**, không làm nguồn kỳ vọng; nó được thêm trước khi sinh bất kỳ test đo nào. **Chưa có phép đo nào về việc nó có cải thiện kết quả hay không.**

## 5. Cách QC Kit hoạt động

### 5.1 Luồng bốn bước

Đơn vị công việc là một **PBI** (hạng mục yêu cầu, gồm mô tả và các tiêu chí nghiệm thu đánh số AC1, AC2...). Người dùng đi qua bốn lệnh; giữa các lệnh có hai chỗ người phải quyết. Mỗi bước đọc file của bước trước và ghi file cho bước sau.

| Bước | Ai (theo thiết kế) | Đọc | Ghi | Điều kiện đi tiếp |
|---|---|---|---|---|
| `/qc:analyze` | Claude và hai subagent | PBI, cấu hình, wiki, OpenAPI, kịch bản | `spec.md`, `plan.md`, `plan.json` | Có plan trạng thái nháp |
| Duyệt plan | **Người** | Plan | Dòng `status: approved` | Chỉ người được đặt |
| `/qc:generate` | Claude; engine `guard` | Plan đã duyệt, đặc tả, bản chụp trang | `tests/` | `guard` đã chạy, lỗi do Claude gây ra được sửa |
| `/qc:run-test` | Claude gọi engine | Test, plan | `runs/<mã lần chạy>/` | Hết lỗi sửa được hoặc hết 2 vòng |
| Quyết nghi lỗi | **Người** | Danh sách nghi lỗi, tài liệu | Cờ xác nhận hoặc bác | Chỉ người được quyết |
| `/qc:update-result` | Claude gọi engine | Kết quả chạy, quyết định | `report.md`, `results.json`, `decisions.json` | Kết thúc |

### 5.2 Chuẩn bị đầu vào

Trước khi gõ lệnh đầu tiên, người dùng chuẩn bị: cấu hình `qc/qc.config.json`; file `qc/pbi/<mã>/pbi.md`; đặc tả OpenAPI, kịch bản và wiki nếu có. Thiếu `pbi.md` thì `/qc:analyze` dừng và nói cần tạo gì, không tự viết yêu cầu.

### 5.3 Bước 1: /qc:analyze, đề xuất kế hoạch

1. Kiểm đầu vào: đọc cấu hình và `pbi.md`.
2. Đọc ngữ cảnh: wiki theo mục lục (có đồ thị thì hỏi `graphify` để tìm trang, rồi đọc chính trang đó), phần OpenAPI cần dùng, kịch bản. Với lớp giao diện, gọi engine `snapshot` để chụp trang thật.
3. Gọi subagent `pbi-analyst` để suy ra ca test cho từng AC.
4. Viết `spec.md` (phạm vi, quy tắc kèm nguồn, bảng truy vết AC sang ca, giả định, câu hỏi), `plan.md` mang dòng `status: draft`, và `plan.json` (mỗi ca có trạng thái trước, thao tác, kết quả mong đợi kèm nguồn, dữ liệu).
5. Gọi subagent `spec-reviewer` phản biện; sửa các vấn đề có căn cứ, tối đa một vòng.
6. Trình người dùng bản tóm tắt: số ca theo loại, AC chưa có ca, câu hỏi cần trả lời.

**Claude bị cấm:** viết hay chạy test, sửa mã ứng dụng, tự đặt plan thành đã duyệt, bịa endpoint hay quy tắc, lấy hành vi của mã hay của trang làm kết quả mong đợi, đọc thư mục đáp án. Wiki thiếu trang quy tắc của phần cần dùng thì phải dừng.

### 5.4 Cổng duyệt plan

Người đọc plan, trả lời câu hỏi, rồi tự sửa dòng `status` trong `plan.md` thành `approved`. `/qc:generate` thấy trạng thái khác thì dừng. Cổng này là quy tắc trong chỉ dẫn của skill; engine chỉ ghi lại trạng thái plan lúc đóng băng và cảnh báo nếu chưa duyệt.

### 5.5 Bước 2: /qc:generate, viết test

Claude đọc `plan.json` (nguồn chính), `spec.md`, `pbi.md`, cấu hình và đoạn OpenAPI cần dùng; đọc bản chụp trang và wiki để biết cách thao tác. Sản phẩm là `tests/api/*.spec.ts`, `tests/ui/*.spec.ts` và `tests/generated.md` (ca nào ở file nào, ca nào bỏ và vì sao). Mỗi test mang mã ca, tự tạo dữ liệu của mình, và mỗi assertion nghiệp vụ có chú thích nguồn `// spec:`.

Ca thiếu endpoint, trường, locator hay nguồn thì bị bỏ và ghi lý do, không đoán. Claude không được chạy test, không được thêm kết quả mong đợi ngoài plan, không được dùng `test.skip` hay bọc phép kiểm trong `try/catch`. Cuối bước, engine `guard` kiểm tĩnh bộ test; Claude được sửa vi phạm tối đa 2 lần.

### 5.6 Bước 3: /qc:run-test, đóng băng, chạy, sửa

1. `doctor`: môi trường hỏng thì dừng, không sửa test.
2. `freeze`, đúng một lần: chép bộ test gốc vào `runs/<mã lần chạy>/original/` kèm mã băm. Từ đây số test khai báo là mẫu số cố định.
3. `run`: engine chạy `guard`, sinh các hàm hỗ trợ, khởi động ứng dụng sạch (thư mục dữ liệu mới), chạy từng file test; làm ít nhất 2 lượt. Lần đầy đủ đầu tiên phải chạy đúng bản vừa đóng băng.
4. Phân loại từng test theo bảng sau. Chỉ lỗi của kịch bản được sửa.

| Loại kết quả | Nghĩa | Claude được sửa? |
|---|---|---|
| `passed` | Pass, phép kiểm có chạy | Không (nếu không chập chờn) |
| `assertion_failure` | Phép kiểm không đạt | **Không**: đây là kết quả, ghi thành nghi lỗi |
| `element_mismatch` | Phép kiểm giao diện không thấy phần tử hoặc thấy nhiều phần tử | Chỉ sửa locator khi có bằng chứng test chỉ sai chỗ; nếu không thì là nghi lỗi |
| `vacuous` | Pass nhưng không phép kiểm nào thật sự chạy | Có, để phép kiểm chạy |
| `locator_error`, `script_error`, `harness_error`, `timeout`, `load_error` | Thao tác không thực hiện được, lỗi mã test, lỗi khung chạy, quá giờ, không nạp được file | Có |
| `rejected`, `missing` | Bị `guard` loại; mất so với bản đóng băng | Phải sửa vi phạm hoặc khôi phục |
| `env_error` | Ứng dụng, reset hay dữ liệu mẫu hỏng | Dừng toàn bộ |

**Giới hạn vòng sửa:** tối đa 2. Test đã pass hoặc fail do phép kiểm ở lần đầy đủ đầu (không chập chờn) thì không được đổi; đổi là engine loại. Sau mỗi vòng, `guard` so với bản đóng băng rồi `run` lại. Mỗi thay đổi ghi vào `repairs.md`.
**Ghi nghi lỗi:** mọi test fail do phép kiểm được gom vào `defects.json`: bước tái hiện, mong đợi kèm nguồn, thực tế. Trạng thái ban đầu luôn là nghi lỗi; Claude không được tự xác nhận.

Engine dừng với mã 4 khi quá số vòng sửa, khi cấu hình đổi sau đóng băng, hoặc khi dữ liệu thô của lần chạy bị sửa.

### 5.7 Bước 4: /qc:update-result, báo cáo theo tiêu chí

Người dùng xem nghi lỗi, rồi gõ lệnh kèm `--confirm <mã ca>` hoặc `--reject <mã ca> "lý do"`. Claude chỉ được chuyển đúng các cờ người đã gõ cho engine `report`. Engine tính lại số từ dữ liệu thô, ghi `report.md`, `results.json`, `decisions.json`. Mỗi AC nhận một trạng thái: lỗi đã xác nhận, nghi lỗi, nghi lỗi (flaky), xanh, chưa kiểm đủ hoặc chưa có test. Quyết định gắn với đúng thân test và thông báo lỗi đã xem; một trong hai đổi thì phải quyết lại. Subagent `result-evaluator` viết nhận xét; skill chỉ điền vào mục riêng "nhận xét của Claude, không phải số liệu".

### 5.8 Chấm trên bản đối chiếu

Ứng dụng thật không có sẵn đáp án lỗi. QC Kit dùng thêm một tín hiệu: chạy lại đúng bộ test trên một phiên bản khác của ứng dụng bằng lệnh `score`, ngoài phiên Claude. Mỗi test được so giữa hai bản:

- **Nhóm (a), ứng viên lỗi:** fail ổn định ở bản đo, pass ổn định ở bản đối chiếu. Có thể bản sau đã sửa một lỗi.
- **Nhóm (c), fail cả hai:** có thể là lỗi còn tồn tại, cũng có thể test sai.
- Các nhóm còn lại: pass cả hai; pass ở bản đo nhưng fail ở bản đối chiếu; chập chờn; không chạy được.

Cả (a) và (c) mới là chỗ cần đọc: người phải đối chiếu từng ca với tài liệu rồi mới gọi là lỗi.

### 5.9 Vì sao thiết kế như vậy

| Quyết định thiết kế | Lý do |
|---|---|
| Tách mô hình với engine | Mô hình có thể đếm sai hoặc mô tả quá tốt kết quả của chính nó; engine tính lại từ dữ liệu thô theo luật cố định |
| Duyệt plan trước khi viết test | Sửa một kết quả mong đợi sai trên plan rẻ hơn trên mã; người biết trước test sẽ kiểm gì |
| Đóng băng bộ test trước khi chạy | Giữ mẫu số: bỏ hay làm rỗng test khó không làm tỉ lệ đẹp lên; so được trước và sau sửa |
| Chạy lặp trên ứng dụng sạch | Lộ test chập chờn; dữ liệu của lượt trước không ảnh hưởng lượt sau |
| Vòng sửa có giới hạn, chỉ sửa lỗi kịch bản | Locator hỏng là lỗi của test; phép kiểm fail là thông tin về ứng dụng, sửa đi là mất lỗi |
| Kết quả mong đợi chỉ lấy từ nguồn viết | Nếu chép hành vi ứng dụng thì lỗi sẵn có được coi là đúng |
| Chấm trên bản đối chiếu, chia nhóm (a) và (c) | (a) có thêm tín hiệu từ bản sau; (c) không có, nhưng vẫn có thể là lỗi, nên không bỏ |

### 5.10 Vai trò của AI và người

**Vai trò của AI và người.** Theo thiết kế, Claude Code phân tích, phản biện plan, sinh và sửa test, gom nghi lỗi; engine đóng băng, chạy, phân loại và tính số; người duyệt PBI, kịch bản, plan, quyết nghi lỗi và chấm độ khớp đặc tả. Người thực hiện chịu trách nhiệm nội dung nộp. Claude còn hỗ trợ viết plugin và engine, soạn wiki và kịch bản, tra tài liệu, phản biện thiết kế và **viết bản nháp báo cáo này**.

**Lần đo này khác thiết kế.** Người thực hiện tự duyệt PBI, kịch bản và plan PBI 001. Khoảng 11:35 ngày 2026-12-05, người thực hiện uỷ quyền cho Claude tự kiểm, đánh giá và chốt, không hỏi lại. Từ đó **Claude, không phải người**, quyết nghi lỗi, chấm RQ6, duyệt plan PBI 002 (không có người xem) và commit cục bộ. Cùng họ mô hình sinh test và chấm nên độ tin cậy thấp hơn người chấm. Với PBI 004 (Gitea), wiki do một agent Claude viết, PBI và plan do Claude duyệt không có người xem, nghi lỗi do phiên Claude quản lý quyết khi đã biết kết quả chấm. PBI 005 (InvenTree) làm theo cùng cách: wiki do một agent Claude viết, PBI và plan do Claude duyệt không có người xem, nghi lỗi do phiên Claude quản lý quyết khi đã biết kết quả chấm, RQ6 do một phiên Claude khác chấm.

### 5.11 Truy vết nguồn

Chuỗi truy vết mong muốn: câu trích trong tài liệu → mã quy tắc → ca test trong plan → **assertion** (phép kiểm một giá trị mong đợi) trong mã test → kết quả chạy → nghi lỗi → quyết định (theo thiết kế là của người). Mỗi assertion về nghiệp vụ phải kèm chú thích nguồn `// spec: <nguồn>`. Hai lệnh `wiki` và `trace` (mới thêm, chỉ báo cáo, skill chưa tự gọi) kiểm bằng máy xem câu trích và mã nguồn dẫn có tồn tại và được phép làm kỳ vọng. Đạt hai lệnh này chỉ chứng minh **truy được nguồn**, không chứng minh kỳ vọng đúng nội dung.

Với PBI 001, `trace` chạy **sau khi chạy test, trên bản sao** thư mục đo: truy được nguồn cho 106/117 kỳ vọng trong plan và 222 trong 372 assertion của bản đóng băng (134 thiếu chú thích; phần còn lại ghi theo dạng lệnh không đọc được); test chạy được dẫn tới đủ 12/12 tiêu chí và 28/28 quy tắc.

### 5.12 Kiểm chứng công cụ (không phải kết quả đo)

- Bộ test của chính engine đạt **122/122** và đạt kiểm kiểu tại commit `1ad8601`. Sau khi thêm lệnh `wiki`, `trace` và tích hợp Graphify, bản commit `c3b6c58` đạt **128/128**, kiểm kiểu đạt (engine dùng để đo: xem mục 13).
- Một phiên Claude khác phản biện độc lập và tìm ra nhiều cách làm sai số liệu (ví dụ test không chạy phép kiểm nào vẫn pass, đóng băng lại làm xóa lịch sử); phần lớn đã sửa, một số chỉ sửa một phần.
- Trên Vikunja thật, engine được thử bằng test viết tay: các bước chạy hoạt động, test cố ý sai và test gọi đường dẫn xóa dữ liệu bị xử lý đúng, chạy được trên 2.8.0, chấm trên "biến thể" trùng bản gốc cho 0 ứng viên.
- **Kẽ hở còn lại:** phép kiểm yếu vẫn được tính; định vị sai phần tử kèm phép kiểm "phải ẩn" vẫn pass; test không thấy phần tử hoặc lỗi script có thể được viết lại thành phép kiểm khác rồi pass (có bảng cảnh báo, người phải đọc); `guard` chỉ kiểm tĩnh; mã băm chỉ chống sửa tay vô ý.

## 6. Ví dụ xuyên suốt: ca 002-api-16

Chương này đi theo một ca thật, từ yêu cầu đến quyết định: ca `002-api-16`, dẫn tới nghi lỗi 002-D3. Mọi nội dung lấy từ sản phẩm trong `bench/vikunja/ket-qua/qckit-002/` và phiếu `docs/team/nghi-loi-002.md`. **Duyệt plan và quyết định xác nhận trong ví dụ này do phiên Claude làm theo uỷ quyền, không phải người.**

### 6.1 Yêu cầu: tiêu chí AC6

PBI 002 (công việc, gọi là task) có tiêu chí:

> AC6 (API, giao diện): Đánh dấu xong và mở lại được; `done_at` do server đặt, giá trị client gửi bị bỏ qua. [TSK-R09, TSK-R10]

`done_at` là thời điểm task được đánh dấu hoàn thành. "Client gửi" là giá trị bên gọi API tự điền vào request.

### 6.2 Nguồn: quy tắc TSK-R10 trong wiki

Quy tắc mang nhãn Tài liệu nên được dùng làm kết quả mong đợi. Nguyên văn hai dòng trong wiki:

```text
- **TSK-R10** [Tài liệu] (v2) `done_at` do server đặt, giá trị client gửi bị bỏ qua.
  [raw](raw/api-v2-openapi.json.txt) · http://localhost:3457/api/v2/openapi.json (schema Task) · «When the task was marked as done. Set by the server; ignored on write.»
```

Câu trích nằm trong đặc tả OpenAPI do chính Vikunja 2.7.0 cung cấp: "Do server đặt; bị bỏ qua khi ghi".

### 6.3 Kế hoạch: ca trong plan

`/qc:analyze 002` đề xuất ca sau. Plan PBI 002 được một phiên Claude duyệt nguyên trạng theo uỷ quyền.

| Trường trong `plan.json` | Giá trị |
|---|---|
| Mã ca, lớp, loại, ưu tiên | `002-api-16`, api, negative, P2 |
| Tiêu đề | Chỉ gửi `done_at` không đặt được giá trị |
| Tiêu chí, nguồn | AC6; TSK-R10 |
| Given (cho trước) | DT1 chưa xong (DT1 là task trong dữ liệu mẫu) |
| When (thao tác) | owner PATCH DT1 chỉ có `done_at` năm 2000, GET; owner POST task mới trong DP1 với `done:true` và `done_at` năm 2000, GET |
| Then 1 (mong đợi) | DT1.done vẫn false và `done_at` không bằng 2000-01-01T00:00:00Z |
| Then 2 (mong đợi) | Tạo trả 201; `done_at` của task mới không bằng 2000-01-01T00:00:00Z |
| Giả định | Không |

PATCH là sửa một phần một đối tượng, POST là tạo mới, GET là đọc lại; DP1 là dự án trong dữ liệu mẫu.

### 6.4 Mã test (rút gọn)

`/qc:generate 002` viết ca này vào `tests/api/task-done-repeat.spec.ts`. Đoạn dưới đây được **rút gọn**: phần đầu (PATCH chỉ gửi `done_at`) được thay bằng một dòng chú thích; các dòng còn lại giữ nguyên. Bản đầy đủ nằm trong file nói trên và ở phụ lục của bản Word.

```ts
test('002-api-16 Chỉ gửi done_at không đặt được giá trị', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const dp1 = Number(data.dp1);
  // ... rút gọn: PATCH chỉ gửi done_at cho task DT1 rồi kiểm (phần này đạt)

  const create = await owner.post(`/api/v2/projects/${dp1}/tasks`, {
    data: { title: 'KB done_at', done: true, done_at: '2000-01-01T00:00:00Z' },
  });
  // spec: TSK-R10; tasks-create 201
  expect(create.status()).toBe(201);
  const created = await getTask(owner, (await create.json()).id);
  // spec: TSK-R10
  expect(Date.parse(created.done_at)).not.toBe(Date.parse('2000-01-01T00:00:00Z'));
});
```

`seedApp()` đưa ứng dụng về trạng thái sạch và tạo dữ liệu mẫu; `apiAs('owner')` đăng nhập bằng tài khoản chủ sở hữu. Phép kiểm cuối nói: ngày hoàn thành đọc lại phải **khác** năm 2000 mà test đã gửi.

### 6.5 Chạy trên Vikunja 2.7.0

`/qc:run-test 002` đóng băng 43 test (lần chạy `20261205-083534`) và chạy trên ứng dụng sạch. Ca này là `assertion_failure` ở cả 4 lượt (hai lượt trước sửa, hai lượt sau sửa), không chập chờn, thân test không đổi. Thông báo: mong đợi giá trị khác `946684800000`, tức đúng thời điểm 2000-01-01T00:00:00Z tính bằng mili giây. Vì là phép kiểm fail, vòng sửa không được đụng tới; ca được ghi thành nghi lỗi D3 trong `defects.json`.

### 6.6 Chấm trên bản đối chiếu 2.8.0

Lệnh `score` chạy lại ca này trên 2.8.0 ba lượt: cả ba đều fail. Vậy ca thuộc nhóm **(c) fail cả hai**, không phải ứng viên (a). Nếu chỉ đếm ứng viên từ việc so hai phiên bản thì lỗi này bị bỏ qua.

### 6.7 Kiểm lại và quyết định

Một phiên Claude, theo uỷ quyền, gửi request trực tiếp tới một ứng dụng 2.7.0 riêng (không chạy bộ test, không kiểm qua giao diện):

| Thao tác kiểm lại trên 2.7.0 | `done_at` đọc lại | Nhận xét |
|---|---|---|
| PATCH chỉ gửi `done_at` trên task chưa xong | `0001-01-01T00:00:00Z` | Đúng: giá trị client không được lưu |
| POST tạo `done:true` kèm `done_at` năm 2000 | `2000-01-01T00:00:00Z` | Trái đặc tả: giá trị client được lưu |
| POST tạo `done:true`, không gửi `done_at` | `0001-01-01T00:00:00Z` | Server không tự đặt |
| PATCH `done:true` kèm `done_at` năm 2000 | Giờ của server | Đúng |

Quyết định: **XÁC NHẬN**, vì tạo là một thao tác ghi, và hai đặc tả cùng phiên bản 2.7.0 (v2 và v1) nói thẳng trường này do server đặt, không nguồn nào nói ngược. Lý lẽ ngược mạnh nhất: đường tạo có thể cố ý giữ `done_at` để nhập dữ liệu từ nơi khác, và 2.8.0 vẫn fail. Tiêu đề ca cũng hẹp hơn chỗ fail: phần chỉ gửi `done_at` bằng PATCH đạt, phần fail là tạo task. Quyết định được ghi vào engine bằng `report --pbi 002 --run 20261205-083534 --confirm 002-api-16`; engine đặt AC6 là "lỗi đã xác nhận". **Chưa có người kiểm quyết định này.**

## 7. Cài đặt và sử dụng

Yêu cầu: Claude Code đã đăng nhập (không cần khóa API riêng), Node 22 trở lên; dự án được kiểm thử cài `@playwright/test`, và Chromium nếu có test giao diện. Dùng đồ thị wiki thì cần thêm lệnh `graphify`. Từ gốc kho mã:

```sh
npm install
npx playwright install chromium
claude --plugin-dir ./plugin
```

Sau khi tạo `qc/qc.config.json` và `qc/pbi/001/pbi.md`, gõ trong Claude Code:

```sh
/qc:analyze 001                 # đề xuất spec và plan
# người đọc plan.md rồi sửa dòng đầu thành: status: approved
/qc:generate 001                # viết test theo plan
/qc:run-test 001                # đóng băng, chạy, sửa lỗi kịch bản, ghi nghi lỗi
/qc:update-result 001           # lập báo cáo theo từng AC
/qc:update-result 001 --confirm 001-api-40          # người xác nhận một nghi lỗi
/qc:update-result 001 --reject 001-api-40 "lý do"   # hoặc bác
```

Chấm trên bản đối chiếu, chạy ngoài phiên Claude:

```sh
node plugin/engine/qc.mjs score --project <thư mục dự án> --pbi 001 --variant <tên bản> --repeat 3
```

Chỉ chạy trên môi trường kiểm thử: test sinh ra có thể ghi và xóa dữ liệu, và `guard` chỉ kiểm tĩnh, không phải môi trường cô lập.

## 8. Thiết kế thực nghiệm

### 8.1 Đối tượng đo

#### Vikunja

**Vikunja** (quản lý dự án và công việc; backend Go, giao diện Vue; giấy phép AGPL-3.0-or-later; chạy bằng một file trên Windows, dữ liệu SQLite; kho mã khoảng 177 MB theo GitHub ngày 2026-12-04). Bản đo là **2.7.0** (phát hành 2026-10-02), bản đối chiếu là **2.8.0** (2026-11-05). API được test là API v2, đặc tả OpenAPI 3.1 do chính bản 2.7.0 cung cấp, gồm 138 đường dẫn và 204 thao tác. Các ứng dụng nhỏ dùng khi phát triển công cụ không được lấy làm số liệu.

#### Gitea

**Gitea** (phần mềm mã nguồn mở, giấy phép MIT, để tự chạy dịch vụ quản lý kho mã Git kèm theo dõi issue; chạy bằng một file trên Windows, dữ liệu SQLite). Bản đo là **1.27.0**, bản đối chiếu là **1.27.3**, chọn theo một quy tắc cố định ghi ở `bench/gitea/phien-ban.txt`: dòng phiên bản nhỏ ổn định mới nhất có ít nhất ba bản vá, đo bản .0 và đối chiếu bản vá cao nhất; không đọc ghi chú phát hành. API được test là `/api/v1`, đặc tả Swagger 2.0 của bản 1.27.0 gồm 308 đường dẫn và 482 thao tác. Gitea không có endpoint đưa dữ liệu về trạng thái sạch, nên đề tài viết một **lớp bọc** (`bench/gitea/wrapper.mjs`): dựng một lần dữ liệu chuẩn, chạy Gitea sau một máy chủ chuyển tiếp và thêm hai đường dẫn để khôi phục dữ liệu và đăng nhập. Engine **không bị sửa**.

#### InvenTree

**InvenTree** (phần mềm mã nguồn mở quản lý kho và sản xuất: linh kiện, định mức vật tư, lệnh sản xuất, đơn mua, đơn bán, trả hàng). Bản đo là **1.7.0**, bản đối chiếu là **1.7.5**, chọn bằng cùng quy tắc cố định chỉ dựa trên danh sách tên phiên bản (ghi ở `bench/inventree/phien-ban.txt`). Ứng dụng được dựng trên Windows từ gói mã nguồn theo tag và gói giao diện dựng sẵn do dự án phát hành (dự án không kèm file mã băm; mã SHA-256 ghi lại là số tự tính), chạy bằng máy chủ waitress với dữ liệu SQLite. API được test nằm dưới `/api`, đặc tả OpenAPI 3.0.3 do chính ứng dụng cung cấp, gồm 292 đường dẫn và 617 thao tác. Như với Gitea, đề tài viết một **lớp bọc** (`bench/inventree/wrapper.mjs` cùng `serve.py`) chuyển tiếp yêu cầu, đưa dữ liệu về trạng thái sạch (khôi phục cơ sở dữ liệu, file tải lên và bộ nhớ đệm) và đăng nhập; engine **không bị sửa**. Lý do chọn, quyết trước khi đo: có tính toán, vòng đời trạng thái, ràng buộc giữa nhiều đối tượng và phân quyền theo vai trò, và ít phổ biến hơn Gitea. Gọi InvenTree là **khó hơn** là nhận định theo các tiêu chí (chuỗi trạng thái đơn mua, nhận hàng, điều chỉnh tồn, quyền, nhiều thực thể phụ thuộc nhau; 36 quy tắc trong wiki, 64 ca trong plan), **không phải một đại lượng đo được**.

### 8.2 Đầu vào

| PBI | Nội dung | Số AC | Kịch bản được trỏ tới |
|---|---|---|---|
| 001 | Vòng đời dự án (project) và phân quyền | 12 | KB-P01–P32 |
| 002 | Công việc (task): tạo, sửa, hoàn thành, ngày, lặp, nhân bản, xóa | 11 | KB-T01–T27 |
| 003 | Nhãn, danh sách, sắp xếp, lọc, tìm, nhập nhanh | 11 | KB-T28–T48 |

Wiki có 80 kịch bản (55 API, 25 giao diện) cho 34 tiêu chí; 77 trên 83 quy tắc của hai phần Project và Task có kịch bản. Kịch bản do Claude viết lại từ tài liệu, người thực hiện duyệt ngày 2026-12-05. Máy đã kiểm sự tồn tại của các tham chiếu quy tắc, thao tác API và 101/101 câu trích khớp bản tải trang gốc; **chưa kiểm cách diễn giải từng quy tắc**. Dữ liệu mẫu được tạo lại trên ứng dụng sạch: ba người dùng (chủ sở hữu, quyền ghi, quyền đọc), hai dự án cha con, ba công việc, một nhãn.

**PBI 004 (Gitea)** gồm issue, nhãn, milestone và quyền cộng tác viên trên một repository, 10 tiêu chí nghiệm thu. Wiki do một agent Claude viết từ tài liệu docs.gitea.com dòng 1.27 và đặc tả: 35 quy tắc nhãn Tài liệu, 29 kịch bản (21 API, 8 giao diện); lệnh `wiki` của engine khớp 58/58 câu trích với bản tải lưu trong kho. PBI do một phiên Claude duyệt theo uỷ quyền, không có người xem. Dữ liệu mẫu: ba người dùng (chủ sở hữu, quyền ghi, quyền đọc), một repository riêng tư, một nhãn, một milestone và hai issue.

**PBI 005 (InvenTree)** là đơn mua và điều chỉnh tồn kho (lập và phát hành đơn mua, nhận hàng, hoàn tất; thêm, bớt, đếm, chuyển, gộp tồn, trạng thái tồn, số serial), 10 tiêu chí nghiệm thu. Wiki do một agent Claude viết từ tài liệu trong thư mục `docs/docs/` của gói mã nguồn 1.7.0 và đặc tả: 36 quy tắc nhãn Tài liệu, không có mục Quan sát, 30 kịch bản (20 API, 10 giao diện); lệnh `wiki` của engine khớp 94/94 câu trích với bản chép lưu trong kho. PBI do một phiên Claude duyệt theo uỷ quyền, không có người xem. Dữ liệu mẫu: ba người dùng (`manager`, `buyer`, `viewer`), nhóm linh kiện, kho và kệ, hai linh kiện có định mức vật tư, nhà cung cấp, khách hàng, hai dòng tồn kho, một đơn mua, một đơn bán và một lệnh sản xuất.

### 8.3 Quy trình một phiên

Trong báo cáo, "một phiên" của một PBI là một lượt đi hết quy trình trong thư mục tách riêng, bằng phiên Claude mới (các lệnh có thể nằm ở các phiên Claude khác nhau): phân tích → người duyệt plan nguyên trạng hoặc yêu cầu sửa → sinh test → đóng băng và chạy trên bản đo → sửa có giới hạn → báo cáo → chấm ngoài phiên trên bản đối chiếu (3 lượt) → đọc từng ứng viên và nghi lỗi. Các bước của người là theo thiết kế (thực tế: 5.10). Bắt đầu từ PBI 001; PBI 002 và 003 chỉ chạy nếu còn hạn mức; PBI 004 trên Gitea và PBI 005 trên InvenTree được thêm sau.

Đối chứng **B0** (một phiên, chỉ PBI 001) là Claude Code không dùng plugin. Thư mục làm việc có cùng engine, OpenAPI, wiki, PBI và cấu hình (khác cổng), không có plan, skill hay đồ thị Graphify. Hai prompt cố định ở `bench/vikunja/b0/` mang theo ràng buộc định dạng của engine, quy tắc nguồn của kỳ vọng và giới hạn 2 vòng sửa. **Prompt được viết sau khi đã thấy kết quả của QC Kit.**

Trên Gitea, PBI 004 đi cùng quy trình đó nhưng không có phiên đối chứng. Thư mục đo chỉ có một file chạy 1.27.0, không có các bản tải trang tài liệu (chỉ giữ file đặc tả mà PBI trỏ tới), và file cấu hình trong đó chứa mật khẩu tài khoản quản trị của ứng dụng thử cục bộ.

Trên InvenTree, PBI 005 cũng không có phiên đối chứng. Thư mục đo không chứa bản chép tài liệu gốc (cùng giao thức với hai ứng dụng kia; câu trích đã được kiểm ở wiki trong kho, 94/94). Ứng dụng InvenTree là một cây mã nguồn nên không được chép vào thư mục đo; file cấu hình trỏ tới nó qua một junction (liên kết thư mục) nằm cạnh thư mục đo, và theo nhật ký các phiên không đọc mã nguồn qua đó.

### 8.4 Số đo tự động (định nghĩa theo mã engine)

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

### 8.5 Số lỗi phát hiện

Mỗi test được so giữa bản đo và bản đối chiếu (Vikunja: 2.7.0 và 2.8.0; Gitea: 1.27.0 và 1.27.3; InvenTree: 1.7.0 và 1.7.5); "ổn định" là mọi lượt cho cùng một loại.

| Nhóm | Điều kiện | Ý nghĩa |
|---|---|---|
| (a) Ứng viên lỗi | Fail ổn định (`assertion_failure` hoặc `element_mismatch`) ở bản đo, pass ổn định ở bản đối chiếu | Có thể là lỗi đã được sửa, **chưa phải lỗi** |
| (c) Fail cả hai | Fail ổn định ở cả hai | Có thể là lỗi còn tồn tại, hoặc test sai |
| Khác | Pass cả hai; pass ở bản cũ nhưng fail ở bản mới; chập chờn; không chạy được | Báo số lượng |

Bộ gốc và bộ sau sửa được chấm riêng, không cộng. Engine so **loại** kết quả, không so nguyên nhân, nên phải đọc từng ca. **Lỗi đã xác nhận** là ca người đối chiếu với tài liệu và quyết định đúng là ứng dụng sai, đã gom trùng, đã loại khác biệt do tính năng mới; nghi lỗi chỉ đến từ test chập chờn đếm riêng. Ở lần đo này, việc đối chiếu do một phiên Claude làm theo uỷ quyền, với ba mức: xác nhận, bác, chưa xác định. Mỗi test fail được ghi nguyên nhân: ứng dụng lệch đặc tả (APP), kỳ vọng sai (KV), lỗi tích hợp như dữ liệu hoặc định vị (TH), chưa xác định (CX).

### 8.6 Độ khớp đặc tả (RQ6, chấm theo câu trích)

Đơn vị chấm là **một quy tắc nhãn Tài liệu nêu trong AC** của PBI, kèm mã và câu trích (vì hạn nộp, rút gọn so với thiết kế chấm theo từng vế kiểm được). Mỗi PBI lấy 10 quy tắc (PBI 001 và 002 đều là 10 trong 28; PBI 004 là 10 trong 35; PBI 005 là 10 trong 36) theo thứ tự băm SHA-256 với hạt giống cố định, chốt ngày 2026-12-05 trước khi có plan và test của bất kỳ phiên đo nào (PBI 004 và 005 lập sau thời điểm đó; danh sách mẫu của chúng được tính bằng đúng công thức đã chốt, không chọn tay, riêng PBI 004 tính sau khi đã chạy test). Nguồn làm chuẩn: quy tắc nhãn Tài liệu, OpenAPI, AC trong PBI, quy ước kiểm của bộ kịch bản.

Mỗi phép kiểm được gắn nhãn: **khớp** (nguồn suy ra đúng kỳ vọng); **trái** (nguồn nói ngược); **không căn cứ** (không nguồn nào nêu, kể cả đòi chặt hơn nguồn); **lỏng** (kiểm ít hơn nguồn đòi); **không phán được** (nguồn mơ hồ). Phép kiểm chỉ để chuẩn bị không tính. Từ đó mỗi quy tắc có một trạng thái: **Đúng** (có phép kiểm khớp, không có trái hay không căn cứ); **Sai** (có trái hoặc không căn cứ, không test nào khác kiểm đúng; khớp lẫn trái trong cùng một test cũng là Sai); **Mâu thuẫn** (một test kiểm đúng, test khác kiểm sai); **Chưa kiểm** (kể cả chỉ kiểm lỏng); **Chưa xác định** (loại khỏi tử và mẫu, báo số lượng).

- **Được kiểm đúng** = Đúng / (Đúng + Sai + Mâu thuẫn + Chưa kiểm)
- **Kỳ vọng sai** = (Sai + Mâu thuẫn) / (Đúng + Sai + Mâu thuẫn)

Báo hai lớp: trên toàn bộ test trong bản đóng băng gốc, và chỉ trên test chạy được. Cách chấm theo quy tắc không thấy được kỳ vọng bịa nằm ngoài mọi quy tắc, nên cần chấm thêm một mẫu test nhỏ.

Thiết kế là người chấm, trước khi xem kết quả chạy. **Thực tế:** các phiên Claude chấm, không được đưa kết quả chạy. PBI 001: hai bộ (QC Kit, B0) dưới nhãn X, Y, khóa mở sau, chấm sau khi test đã chạy; giấu tên chỉ ở nhãn bộ, cách đặt tên file và văn phong vẫn khác. PBI 002: chỉ một bộ nên không giấu tên. Mỗi bộ chấm thêm một mẫu 3 test, chọn theo băm SHA-256. Phiếu: `docs/team/rq6-cham.md`, `rq6-cham-002.md`. PBI 004: một phiên Claude chấm, không được đưa kết quả chạy, một bộ nên không giấu tên; phiếu `rq6-cham-004.md`. PBI 005: một phiên Claude khác chấm cùng cách; người chấm ghi thêm kết quả nếu hiểu chặt hơn theo câu trích; phiếu `rq6-cham-005.md`.

### 8.7 Chống chép hành vi ứng dụng và chống rò đáp án

| Nguy cơ | Biện pháp | Mức bảo đảm |
|---|---|---|
| Kỳ vọng chép theo hành vi ứng dụng | Kỳ vọng chỉ từ PBI, OpenAPI, quy tắc nhãn Tài liệu; mục Quan sát và bản chụp trang bị cấm làm kỳ vọng | Quy tắc trong chỉ dẫn, không cưỡng chế được hoàn toàn |
| Sửa test cho xanh | Phép kiểm fail là kết quả, không được sửa; test đã pass hoặc fail do phép kiểm ở lần chạy đầy đủ đầu (không chập chờn) mà bị đổi thân thì engine loại | Engine, còn kẽ hở (mục 5.12) |
| Mất test khó khỏi mẫu số | Mẫu số lấy từ bản đóng băng; đóng băng nhiều lần bị cảnh báo | Engine |
| Biết trước lỗi đã sửa ở bản sau | Khi viết wiki cấm đọc changelog, trang phát hành, issue, commit, mã nguồn, bộ test có sẵn của ứng dụng được đo và phiên bản khác | Quy tắc |
| Phiên sinh test thấy đáp án | Chạy trong thư mục sao chép nằm ngoài kho mã, chỉ có plugin, đặc tả, wiki, PBI và một file chạy bản đo; không có mã nguồn ứng dụng, không có cấu hình bản đối chiếu; chấm trên bản đối chiếu làm ngoài phiên | Thư mục tách riêng **không phải sandbox** (môi trường cô lập); phải kiểm nhật ký phiên |

## 9. Kết quả

Số đo tự động lấy nguyên từ đầu ra của engine. PBI 003: không thực hiện.

### 9.1 Các phiên đã chạy

Mọi phiên chạy ngày 2026-12-05 trong thư mục đo tách riêng. Các phiên trên cả ba ứng dụng dùng mô hình `claude-sonnet-5-5`, Claude Code 2.1.334, mức suy luận (effort) high. Trên Vikunja, PBI 002 dùng cùng plugin và engine đã đo PBI 001 (bản sau khi thêm câu vào skill).

| Bước | PBI 001 | PBI 002 |
|---|---|---|
| Phân tích | 10:24:48–10:37:44. Trước đó hai lần không dùng: một lần chết do phiên điều khiển kết thúc, một lần chủ động dừng để thêm Graphify. Một lệnh bị từ chối quyền | 11:43:15–11:46:59 (28 lượt hội thoại), ngắt vì hạn mức; nối lại 15:18:13–15:26:33 (41 lượt). Một lệnh `python -c` bị từ chối, phiên làm tiếp bằng Grep, Read |
| Duyệt plan | **Người thực hiện** (trước khi uỷ quyền), nguyên trạng | **Một phiên Claude** theo uỷ quyền, nguyên trạng, không có người xem |
| Sinh test | Lần 1 (10:52:14–10:52:56) dừng vì lệnh `node -e` bị từ chối (đúng luật skill), không ghi file; thêm vào skill một câu về cách tra đặc tả; lần 2 (phiên mới, 10:53:41–10:59:15) sinh 56/56 test, bị từ chối quyền trước khi ghi file danh sách cuối | 15:28:10–15:34:58 (68 lượt, không lệnh nào bị từ chối): 43/45 test |
| Chạy test | 11:00:06–11:12:12, 1 vòng sửa (tối đa 2); được cấp thêm quyền đọc thư mục phiên của chính nó | 15:35:22–15:46:36 (32 lượt), 1 vòng sửa (tối đa 2) |
| Chấm 2.8.0 (ngoài phiên Claude, 3 lượt) | 11:12:37–11:27:52 (`20261205-040022-2.8.0-1`) | 15:46:51–16:03:43 (`20261205-083534-2.8.0-1`) |
| Quyết nghi lỗi (Claude) | Kiểm lại trên 2.7.0, ghi vào engine 11:41 | Kiểm lại trên 2.7.0, ghi vào engine 16:08 |

| Bước | PBI 004 (Gitea) | PBI 005 (InvenTree) |
|---|---|---|
| Phân tích | 922 giây; plan 45 ca | 982 giây; plan 64 ca. Một phiên trước đó bị dừng vì chụp trang đăng nhập hết thời gian chờ (xem dưới bảng) |
| Duyệt PBI và plan | **Một phiên Claude** theo uỷ quyền, không có người xem | **Một phiên Claude** theo uỷ quyền, không có người xem, không trả lời các câu hỏi mở |
| Sinh test | 143 giây thì bị ngắt vì hết hạn mức 5 giờ, nối tiếp trong cùng phiên bằng một câu trung tính, thêm 177 giây; 38/45 ca (35 API, 3 giao diện) | 468 giây; 64/64 ca (47 API, 17 giao diện); `guard` đạt (8 file, 0 vi phạm) |
| Chạy test | 442 giây; lần chạy `20261205-131602`: 38 test, 0 vòng sửa (tối đa 2) | 857 giây, dừng vì một lệnh bị từ chối quyền, nối tiếp 56 giây; lần chạy `20261205-144113`: 64 test, 0 vòng sửa (tối đa 2) |
| Chấm bản đối chiếu (ngoài phiên, 3 lượt) | 1.27.3: 20:23:15–20:33:49 (`20261205-131602-1.27.3-1`) | 1.7.5: 21:56:41–22:15:39 (`20261205-144113-1.7.5-1`) |
| Quyết nghi lỗi (Claude) | Phiên Claude quản lý, khi đã biết kết quả chấm; tái hiện bằng request trên cả hai bản | Phiên Claude quản lý, khi đã biết kết quả chấm; D1–D5 tái hiện bằng request trên cả hai bản, D6–D9 chỉ đọc lại mã test, ảnh chụp và nhật ký |

| Plan | Ca | API | Giao diện | happy | negative | boundary | business-rule | state | Giả định |
|---|---|---|---|---|---|---|---|---|---|
| PBI 001 | 56 | 45 | 11 | 12 | 15 | 6 | 15 | 8 | 5 |
| PBI 002 | 45 | 33 | 12 | 12 | 9 | 5 | 10 | 9 | 5 |
| PBI 004 | 45 | 35 | 10 | 10 | 10 | 5 | 12 | 8 | 11 |
| PBI 005 | 64 | 47 | 17 | 12 | 13 | 7 | 20 | 12 | 17 |

Hai plan trên Vikunja có ca cho mọi AC; bản sửa sau phản biện của agent phụ **không được phản biện lại**. PBI 002 không sinh được hai ca giao diện: 002-ui-05 (thiếu locator cho ngày bắt đầu, kết thúc) và 002-ui-06 (`guard` cấm `evaluate`), nên AC4 không còn test giao diện; hai ca này nằm ngoài mẫu số N. `guard` sau khi sinh loại 0 test ở cả hai PBI trên Vikunja; số cảnh báo "assertion không có chú thích nguồn" là **134** ở PBI 001 và 0 ở PBI 002.

**Kiểm nhật ký:** PBI 001 không thấy đọc ra ngoài thư mục đo, trừ file đầu ra dài của chính phiên; không có chuỗi "2.8.0" hay file ghi quan sát hành vi. Bốn phiên của PBI 002 không đọc ra ngoài thư mục đo, không có chuỗi "2.8.0" hay file quan sát. PBI 004: kiểm nhật ký không thấy đọc ra ngoài thư mục đo. PBI 005: nhật ký các phiên phân tích, sinh test và chạy test không thấy đọc ra ngoài thư mục đo, không có chuỗi phiên bản đối chiếu; đường dẫn tới thư mục chạy ứng dụng chỉ xuất hiện trong file cấu hình `qc.config.json`. Phiên chạy của B0: xem mục 11.

**PBI 004:** plan có ca cho cả 10 tiêu chí. Bảy ca giao diện không sinh được (004-ui-01, 02, 05, 06, 07, 08, 10): bản chụp giao diện không mở form New Label và các ô chọn Labels, Assignees nên không có cơ sở đặt locator; vì vậy AC1, AC2, AC6, AC7 không còn test giao diện. Đây là điểm yếu thật của bước chụp trang. `guard` đạt sau một lần sửa ở bước sinh test.

**PBI 005:** plan có ca cho cả 10 tiêu chí và phiên sinh test viết đủ 64/64 ca. Phải đọc con số này cùng một khác biệt: bản chụp giao diện thiếu menu đã mở, form và hộp thoại, skill `/qc:generate` yêu cầu bỏ ca thiếu locator có cơ sở (ở Gitea phiên bỏ 7 ca), nhưng phiên này vẫn sinh cả 17 ca giao diện; file `generated.md` của chính phiên ghi các locator đó chưa được kiểm chứng. Vì vậy mẫu số của hai ứng dụng không được tạo theo cùng một cách.

**Khác biệt khi đo trên InvenTree.** Phiên phân tích đầu tiên bị dừng vì chụp trang đăng nhập hết thời gian chờ. Nguyên nhân quan sát được: ứng dụng xóa ô tên đăng nhập nếu ô được điền trước khi việc kiểm phiên đăng nhập xong. Đề tài đổi cấu hình `auth.ui.path` thành `/web/home`, dựng lại thư mục đo và chạy phiên mới; đây là quan sát khi dựng môi trường, **không tính** là lỗi do công cụ tìm. Reviewer của bước phân tích kết luận "cần sửa" (không có mục mức chặn), bản đã sửa không được phản biện lại. Phiên chạy test dừng vì một lệnh `node -e` do phiên tự thêm bị từ chối quyền; phiên quản lý trả lời "tiếp tục" cho đúng phiên đó để ghi `defects.json` và `repairs.md`; không test nào bị đổi.

### 9.2 RQ1 và RQ4: khả năng chạy, trước và sau sửa

**Trả lời ngắn cho RQ1:** trước khi sửa, 55/56 test (PBI 001), 41/43 (PBI 002), 38/38 (PBI 004) và 61/64 (PBI 005) chạy được. Phần API chỉ có một test không chạy được (005-api-09); các chỗ hụt còn lại đều ở giao diện.

**Trả lời ngắn cho RQ4:** trên Vikunja, một vòng sửa mỗi PBI đưa tỉ lệ chạy được lên 56/56 và 43/43, chỉ đổi cách chờ hoặc locator, không đổi phép kiểm; PBI 004 không cần vòng sửa nào; PBI 005 cũng không có vòng sửa dù còn 3 test không chạy được và 2 test chập chờn (xem mục 10.1).

Số đếm trên N, từ `run.json` của lần chạy `20261205-040022` (001), `20261205-083534` (002), `20261205-131602` (004) và `20261205-144113` (005); cả bốn lần chạy hoàn tất. Cột "chạy được gồm lệch phần tử" trùng cột "chạy được" ở mọi hàng, trừ giao diện của PBI 005 (16/17 so với 15/17), nên lược.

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
| 004 API | Trước sửa | 35 | 35/35 | 32/35 | 32/35 | 0/35 | 35/35 | 0 |
| 004 API | Sau sửa | 35 | 35/35 | 32/35 | 32/35 | 0/35 | 35/35 | 0 |
| 004 giao diện | Trước sửa | 3 | 3/3 | 3/3 | 3/3 | 0/3 | 3/3 | 0 |
| 004 giao diện | Sau sửa | 3 | 3/3 | 3/3 | 3/3 | 0/3 | 3/3 | 0 |
| 005 API | Trước sửa | 47 | 46/47 | 39/47 | 39/47 | 0/47 | 47/47 | 0 |
| 005 API | Sau sửa | 47 | 46/47 | 39/47 | 39/47 | 0/47 | 47/47 | 0 |
| 005 giao diện | Trước sửa | 17 | 15/17 | 12/17 | 12/17 | 2/17 | 17/17 | 0 |
| 005 giao diện | Sau sửa | 17 | 15/17 | 12/17 | 12/17 | 2/17 | 17/17 | 0 |

Gộp hai lớp: PBI 001 chạy được 55/56 trước và 56/56 sau, pass 48/56 và 49/56; PBI 002 chạy được 41/43 và 43/43, pass 37/43 và 39/43; PBI 004 chạy được 38/38, pass 35/38, không có vòng sửa; PBI 005 chạy được 61/64 (62/64 nếu tính cả lệch phần tử), pass 51/64, không có vòng sửa. Ở PBI 005, ba test không tính là chạy được là 005-api-09 (lỗi khung chạy: ứng dụng trả 400 ở bước chuẩn bị, xem nghi lỗi 005-D1), 005-ui-10 (lệch phần tử: không thấy chữ overdue) và 005-ui-16 (lỗi định vị: không có tab History); hai test chập chờn là 005-ui-01 (một lượt máy chủ trả 500, nhật ký ghi "database is locked") và 005-ui-07 (chưa rõ nguyên nhân). Phiên chạy test ghi lý do không sửa: sửa 005-api-09 sẽ đi vòng qua chỗ ứng dụng đang từ chối; hai test chập chờn không đủ bằng chứng là do cách chờ. Trên Vikunja, trước sửa chỉ có giao diện không chạy được: 001-ui-07 (lỗi khung chạy `net::ERR_ABORTED`, chập chờn), 002-ui-02 và ui-04 (lỗi định vị). ui-07 được thêm hai lệnh chờ; nguyên nhân là suy đoán, lần chạy sau đạt chưa chứng minh được. ui-02, ui-04 chỉ đổi hai dòng locator theo bản chụp trang. Không phép kiểm nào bị đổi, `guard` không loại thay đổi nào. Test chập chờn 002-api-28 do bước chuẩn bị trả 500 (SQLite báo "database is locked"), không sửa.

### 9.3 RQ2: ứng viên lỗi và lỗi được xác nhận

**Trả lời ngắn cho RQ2:** so bản đo với bản đối chiếu cho 0, 2, 0 và 0 ứng viên lỗi (PBI 001, 002, 004, 005), chưa ứng viên nào được xác nhận; sau khi đối chiếu tài liệu, 6 lỗi được xác nhận (một ở PBI 002, hai ở PBI 004, ba ở PBI 005), cả sáu thuộc nhóm fail cả hai bản, do phiên Claude quyết theo uỷ quyền.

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
| 004 gốc | API | 35 | 0 | 3 | 32 | 0 | 0 | 0 |
| 004 gốc | Giao diện | 3 | 0 | 0 | 3 | 0 | 0 | 0 |
| 004 sau sửa | API | 35 | 0 | 3 | 32 | 0 | 0 | 0 |
| 004 sau sửa | Giao diện | 3 | 0 | 0 | 3 | 0 | 0 | 0 |
| 005 gốc | API | 47 | 0 | 7 | 39 | 0 | 0 | 1 |
| 005 gốc | Giao diện | 17 | 0 | 2 | 12 | 0 | 2 | 1 |
| 005 sau sửa | API | 47 | 0 | 7 | 39 | 0 | 0 | 1 |
| 005 sau sửa | Giao diện | 17 | 0 | 2 | 12 | 0 | 2 | 1 |

Pass cũ, fail mới: ở PBI 001 (api-21, 34, 35, 36, ui-08) đều là thao tác xóa, test đòi mã 3001 hoặc 4002, 2.8.0 trả 3018 hoặc 4040; ở PBI 002 là api-31 (4002 thành 4040 sau khi xóa) và api-13 (2.8.0 trả 422 cho `hex_color` 7 ký tự). Ca giao diện "không chạy được" của PBI 002 là ui-02, ui-04 (bộ gốc, locator hỏng) và ui-12 (2.8.0 không còn hộp xác nhận xóa). Giải thích bằng thùng rác (tài liệu ghi có từ 2.8.0) hay bằng việc 2.8.0 siết kiểm tra là **diễn giải của Claude**, engine chỉ so loại kết quả. PBI 004 không có test nào thuộc nhóm pass cũ, fail mới, chập chờn hay không chạy được. PBI 005 không có test pass cũ, fail mới; có hai test giao diện chập chờn và hai test không chạy được (005-api-09, 005-ui-16).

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

**PBI 004 (Gitea).** Ba test fail đều ổn định ở cả 1.27.0 và 1.27.3. Phiên Claude quản lý quyết theo uỷ quyền, khi đã biết kết quả chấm, sau khi tái hiện bằng request API trên dữ liệu mới ở cả hai bản (hai bản cho đầu ra giống nhau).

| Mã, test (Gitea) | Nguồn của kỳ vọng | Mong đợi / thực tế trên 1.27.0 | Nhóm | Quyết định (Claude) |
|---|---|---|---|---|
| 004-D1, api-16 | Đặc tả, tham số `labels`: «Fetch only issues that have any of this label names.» | Lọc hai nhãn trả 3 issue mang một trong hai / chỉ trả 1 issue mang cả hai | (c) | **Xác nhận** (có giới hạn) |
| 004-D2, api-06 (ca giả định) | Đặc tả: «Return all users that have write access and can be assigned to issues» | Người chỉ có quyền đọc không được gán / gán được, trả 201 | (c) | Chưa xác định |
| 004-D3, api-22 | Tài liệu Labels: «Scoped labels are used to ensure at most a single label with the same scope is assigned to an issue or pull request.» | Nhiều nhất một nhãn cùng phạm vi / tạo issue kèm hai nhãn thì mang cả hai | (c) | **Xác nhận** |

- **004-D1:** đặc tả API nói "bất kỳ" (any), hành vi là "mọi" (all). Giới hạn: tài liệu giao diện lại viết lọc nhiều nhãn lấy issue có mọi nhãn đã chọn, nên lỗi có thể nằm ở câu mô tả trong đặc tả chứ không ở mã; phép đo không phân định được. Dù sửa ở đâu, đặc tả API và hành vi đang trái nhau.
- **004-D3:** thêm hai nhãn đó vào issue có sẵn thì chỉ còn một nhãn (đúng), còn tạo issue kèm cả hai thì giữ cả hai. Câu trích được phiên quản lý đối chiếu với bản tải trang tài liệu trong kho; phiên phân tích không kiểm được vì thư mục đo không có bản tải.
- **004-D2:** hành vi lặp lại được và không nhất quán với danh sách người gán được, nhưng không câu nào nói lời gọi gán phải bị từ chối hay bỏ qua.
- Cả ba nằm ở nhóm (c): bản vá 1.27.3 không đổi ba hành vi này, nên chênh lệch phiên bản không giúp xác nhận. Một lỗi 500 phát hiện bằng thao tác tay khi tái hiện D2 **không tính** vào số lỗi của công cụ.

**PBI 005 (InvenTree).** Phiên chạy test ghi 9 bản ghi nghi lỗi. Phiên Claude quản lý quyết theo uỷ quyền, khi đã biết kết quả chấm: D1 đến D5 được tái hiện bằng request API trên dữ liệu mới ở cả hai bản (hai bản cho đầu ra giống nhau), D6 đến D9 chỉ đọc lại mã test, ảnh chụp trang lúc fail và nhật ký.

| Mã, test (InvenTree) | Nguồn của kỳ vọng | Mong đợi / thực tế trên 1.7.0 | Nhóm | Quyết định (Claude) |
|---|---|---|---|---|
| 005-D1, api-03, 06 | OpenAPI `order_po_line_partial_update`: sửa một phần, không trường nào bắt buộc | Sửa một vài trường của dòng đơn mua được / trả 400 nếu không gửi lại `order` và `part` | (c) | **Xác nhận** |
| 005-D2, api-04 (ca giả định) | Tài liệu: supplier part đã tắt «will no longer be available for selection in new purchase orders» | API từ chối thêm nó vào đơn mới / trả 201 | (c) | Chưa xác định |
| 005-D3, api-14, 42 (ca giả định) | Tài liệu: thứ tự ưu tiên tiền tệ (dòng, đơn, nhà cung cấp, cơ sở) | Hàng nhận về mang GBP / mang USD | (c) | Chưa xác định |
| 005-D4, api-15 | Tài liệu: «A destination specified at the line item level will override the destination specified at the order level.» | Hàng vào vị trí đích của dòng / vào vị trí đích của đơn | (c) | **Xác nhận** (có giới hạn) |
| 005-D5, api-25 | Tài liệu: «**Last Stocktake** - Date that this stock item was last counted» | Đếm xong ghi ngày kiểm kê / đếm ra đúng số đang có thì ngày để trống | (c) | **Xác nhận** (có giới hạn) |
| 005-D6, ui-10 (ca giả định) | Tài liệu: đơn quá Target Date «will be marked as *overdue*» | Giao diện có chữ overdue / không thấy | (c) | Chưa xác định |
| 005-D7, ui-06 | Tài liệu: vị trí đích của dòng thắng vị trí đích của đơn | Form nhận hàng điền sẵn vị trí của dòng / phép kiểm không đọc được giá trị ô nhập | (c) | **Bác** (lỗi ở test) |
| 005-D8, ui-01 (chập chờn) | AC1; tài liệu về đơn mua gắn với nhà cung cấp | Tạo được một đơn mới / một lượt máy chủ trả 500 | chập chờn | Chưa xác định |
| 005-D9, ui-07 (chập chờn, ca giả định) | Tài liệu: nhận hàng cần quyền thêm trên đơn mua | Người chỉ xem không có thao tác nhận / một lượt đếm được 1 | chập chờn | Chưa xác định |

- **005-D1:** mọi lời gọi sửa một phần dòng đơn mua đều bị từ chối trừ khi gửi lại cả `order` và `part`. Khi gửi đủ, giới hạn chiết khấu 0 đến 100 vẫn đúng; lỗi nằm ở đường sửa một phần. Hệ quả cho chính bộ test: trong 005-api-03 và 005-api-06, các phép kiểm đòi mã 4xx cho yêu cầu sửa sai đã đạt **vì lý do khác** (thiếu `order`, `part`), không phải vì quy tắc cần kiểm; 005-api-09 dừng ở bước chuẩn bị vì cùng nguyên nhân.
- **005-D4:** khi gọi API nhận hàng mà không gửi vị trí, vị trí đích của dòng chỉ có tác dụng nếu đơn không khai vị trí đích. Giới hạn: câu tài liệu nằm ở phần mô tả thao tác trên giao diện, và ảnh chụp ở 005-ui-06 cho thấy form giao diện điền sẵn đúng vị trí của dòng.
- **005-D5:** hai mặt hàng cùng được đếm, lệnh báo thành công, nhưng mặt hàng đếm ra đúng số cũ không được ghi ngày kiểm kê. Giới hạn: có thể ứng dụng cố ý bỏ qua mặt hàng không đổi, tài liệu không nói như vậy.
- **005-D2, D3, D6** chưa xác định vì nguồn không nói API hay giao diện phải làm đúng như ca giả định đòi. **005-D7** bị bác: ảnh chụp lúc fail cho thấy ô vị trí đã có đúng giá trị, còn phép kiểm `toContainText` không đọc giá trị ô nhập.
- **005-D8, D9** chỉ đến từ test chập chờn nên engine liệt kê riêng, không cộng vào 7 bản ghi còn lại (xác nhận 3, chờ xem 3, bác 1); báo cáo này đếm đủ 9 bản ghi, gồm 5 chưa xác định. 005-ui-16 (không có panel History) không nằm trong nghi lỗi và không tính.
- Cả ba lỗi được xác nhận đều còn ở 1.7.5, nên chênh lệch phiên bản không tìm ra lỗi nào. Đề tài không tra issue, changelog hay mã nguồn để biết các hành vi này đã được báo trước hay chưa.

Engine ghi PBI 001 (D2 là một bản ghi): xác nhận 0, chờ xem 4, bác 1; AC6, AC9, AC11 "nghi lỗi", AC3 "chưa kiểm đủ", còn lại "xanh". PBI 002: xác nhận 1, chờ xem 3, bác 0; AC5, AC9 "nghi lỗi", AC6 "lỗi đã xác nhận", AC10 "chưa kiểm đủ", còn lại "xanh" (AC4 xanh chỉ với 1 test API). PBI 004: xác nhận 2, chờ xem 1, bác 0; AC2 "nghi lỗi", AC5 và AC7 "lỗi đã xác nhận", bảy tiêu chí còn lại "xanh". PBI 005: xác nhận 3, chờ xem 3, bác 1, cộng 2 bản ghi chờ xem chỉ từ test chập chờn liệt kê riêng; AC1, AC2, AC4, AC6 "lỗi đã xác nhận", AC5 "nghi lỗi", AC3 và AC7–AC10 "xanh". Ở ba PBI đầu không nghi lỗi nào chỉ đến từ test chập chờn. **Gộp bốn PBI: 21 bản ghi nghi lỗi (gồm 2 chỉ từ test chập chờn), 6 được xác nhận, 2 bác, 13 chưa xác định; ứng viên (a) 0, 2, 0 và 0, không ứng viên nào được xác nhận.**

### 9.4 RQ6: độ khớp đặc tả trên mẫu

**Trả lời ngắn cho RQ6:** trên mẫu 40 quy tắc của bốn PBI, bộ test QC Kit kiểm đúng 38/40 (chỉ tính test chạy được: 37/40) và không thấy kỳ vọng sai (0/38). Mẫu nhỏ, do phiên Claude chấm, không phải người, và **phụ thuộc người chấm**: riêng PBI 005, nếu hiểu chặt theo câu trích thì chỉ 6/10 được kiểm đúng và 3/9 có kỳ vọng sai.

Người chấm là các phiên Claude ở 8.6. "Chạy được" tính theo lần chạy đầy đủ đầu. Mọi hàng đều có 0 quy tắc Sai, 0 Chưa xác định và 0 quy tắc chỉ được kiểm lỏng. Hai hàng cuối tính lại theo cách đọc chặt mà người chấm PBI 005 ghi thêm.

| Bộ | Phạm vi | Đúng | Mâu thuẫn | Chưa kiểm | Được kiểm đúng | Kỳ vọng sai |
|---|---|---|---|---|---|---|
| QC Kit, 001 | Toàn bộ test gốc | 10 | 0 | 0 | 10/10 | 0/10 |
| QC Kit, 001 | Chỉ test chạy được | 10 | 0 | 0 | 10/10 | 0/10 |
| QC Kit, 002 | Toàn bộ test gốc | 10 | 0 | 0 | 10/10 | 0/10 |
| QC Kit, 002 | Chỉ test chạy được | 9 | 0 | 1 | 9/10 | 0/9 |
| QC Kit, 004 | Toàn bộ test gốc | 8 | 0 | 2 | 8/10 | 0/8 |
| QC Kit, 004 | Chỉ test chạy được | 8 | 0 | 2 | 8/10 | 0/8 |
| QC Kit, 005 | Toàn bộ test gốc | 10 | 0 | 0 | 10/10 | 0/10 |
| QC Kit, 005 | Chỉ test chạy được | 10 | 0 | 0 | 10/10 | 0/10 |
| QC Kit, gộp bốn PBI | Toàn bộ test gốc | 38 | 0 | 2 | 38/40 | 0/38 |
| QC Kit, gộp bốn PBI | Chỉ test chạy được | 37 | 0 | 3 | 37/40 | 0/37 |
| B0, 001 | Toàn bộ test gốc | 9 | 1 | 0 | 9/10 | 1/10 |
| B0, 001 | Chỉ test chạy được | 9 | 1 | 0 | 9/10 | 1/10 |
| QC Kit, 005, đọc chặt | Toàn bộ test gốc | 6 | 3 | 1 | 6/10 | 3/9 |
| QC Kit, gộp bốn PBI, 005 đọc chặt | Toàn bộ test gốc | 34 | 3 | 3 | 34/40 | 3/37 |

- Bỏ 001-ui-07 không đổi trạng thái quy tắc nào (PRJ-R17, PRJ-R18 còn test khác kiểm đúng); B0 chạy được 81/81. Ở PBI 002, bỏ ui-02 và ui-04 làm TSK-R08 thành Chưa kiểm vì chỉ ui-04 kiểm.
- B0 mâu thuẫn ở PRJ-R17: một test giao diện đòi ô thêm task vắng mặt trên dự án lưu trữ, không nguồn nào nêu. QC Kit không có assertion lỏng; B0 có ở một quy tắc (PRJ-R16).
- Mẫu test có kỳ vọng trái hoặc không căn cứ: 0/3 ở cả ba bộ Vikunja được chấm.
- **RQ6 của PBI 004:** hai quy tắc Chưa kiểm là GIT-R31 và GIT-R25, quy tắc giao diện nằm ở các ca bị bỏ. Mọi test đều chạy được nên lớp chỉ test chạy được trùng lớp toàn bộ. Mẫu 3 test (004-api-14, 33, 24): 0/3 có kỳ vọng trái hoặc không căn cứ, api-33 có một chỗ dẫn nguồn lệch. Danh sách mẫu được tính sau khi đã chạy test, bằng công thức chốt trước.
- Số của PBI 004 phụ thuộc diễn giải: nếu tính cả test API cho GIT-R25 thì là 9/10; GIT-R30 chỉ đúng nhờ một vế, đòi đủ mọi vế thì thành Chưa kiểm; nếu hiểu chặt câu "nhiều nhất một" của GIT-R29 thì test đòi đúng một nhãn có thể làm quy tắc thành Mâu thuẫn.
- **RQ6 của PBI 005:** cả 10 quy tắc mẫu có phép kiểm khớp. Phiếu chấm không tách lớp chỉ test chạy được; báo cáo suy ra bằng cách bỏ ba test không chạy được (005-api-09, ui-10, ui-16) khỏi phiếu, khi đó mọi quy tắc mẫu vẫn còn test khớp. Mẫu 3 test (005-api-40, 17, 23): 0/3 có kỳ vọng trái hoặc không căn cứ; api-23 có chỗ kiểm lỏng (mục nhật ký mới bất kỳ cũng đạt).
- **PBI 005 nếu đọc chặt:** người chấm ghi bốn chỗ tự diễn giải: API phải từ chối supplier part đã tắt (câu trích chỉ nói không còn được chọn); đóng đơn chưa đủ mà thiếu cờ `accept_incomplete` phải bị từ chối; từ chối toàn bộ yêu cầu khi một phần số serial trùng; và mức giá theo số lượng chỉ kiểm được một phần. Nếu hiểu chặt cả bốn thì còn Đúng 6, Mâu thuẫn 3, Chưa kiểm 1. Một mẫu 10 quy tắc đổi từ 10/10 xuống 6/10 chỉ vì cách đọc, nên **không nên đọc RQ6 như một số đo khách quan**.
- **Chấm tĩnh không thấy hết:** người chấm PBI 005 chỉ đọc mã test, không có kết quả chạy, và coi yêu cầu đổi supplier part trong 005-api-03 (đòi mã 4xx) là suy ra được từ quy tắc. Khi kiểm nghi lỗi mới thấy yêu cầu đó bị từ chối vì lý do khác (005-D1). Quy tắc liên quan vẫn còn phép kiểm khớp khác trong cùng test.
- Chênh lệch giữa QC Kit và B0 **không có ý nghĩa**: phiên chấm coi xóa dự án cháu là suy ra được từ "child projects" (diễn giải 5); chấm khác thì QC Kit cũng là 9/10 ở PBI 001.
- **Hai phiên Claude đánh giá ngược nhau.** Ở mẫu của PBI 001, phiên chấm coi phép kiểm đọc lại `abcdef1` của api-11 là khớp, còn phiên kiểm nghi lỗi bác đúng kỳ vọng đó (D3); theo phiên sau thì mẫu này là 1/3. Báo cáo giữ số của phiếu, không phân xử (PRJ-R10 không nằm trong 10 quy tắc mẫu). Nhẹ hơn, ở PBI 002 phiếu chấm api-14 là khớp nhưng ghi rằng cách hiểu khác về câu nguồn có thể ra "không phán được", còn nghi lỗi tương ứng (002-D2) để chưa xác định; chấm theo cách khác đó không đổi số nào ở bảng trên.

### 9.5 RQ3: so với không dùng plugin (chỉ PBI 001)

**Trả lời ngắn cho RQ3:** với một phiên mỗi bên trên PBI 001, không đo được lợi thế nào của QC Kit về tỉ lệ chạy được và số lỗi. Trên Gitea và InvenTree chưa có phiên đối chứng.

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

## 10. Thảo luận

### 10.1 Vì sao tỉ lệ chạy được cao: trước sửa hay sau sửa

Câu hỏi tự nhiên khi thấy số này là: cao nhờ vòng sửa, hay cao ngay từ đầu, và nhờ đâu. **Trả lời ngắn: gần như cao ngay từ đầu; còn nhờ đâu thì đề tài chưa tách được.** Vòng sửa chỉ thêm 3 test chạy được và 3 test pass trên cả bốn hạng mục. Bảng sau đặt cạnh nhau hai mẫu số: số test đã sinh và số ca trong kế hoạch.

| PBI | Chạy được trên test đã sinh: trước, sau | Chạy được trên ca trong plan: trước, sau | Pass trên test đã sinh: trước, sau | Vòng sửa |
|---|---|---|---|---|
| 001 (Vikunja) | 55/56, 56/56 | 55/56, 56/56 | 48/56, 49/56 | 1 |
| 002 (Vikunja) | 41/43, 43/43 | 41/45, 43/45 | 37/43, 39/43 | 1 |
| 004 (Gitea) | 38/38, 38/38 | 38/45, 38/45 | 35/38, 35/38 | 0 |
| 005 (InvenTree) | 61/64, 61/64 | 61/64, 61/64 | 51/64, 51/64 | 0 |
| Cộng bốn PBI | 195/201, 198/201 | 195/210, 198/210 | 171/201, 174/201 | 2 |

Hai mẫu số cho hai ấn tượng khác nhau. "198/201" chỉ nói về những test đã được viết ra; so với kế hoạch thì là 198/210, vì 9 ca, đều ở giao diện, không sinh được (2 ở PBI 002, 7 ở PBI 004).

**Chạy được không có nghĩa test đúng hay mạnh.** Nó chỉ nói test đi được tới phép kiểm. Ngay trong các bộ này: test 001-api-11 chạy được nhưng kỳ vọng của nó bị bác khi kiểm lại (001-D3); người chấm RQ6 chỉ ra một phép kiểm trong 004-api-23 (tên nhãn kết thúc bằng `/`) luôn đạt dù ứng dụng hiểu quy tắc đúng hay sai; trong 005-api-03 và 005-api-06, các yêu cầu sửa sai đòi mã 4xx bị từ chối vì thiếu `order`, `part` (nghi lỗi 005-D1) chứ không vì quy tắc cần kiểm, nên phép kiểm đạt vì lý do sai.

**Trên ứng dụng khó hơn (InvenTree).** Đề tài thêm InvenTree để xem số cao có giữ được trên một ứng dụng nhiều trạng thái và ràng buộc hơn không. Kết quả của một phiên:

- Tỉ lệ chạy được vẫn cao, 61/64 (95.3%), nhưng pass thấp hơn: 51/64 (79.7%), trong khi ba hạng mục trước pass 49/56, 39/43 và 35/38 sau sửa. Các bộ test khác nhau nên đây là mô tả, không phải so sánh có kiểm soát.
- 13 test không pass gồm 10 fail do phép kiểm (hai trong số đó chập chờn), 1 lệch phần tử, 1 lỗi định vị và 1 lỗi khung chạy. Có 2 test chập chờn, 3 test không tính là chạy được, và không test nào được cứu bằng vòng sửa.
- Cả ba lỗi được xác nhận vẫn còn ở 1.7.5, nên cách so hai phiên bản (nhóm (a)) không bắt được lỗi nào.
- Có phép kiểm yếu đạt vì lý do sai (005-api-03, 005-api-06). Vậy "chạy được" và "pass" không bảo đảm test kiểm đúng điều cần kiểm.
- Mọi quyết định lỗi và điểm RQ6 của InvenTree là của các phiên Claude theo uỷ quyền, không có người.

**Các yếu tố có thể làm số cao.** Đây là giả thuyết, **chưa tách được** vì đề tài không có thí nghiệm loại bỏ từng yếu tố:

- Phần lớn là test API (160 trong 201 test), đi theo đặc tả API được mô tả rõ.
- Phần giao diện yếu hơn (trước sửa 36/41 chạy được, API 159/160), và 9 ca giao diện không sinh được đã nằm ngoài mẫu số test đã sinh.
- Wiki và kịch bản được viết riêng cho từng ứng dụng; dữ liệu mẫu được chuẩn bị sẵn và ứng dụng được đưa về trạng thái sạch trước mỗi lượt.
- Cả ba ứng dụng đều mã nguồn mở; mô hình có thể đã biết cách chúng hoạt động, nhất là hai ứng dụng phổ biến hơn.
- Wiki do cùng họ mô hình viết, cách diễn đạt có thể vừa tay mô hình sinh test.

**Đối chứng.** Trên Vikunja PBI 001, Claude Code không dùng plugin, cùng đầu vào, cũng chạy được 81/81 mà không cần sửa. Gitea và InvenTree không có phiên đối chứng. Vì vậy **tỉ lệ cao không chứng minh là nhờ QC Kit**.

### 10.2 Nhận xét theo từng mặt

Một cửa sổ hạn mức 5 giờ của gói Pro cạn trong khoảng 11:47–11:49 ngày 2026-12-05 (đặt lại 15:00), ngắt phiên chạy B0 và phân tích PBI 002 (đều được nối lại), và phiên chấm RQ6 PBI 001 sau khi đã ghi xong phiếu. Không có số hạn mức chi tiết hơn. Phiên sinh test của PBI 004 cũng bị ngắt một lần vì hết hạn mức 5 giờ rồi được nối tiếp.

- **Khả năng chạy:** trước sửa, 159/160 test API chạy được (trường hợp hụt là 005-api-09); giao diện là 36/41. Tỉ lệ cao chỉ nói test thực thi tới phép kiểm, phải đọc cùng độ khớp, tỉ lệ giữ lại, số test bị đổi và số ca không sinh được (hai ca ở PBI 002, bảy ca ở PBI 004, đều là giao diện).
- **Phát hiện lỗi:** cả sáu lỗi được xác nhận lộ ra qua test fail trên bản đo rồi đối chiếu đặc tả hoặc tài liệu, không qua so phiên bản. Vikunja 2.8.0 còn đổi hành vi, làm test đúng theo tài liệu cũ chuyển sang fail; Gitea 1.27.3 và InvenTree 1.7.5 không đổi các hành vi được xác nhận là lỗi. Số lỗi nhỏ không chứng minh ứng dụng ít lỗi: chỉ bốn nhóm chức năng, mỗi PBI một phiên.
- **Độ khớp:** theo cách chấm chính, mẫu quy tắc của cả bốn PBI không thấy kỳ vọng sai của QC Kit (ở PBI 004 có hai quy tắc giao diện chưa được kiểm), nhưng kết quả phụ thuộc cách đọc (PBI 005 đọc chặt: 3/9) và không thấy hết: kỳ vọng bị bác ở 001-D3 (bộ B0 cũng có) nằm ngoài 10 quy tắc, trong một test chạy được. So với B0, không có số đo nào để giải thích vì sao không thấy lợi thế.
- **Vòng sửa:** tăng một test chạy được ở PBI 001 và hai ở PBI 002, chỉ đổi cách chờ hoặc locator; PBI 004 và 005 không có vòng sửa. Quá nhỏ để nói về giá trị của vòng sửa.
- **Ý nghĩa:** lần đo cho thấy một quy trình, trong đó mô hình viết test còn chương trình thường giữ mẫu số và đếm, đi hết được trên ba ứng dụng thật; sang ứng dụng thứ hai và thứ ba không phải sửa engine, mỗi ứng dụng chỉ cần một lớp bọc để đưa dữ liệu về trạng thái sạch (InvenTree còn phải đổi đường dẫn đăng nhập trong cấu hình). Nó **không** cho thấy QC Kit tạo nhiều test chạy được hơn hay tìm nhiều lỗi hơn so với dùng Claude Code trực tiếp. Khác biệt là có plan để người duyệt, nguồn truy được và số do engine tính; đó là đặc điểm thiết kế, giá trị của chúng chưa được đo. Một điểm cho cách đo: cả sáu lỗi được xác nhận nằm ở nhóm fail cả hai bản, nên nếu chỉ đếm khác biệt giữa hai phiên bản thì sẽ không thấy lỗi nào trong số đó.

## 11. Hạn chế và mối đe dọa tính hợp lệ

| Hạn chế, mối đe dọa | Ảnh hưởng và cách xử lý |
|---|---|
| **Không có người chấm:** cùng họ mô hình viết wiki, kịch bản, test, rồi duyệt plan PBI 002, PBI và plan PBI 004 và 005, quyết nghi lỗi (PBI 004, 005: khi đã biết kết quả chấm) và chấm RQ6 theo uỷ quyền | Cách hiểu sai có thể lặp lại mà không bị phát hiện; không có độ đồng thuận giữa người chấm; các phiên đã đánh giá ngược nhau (9.4) |
| Mỗi PBI một phiên, ba ứng dụng, bốn nhóm chức năng; mô hình có thể đã học các ứng dụng này, nhất là Vikunja và Gitea phổ biến hơn | Không biết độ dao động, không khái quát; kỳ vọng phải dẫn câu trích nhưng không loại trừ được |
| **Riêng Gitea:** tài liệu dòng 1.27 trên docs.gitea.com tự ghi là của 1.27.3, tức bản đối chiếu; thư mục đo không có bản tải trang tài liệu; chỉ 3 test giao diện; bản vá không đổi ba hành vi bị nghi; chưa chạy đối chứng không plugin; cấu hình đo chứa tài khoản quản trị của ứng dụng thử cục bộ | Kỳ vọng có thể theo tài liệu của bản khác; phiên phân tích không kiểm được câu trích từ trang tài liệu; (a) = 0 nên so phiên bản không giúp xác nhận; không so được với Claude Code trực tiếp; phiên sinh test đọc được tài khoản quản trị (chỉ có trên dữ liệu tạm) |
| **Riêng InvenTree, môi trường:** dữ liệu được đưa về sạch bằng lớp bọc (khôi phục cơ sở dữ liệu trong tiến trình); không có tiến trình nền, plugin của ứng dụng bị tắt; chạy bằng waitress trên Windows với SQLite; việc chặn ứng dụng gọi ra mạng chưa được kiểm chứng; có junction tới thư mục ứng dụng chứa mã nguồn (nhật ký cho thấy không đọc); thư mục đo không có bản chép tài liệu gốc; theo phiên quản lý, tài liệu tải về có thể đã được cập nhật sau khi phát hành (wiki ghi bản chép lấy từ `docs/docs/` trong gói 1.7.0 tải theo tag, dự án không kèm mã băm); chưa chạy đối chứng không plugin | Hành vi cần tiến trình nền hay plugin không được đo; test chập chờn do "database is locked" có thể do môi trường; không so được với Claude Code trực tiếp; câu trích chỉ được kiểm ở wiki trong kho (94/94) |
| **Riêng InvenTree, quy trình:** phiên phân tích đầu bị dừng và phải sửa cấu hình đăng nhập; phiên sinh test viết đủ 17 ca giao diện dù bản chụp thiếu menu, form, hộp thoại; phiên chạy test dừng vì một lệnh bị từ chối rồi được bảo "tiếp tục" (không test nào đổi); plan được Claude duyệt mà không trả lời câu hỏi mở, bản sửa sau phản biện không được phản biện lại; theo ghi nhận của phiên quản lý, ở phiên lập wiki một lệnh định đọc ngoài thư mục tài liệu bị bộ phân loại quyền chặn (không có đầu ra), file `CLAUDE.md` trong gói bị công cụ tự chèn vào (đã bỏ qua) và phiên có thấy nhãn bản đo, bản đối chiếu; "khó hơn" là nhận định theo tiêu chí | Mẫu số giao diện không tạo cùng cách với Gitea; locator chưa kiểm chứng có thể làm test fail hoặc kiểm lệch; phiên lập wiki không hoàn toàn mù về phiên bản; không kết luận được gì theo độ khó |
| Cách chấm chưa chốt qua pilot riêng | Phải diễn giải khi chấm, ví dụ trạng thái dựng sẵn không tính là kỳ vọng (nếu tính, mẫu test của B0 thành 1/3), chỉ đòi 404 mà không đòi mã là lỏng. Đủ danh sách trong hai phiếu chấm |
| Chấm độ khớp phụ thuộc diễn giải của người chấm (PBI 004: có thể là 9/10, hoặc thấp hơn 8/10 và có quy tắc Mâu thuẫn; PBI 005: đọc chặt còn 6/10, 3/9 kỳ vọng sai); danh sách mẫu PBI 004 tính sau khi chạy test, mẫu PBI 005 tính sau thời điểm chốt công thức | Số RQ6 không nên so sánh sát giữa các hạng mục; các diễn giải được ghi trong phiếu chấm và ở 9.4; công thức chọn mẫu chốt từ trước |
| Plan có ca giả định (5 mỗi PBI trên Vikunja, 11 ở PBI 004, 17 ở PBI 005), bản sau sửa không được phản biện lại, người duyệt (người hoặc Claude) không sửa ca nào; PBI 001 có 134 cảnh báo thiếu chú thích nguồn | Kỳ vọng sai có thể đi thẳng vào test; truy vết bằng máy không đầy đủ |
| Công cụ thay đổi giữa chừng (một câu vào skill sinh test), có lần chạy bị bỏ; engine dựng từ `1ad8601`, còn skill có phần chỉ được commit sau ở `c3b6c58` | Test PBI 001 sinh bằng bản plugin khác bản lúc phân tích; số liệu không phản ánh công sức các lần bỏ; tái lập phải ghép hai commit |
| Kịch bản trong đầu vào đã dẫn hết quy tắc nêu ở AC | RQ6 đo mức trung thành với wiki và kịch bản, không đo ý định thật của sản phẩm |
| Người viết wiki đã chạy thử ứng dụng Vikunja; phiên điều phối đã mở trang changelog; wiki nêu vài mục chỉ có từ bản sau | Quan sát tách khỏi wiki, kịch bản viết lại bằng phiên chỉ đọc wiki, PBI không chọn theo changelog; phiên sinh test biết có bản mới hơn. Vài kịch bản vẫn chạm chỗ đã biết ứng dụng lệch tài liệu: hành vi đã quan sát không tính cho công cụ |
| Tài liệu trực tuyến không đánh phiên bản; đối chiếu bằng bản kế tiếp có thêm tính năng; engine so loại kết quả, 2–3 lượt không loại hết chập chờn | Có thể thổi hoặc sót lỗi (một câu ở trang thùng rác mâu thuẫn PRJ-R24 mà wiki không nêu); phải đọc từng ca |
| `guard` và thư mục tách riêng không phải sandbox; Graphify thêm muộn | Kiểm nhật ký phiên; không tách được đóng góp của Graphify |
| B0: prompt viết sau khi đã thấy kết quả QC Kit; ràng buộc định dạng do QC Kit quy định; phiên chạy bị ngắt rồi nối lại | B0 có thể được lợi hoặc bị thiệt |
| **Rò thông tin ở B0:** phiên chạy được nối lại đã liệt kê file và thấy tên file trong thư mục chấm dở dang `scores/20261205-044326-2.8.0-1/` (tên chứa "2.8.0") | Theo nhật ký, phiên không mở file nào trong đó, mọi chuỗi "2.8.0" đến từ lần liệt kê này, không thấy đọc ra ngoài thư mục đo; bộ test đã đóng băng từ trước và không bị sửa |

## 12. Kết luận và hướng làm tiếp

Đề tài đã xây dựng một quy trình sinh test API và giao diện từ đặc tả, trong đó Claude viết test còn engine tính số theo luật cố định, với bản đóng băng làm mẫu số và quy tắc nguồn cho kỳ vọng. Quy trình đã đi trọn cho bốn hạng mục trên ba ứng dụng, nhưng các bước quyết định theo thiết kế của người phần lớn do Claude làm thay. Đây chưa phải bằng chứng về chất lượng test nói chung.

- **RQ1:** tỉ lệ chạy được trước sửa là 55/56 (PBI 001), 41/43 (PBI 002), 38/38 (PBI 004) và 61/64 (PBI 005).
- **RQ2:** ứng viên lỗi 0, 2, 0 và 0; lỗi được xác nhận 0, 1, 2 và 3 (Claude quyết), không lỗi nào do so phiên bản bắt được.
- **RQ3:** so với một phiên B0 trên PBI 001, không đo được lợi thế của QC Kit về RQ1, RQ2; không kết luận bên nào tốt hơn.
- **RQ4:** trên Vikunja, một vòng sửa mỗi PBI đưa tỉ lệ chạy được lên 56/56 và 43/43, giữ lại đủ, đổi thân 1 và 2 test; PBI 004 không cần vòng sửa; PBI 005 không có vòng sửa và vẫn còn 3 test không tính là chạy được.
- **RQ6:** bộ test QC Kit được kiểm đúng 38/40, kỳ vọng sai 0/38 trên mẫu quy tắc của bốn PBI (chỉ test chạy được: 37/40 và 0/37); riêng PBI 005 đọc chặt theo câu trích còn 6/10 và 3/9.

Hướng làm tiếp:

1. Cho người quyết lại nghi lỗi và chấm lại mẫu RQ6, thêm người chấm thứ hai, báo độ đồng thuận; chốt cách chấm bằng một pilot.
2. Chạy đủ thiết kế lặp (ít nhất 3 lần mỗi cấu hình mỗi PBI), rồi mới kiểm H1, H2; so phần API với Schemathesis (RQ5).
3. Kiểm schema phản hồi theo đặc tả; đóng các kẽ hở ở mục 5.12; cô lập phiên bằng sandbox.
4. Đo riêng đóng góp của wiki và đồ thị Graphify; chạy đối chứng không plugin trên Gitea và InvenTree, thêm ứng dụng ít phổ biến hơn, dùng lỗi cấy gắn với yêu cầu để biết lỗi nào bị bỏ sót; chụp trang ở trạng thái đã mở form và ô chọn để sinh được các ca giao diện còn thiếu.

## 13. Cách tái lập

Yêu cầu: Windows, Node 22 trở lên, Claude Code đã đăng nhập, Playwright và Chromium, lệnh `graphify`, file chạy Vikunja 2.7.0, 2.8.0 đặt tại `external/vikunja/<phiên bản>/` Gitea 1.27.0, 1.27.3 đặt tại `external/gitea/<phiên bản>/` (Gitea cần thêm Git), và InvenTree 1.7.0, 1.7.5 dựng tại `external/inventree/<phiên bản>/` theo các bước ghi trong `bench/inventree/phien-ban.txt` (cần `uv` với Python 3.12 và thư viện Pango từ MSYS2). Mã: nhánh `qc-kit-v1`, commit `c3b6c58` (commit cục bộ, chưa đẩy lên remote); engine trong thư mục đo được dựng từ `1ad8601`; câu thêm vào skill sinh test giữa chừng xem 9.1. Bộ test engine 128/128 là của bản ở `c3b6c58`. Commit chứa prompt B0, các phiếu chấm RQ6 và nghi lỗi PBI 002: `51d775c`. Commit chứa kết quả đo trên Gitea: `95cf205`; trên InvenTree: `f86e8a5`.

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

# ứng dụng thứ hai (Gitea): cùng quy trình, thư mục đo dựng bằng script riêng
node bench/gitea/make-workspace.mjs <thư-mục> --pbi 004
node plugin/engine/qc.mjs score --project <thư-mục> --pbi 004 --variant 1.27.3 \
  --variant-config <đường dẫn tuyệt đối tới bench/gitea/qc/qc.config.json> --repeat 3

# ứng dụng thứ ba (InvenTree)
node bench/inventree/make-workspace.mjs <thư-mục> --pbi 005
node plugin/engine/qc.mjs score --project <thư-mục> --pbi 005 --variant 1.7.5 \
  --variant-config <đường dẫn tuyệt đối tới bench/inventree/qc/qc.config.json> --repeat 3
```

Chạy lại sẽ không cho đúng cùng bộ test vì mô hình không xác định. Bộ test sinh ra (bản đóng băng và bản sau sửa) cùng kết quả chạy, chấm của engine nằm ở `bench/<ứng dụng>/ket-qua/`; nhật ký phiên và nhật ký ứng dụng chỉ nằm trên máy người thực hiện ở `E:\qc-ws`; phiếu chấm và bằng chứng nghi lỗi ở `docs/team/`.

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

Nguồn về đối tượng đo: kho mã và trang phát hành Vikunja, https://github.com/go-vikunja/vikunja ; tài liệu chính thức, https://vikunja.io/docs/ và https://vikunja.io/help/ ; trang tải và tài liệu Gitea, https://dl.gitea.com/gitea/ và https://docs.gitea.com/1.27/ ; kho mã và gói phát hành InvenTree, https://github.com/inventree/InvenTree ; tài liệu dòng 1.7, https://docs.inventree.org/en/1.7.x/ .

[ĐIỀN: xác nhận đã tự đọc bản gốc các bài được trích số liệu, và đã tự kiểm ngày phát hành, cỡ kho của Vikunja ở mục 8.1, trước khi nộp; bổ sung đủ danh sách tác giả nếu môn học yêu cầu]
