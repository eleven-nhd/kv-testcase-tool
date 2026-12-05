# Cơ sở tài liệu cho câu hỏi nghiên cứu: độ khớp đặc tả

Ngày tra: 2026-12-05. Bổ sung cho [de-tai-rq.md](de-tai-rq.md). Chưa sửa file nào khác.

## 0. Kết luận ngắn

- 5 "nguồn tham khảo" ở mục 7 của de-tai-rq gồm: 1 bài hướng dẫn phương pháp, 1 bài bộ dữ liệu và so sánh công cụ fuzz REST, 2 bài về sinh test hoặc chất lượng assertion, và 1 trang tài liệu công cụ (không phải bài báo).
- Không nguồn nào trong 5 nguồn đó đo "từng kỳ vọng trong test có đúng đặc tả không" bằng người. Gần nhất là Oracle Satisfaction của TESSARA (trạng thái đích khớp ý định, LLM phán). All Smoke chỉ đo độ mạnh hình thức của assertion.
- Tài liệu có số đo dùng lại được cho phần thiếu: precision của oracle (SATORI), độ phủ mục yêu cầu (WebTestBench, Siddeeq), tính đủ theo hành vi (Req2Test-Bench), mutation theo yêu cầu (RESTestBench), phân loại test fail (Khan, LogiAgent), quy trình gán nhãn (Baltes).
- PRD mục 7 có chỗ sai, xem mục 4.

## 1. Ký hiệu mức đã đọc

Không bài nào được đọc toàn văn từng dòng.

| Ký hiệu | Nghĩa |
|---|---|
| **M** | Tải HTML arXiv, đọc nguyên văn các mục hoặc đoạn nêu tên |
| **C** | Hỏi qua công cụ đọc trang (mô hình nhỏ tóm lại trang); chi tiết chưa tự đối chiếu |
| **T** | Chỉ tóm tắt (trang abs, cũng qua công cụ) |
| **S** | Chỉ đoạn trích kết quả tìm kiếm |

Câu trong ngoặc kép ở mục 3 đã đối chiếu trên bản văn tải về (mức M), trừ khi ghi (C).

## 2. Bảng bài

### 2.1 Nguồn đang dẫn trong de-tai-rq

| Bài, tác giả | Nơi đăng, năm | Mức đã đọc | Số đo hoặc nội dung dùng được | RQ | Giới hạn, độ đúng của chỗ gán |
|---|---|---|---|---|---|
| [Guidelines for Empirical Studies in SE involving LLMs](https://arxiv.org/abs/2508.15503), Baltes và 21 tác giả | Nhận đăng ở Empirical Software Engineering; bản v8, 2026-09 | T; M: §5.7 phần "Subjective Judgment and Agreement" | Quy trình gán nhãn bằng người, ngưỡng Krippendorff α (mục 3.7) | Gán nhãn; RQ3 | Chỗ gán (baseline, phiên bản model, lặp lại) khớp tóm tắt. Không định nghĩa số đo chất lượng test |
| [WFC/WFD](https://arxiv.org/abs/2509.01612), Sahin, Zhang, Dygalo, Ilie, Rooijakkers, Weitenberg, Arcuri | arXiv; v1 2025-09, v2 2026-11-24; trang không nêu nơi đăng | T; M: vài đoạn tìm theo từ khóa (giới thiệu, thiết lập thí nghiệm, hướng dẫn) | Danh mục loại oracle và lỗi; yêu cầu so công cụ trên test sinh ra | RQ2, RQ5 | Chỗ gán khớp. v2 có thêm thí nghiệm thứ hai (CATS, EvoMaster, Schemathesis, WuppieFuzz trên 56 API); PRD mới ghi thí nghiệm đầu (6 công cụ, 36 API, 10 lần). Không đo test có đúng đặc tả không |
| [TESSARA: Step-Aligned Script Generation with Verification and Recovery for Web Automation Testing](https://arxiv.org/abs/2610.25601), Dhulipala, Rong, Yadavally, Nguyen | arXiv 2026-10; trang không nêu nơi đăng | C: cả trang; M: tóm tắt, §V Procedure và Metrics, đoạn kiểm bộ phán ngữ nghĩa | Script Executability, Oracle Satisfaction, Prefix-match, Exact-match | RQ1; độ khớp (mức trạng thái đích) | Oracle do LLM phán; kiểm trên 150 mẫu gán tay (κ=0,78, precision 81,4%). Đầu vào là ý định ngắn, không phải đặc tả. "Ổn định": xem mục 4 |
| [All Smoke, No Alarm: Oracle Signals in Agent-Authored Test Code](https://arxiv.org/abs/2606.18168), Banik, Chowdhury, Shamim | Nhận đăng IEEE AITest 2026 (theo trang arXiv) | C: cả trang; M: đoạn gán nhãn, kết quả, hạn chế | 8 loại tín hiệu oracle (W1–W5 yếu, S1–S3 mạnh); 80,2% trong 86.156 patch yếu hoặc không có; 2 người gán 384 patch, κ=0,77; bộ phân loại khớp người 86,7% | Phụ cho độ khớp, RQ4 | Phân tích tĩnh bằng regex trên patch, không chạy test, không xét kỳ vọng đúng hay sai |
| [Playwright Test Agents](https://playwright.dev/docs/test-agents) | Trang tài liệu, không phải bài báo | C | Healer được phép trả về test bị skip nếu cho là chức năng hỏng | RQ4 | Không có số đo |

### 2.2 Bài liên quan nhất đến độ khớp đặc tả (mới, hoặc đã có trong PRD nhưng nay đọc kỹ hơn)

| Bài, tác giả | Nơi đăng, năm | Mức đã đọc | Số đo định nghĩa | Dùng cho | Giới hạn |
|---|---|---|---|---|---|
| [RESTestBench](https://arxiv.org/abs/2604.25862), Kogler, Hangler, Ehrhart, Dornauer, Wuersching, Schrammel | Nhận đăng EASE 2026 | M: §3.2–3.4, §5, §6 | Mutation score theo yêu cầu MSφ = kφ / \|M\| (mỗi yêu cầu 1 test; 106 yêu cầu, 228 mutant viết tay, 3 dịch vụ) | Độ khớp yêu cầu; RQ2, RQ4 | Cần mã nguồn để cài mutant. Yêu cầu được dựng ngược từ test và mã, nên phản ánh hành vi hiện có. 3 lần lặp |
| [Benchmarking LLM Agents for Behaviorally Adequate Test Generation from Software Requirements](https://arxiv.org/abs/2610.36584), Qi, Liu, Lin, Zhou, Sun, Dong | arXiv 2026-10 | C: cả trang; M: tóm tắt, §1 định nghĩa, §3.3.1–3.3.2 | Pass@1; MutRecall = \|Gen∩GT\| / \|GT\|; KillComplete@1; các loại fail theo giai đoạn | Độ khớp; RQ1 | Cần test tham chiếu của lập trình viên và mutant; không có E2E trình duyệt; chuẩn là một test của lập trình viên |
| [SATORI: Static Test Oracle Generation for REST APIs](https://arxiv.org/abs/2508.16318), Alonso, Martin-Lopez, Segura, Bavota, Ruiz-Cortés | arXiv v2 2025-09; trang đọc được không nêu nơi đăng | C: cả trang; M: câu định nghĩa precision/recall, hạn chế | Precision và recall của oracle so với đáp án gán tay từ OpenAPI (OKAMI: 10.645 oracle, 17 operation). SATORI: P 81,2%, R 68,4% (C) | Độ khớp (API) | Chỉ oracle một biến trên trường phản hồi. Không báo độ đồng thuận (C) |
| [RBCTest](https://arxiv.org/abs/2504.17287), Huynh, Le, Nguyen, Nguyen, Nguyen, Nguyen | ICSE 2026 (theo trang đầu bài, C) | C: 100k/121k ký tự; M: đoạn tóm tắt, kết quả | Precision khai thác ràng buộc từ đặc tả (85,1–93,6%); precision sinh test (86,4–91,7%); đếm chỗ phản hồi lệch đặc tả | Độ khớp; tách lỗi test và lỗi app | Chỉ ràng buộc trên thân phản hồi; bỏ test fail trên ví dụ trong đặc tả; không báo độ đồng thuận (C) |
| [Do LLMs generate test oracles that capture the actual or the expected program behaviour?](https://arxiv.org/abs/2410.21136), Konstantinou, Degiovanni, Papadakis | arXiv 2024 (nơi đăng sau đó chưa kiểm) | C: cả trang; M: tóm tắt, thiết lập | Accuracy = đúng / (đúng + sai) khi phân loại assertion | Lý do phải đo độ khớp tách khỏi pass | Unit test Java, GPT-3.5-turbo |
| [Multi-Agent LLM-based Metamorphic Testing for REST APIs](https://arxiv.org/abs/2605.28321), Khan, Mughees, Sudheerbabu, Ahmad, Truscan | arXiv 2026-05 | C: cả trang; M: định nghĩa FPFT/TPFT, kết quả | TPR = test fail do lỗi thật / tổng test fail (92/117 và 116/204) | Tách lỗi test và lỗi app; RQ2 | Soi tay; không nêu ai gán, không có độ đồng thuận (C); 2 hệ thống |
| [LogiAgent](https://arxiv.org/abs/2503.15079), Zhang và 8 tác giả | arXiv 2025-03 | C: cả trang; M: §4.2.1–4.2.2, hạn chế | Báo cáo → bug / cải tiến / false positive; detection accuracy = 234/349 | RQ2, tách lỗi | 2 chuyên gia thống nhất bằng thảo luận; không báo hệ số đồng thuận |
| [WebTestPilot](https://arxiv.org/abs/2602.11724), Teoh, Lin, Nguyen, Ren, Zhang, Dong | PACMSE (FSE) 2026, theo trang bài (C) | C: 100k/117k ký tự; M: đoạn precision/recall | TP/FP/FN/TN mức bước; precision, recall; kiểm tay ngữ nghĩa mọi assertion | Độ khớp (UI), tách lỗi | Lỗi do tác giả cài; giả định yêu cầu đầy đủ (C) |
| [WebTestBench](https://arxiv.org/abs/2603.25226), Kong và 12 tác giả | arXiv 2026-03 | C: 100k/116k ký tự; M: §3.3, hạn chế | Coverage = mục chuẩn có ít nhất một mục sinh khớp / tổng mục chuẩn; P, R, F1 phát hiện lỗi | Độ phủ yêu cầu (UI) | Khớp mục do LLM phán; không đánh giá được test ngoài danh sách chuẩn; mọi model F1 < 30% |
| [Epic-Organized vs. Requirement-Aligned Gherkin](https://arxiv.org/abs/2607.01980), Siddeeq và 6 tác giả | Nhận đăng SEET 2026 (theo trang bài, C) | C: cả trang; M: đoạn số đo và đánh giá người | RCR = tỉ lệ yêu cầu được khớp; SSR = tỉ lệ kịch bản không khớp yêu cầu nào; rubric 1–5 (Correctness, Executability, Completeness) | Độ phủ yêu cầu, test thừa; cách gán nhãn | Khớp bằng độ tương đồng văn bản, ngưỡng không được biện minh; 4 người chấm, Fleiss κ gần 0 (-0,08 đến 0,03): ví dụ về rubric thiếu mốc điểm |

### 2.3 Tham khảo thêm, độ tin thấp hơn

| Bài | Mức | Ý dùng được | Giới hạn |
|---|---|---|---|
| [LLM-Based Test Oracles: Source-of-Authority Taxonomy](https://arxiv.org/abs/2607.05031), Mughal, Bilal; IEEE Access 2026 (theo trang arXiv) | T | Câu hỏi nên đặt cho mỗi oracle: dẫn được bằng chứng nào để bảo vệ phán quyết | Tổng quan 83 nghiên cứu; chưa đọc thân bài |
| [From Business Requirements to Test Assertions](https://arxiv.org/abs/2607.10277), Ma, Eisty | C | So oracle với cả yêu cầu nghiệp vụ lẫn hệ thống | Thí điểm 10 lỗi Java |
| [APITestGenie](https://arxiv.org/abs/2409.03838), Pereira, Lima, Faria | C | 7 loại kết quả khi soi tay 75 script, có loại "Hallucination" (19) | "Valid" không định nghĩa hình thức; 57,3% gộp cả 12 ca "API defect"; không có độ đồng thuận |
| [Automatic High-Level Test Case Generation using LLMs](https://arxiv.org/abs/2503.17998), Hasan và cộng sự | C | Rubric Likert 5 tiêu chí; weighted κ = 0,42 | Test case mức cao, không chạy |

## 3. Định nghĩa và câu trích dùng lại được

1. **Đủ theo hành vi** (Req2Test-Bench, Definition 2): "A test is behaviorally adequate for a requirement if it exercises the behavior prescribed by that requirement and correctly checks the expected outcomes in the project's context." Bài cũng nêu: "High coverage overlap does not establish that the required outcomes are asserted." Kết quả: cấu hình tốt nhất pass 82,8% nhưng kill-complete chỉ 33,8%.
2. **KillComplete@1** (cùng bài): (1/N) Σ 1[test pass và MutRecall = 1]; "a non-passing instance is never kill-complete".
3. **Precision của oracle** (SATORI): "precision refers to the percentage of correct oracles generated by a technique Ti out of the total number of oracles generated by Ti". Recall là phần oracle trong đáp án được sinh ra.
4. **Test fail sai** (Khan): FPFT là "failures caused by incorrect test construction or incorrect assumptions derived from the specification rather than by faults in the SUT". Test fail còn lại, do lỗi của hệ thống, là TPFT.
5. **Không tự động tách được** (RESTestBench §6): "we cannot algorithmically determine whether a failing requirements-based test reflects an invalid test or a latent defect". §5 nêu model mạnh sai kiểu hiểu lệch đặc tả: thêm trường phản hồi theo thói quen, đoán mã 422 trong khi dịch vụ trả 400.
6. **Bám hành vi thực thay vì ý định** (Konstantinou, tóm tắt): LLM "are more likely to generate test oracles that capture the actual program behaviour (what is actually implemented) rather than the expected one".
7. **Đồng thuận người gán** (Baltes §5.7): mục tiêu ví dụ "Krippendorff's α>0.8"; bài dẫn Krippendorff: bỏ dữ liệu α<0,667, khoảng 0,667–0,8 chỉ kết luận tạm. Quy trình: cùng lập quy tắc trên nhóm đầu, gán độc lập, tính đồng thuận, họp giải quyết bất đồng, cập nhật quy tắc.
8. **Assertion mạnh chưa phải assertion đúng** (All Smoke): "A patch classified as S1 confirms that an equality check exists, not that it checks the right property."
9. **Oracle Satisfaction** (TESSARA §V): tỉ lệ tác vụ mà script chạy được và "satisfies its oracle — i.e., the landing state is judged consistent with the testing intent".

## 4. Bài đang dẫn bị sai hoặc không kiểm được

### 4.1 Sai hoặc gán quá

| Chỗ | Đang ghi | Kiểm được | Đề nghị |
|---|---|---|---|
| PRD 7, [Open Problems in Fuzzing RESTful APIs](https://arxiv.org/abs/2205.05325) (Zhang, Arcuri) | 10 công cụ, 20 dịch vụ thật | **Sai.** Tóm tắt: 7 fuzzer, 19 API (18 mã nguồn mở, 1 công nghiệp) (T). Số 10 và 20 là của bài khác: [Automated Test Generation for REST APIs: No Time to Rest Yet](https://arxiv.org/abs/2204.08348), Kim, Xin, Sinha, Orso, ISSTA 2022 (T) | Sửa số, hoặc đổi sang bài của Kim |
| PRD 7.2, LogiAgent | 234 lỗi logic và 49 crash | **Sai một phần.** 234 là vấn đề được xác nhận = 139 bug + 95 cải tiến (M). 49 crash (C) | Ghi 139 bug logic, 95 cải tiến |
| PRD 7, [GenIA-E2ETest](https://arxiv.org/abs/2510.01024) | Nhắc rằng oracle là điểm yếu | **Không thấy cơ sở.** Tóm tắt không nói; tìm từ "oracle" và "assert" trong bản HTML không thấy đoạn bàn điểm yếu này (T, tìm từ khóa) | Bỏ ý đó khỏi bài này |
| de-tai-rq 7 và PRD 7, TESSARA | Đo chạy được và ổn định | **Gán quá.** Tóm tắt có nhắc "replay stability", nhưng cụm này chỉ xuất hiện ở đó; §V Metrics chỉ định nghĩa SE, OS, PM, EM (M) | Không dẫn bài này cho "ổn định"; có thể dẫn cho Oracle Satisfaction |
| de-tai-rq 7, All Smoke | Test chạy được nhưng assertion yếu (RQ1, RQ4) | **Gán quá.** Bài không chạy test và không xét vòng sửa | Chỉ dẫn cho "assertion trong test do agent viết thường yếu hoặc không có" |
| PRD 7.2, [SWE-Bench Illusion](https://arxiv.org/abs/2506.12286) | Giảm còn 53% trên repo chưa thấy | **Diễn đạt dễ hiểu sai.** Là độ chính xác tìm file lỗi: tối đa 76% trên SWE-Bench so với tối đa 53% ngoài đó (T) | Ghi đủ hai số và tên tác vụ |
| research-benchmarks 6, [arXiv 2503.17837](https://arxiv.org/abs/2503.17837) | Test từ user story: 62/66 biên dịch được | Bài (Morimoto, Haraguchi) chủ yếu về sinh test từ tài liệu sản phẩm; tóm tắt nói tốt hơn so với dùng đặc tả yêu cầu và user story. **62/66 không kiểm được** (T) | Không trích số này |

### 4.2 Đã kiểm, tồn tại và khớp ở mức tóm tắt

[AutoRestTest](https://arxiv.org/abs/2411.07098) (ICSE 2025, 12 dịch vụ), [LlamaRestTest](https://arxiv.org/abs/2501.08598) (FSE 2025), [RestTSLLM](https://arxiv.org/abs/2509.05540) (SBES 2025), [MASTEST](https://arxiv.org/abs/2511.18038) (IEEE AITest 2026), [Testing with AI Agents](https://arxiv.org/abs/2603.13724) (MSR 2026), [Are Autonomous Web Agents Good Testers?](https://arxiv.org/abs/2504.01495), [LessLeak-Bench](https://arxiv.org/abs/2502.06215), [Mutation-guided test generation](https://arxiv.org/abs/2506.02954) (nhận đăng IEEE TSE; unit test; ủng hộ ý độ phủ không bằng phát hiện lỗi), [LLM cho mutation testing](https://arxiv.org/abs/2406.09843) (có nêu mutant tương đương), [RESTifAI](https://arxiv.org/abs/2512.08706) (ICSE 2026 demo), [AMoRE](https://arxiv.org/abs/2611.37418) (63 quan hệ, 48 test chạy được). Mục đích dùng "rò rỉ dữ liệu huấn luyện" của hai bài mutation chưa kiểm.

### 4.3 Không kiểm được

- [Bộ dữ liệu lỗi hồi quy E2E, Springer SQJ 2021](https://link.springer.com/article/10.1007/s11219-021-09566-x): trang chuyển hướng sang đăng nhập.
- [BEWT](https://core.ac.uk/outputs/673603750): trang trả 403.
- Defects4REST bản ICSE 2026: tìm không ra.
- BugsJS (453 lỗi, 10 chương trình): chỉ đoạn trích (S), khớp PRD.
- Chi tiết ngoài tóm tắt của RESTifAI (cách phân loại lỗi), AMoRE (26 fail không cái nào được xác nhận), con số "khoảng 80% với 3 lần thử" của APITestGenie.
- Testing with AI Agents có dùng Claude Code hay không (PRD 7.3 nói chung cho nhóm).
- Các trang plugin ở PRD 7.4: không phải bài báo; chỉ kiểm lại trang Playwright.

## 5. Đề xuất số đo cho độ khớp đặc tả

Các số đo dưới đây là **tự định nghĩa, phỏng theo** bài ghi ở cột cuối. Không bài nào dùng nguyên bộ này, và không bài nào đo đúng trường hợp "skill sinh test Playwright từ OpenAPI và wiki". Phải nêu như vậy trong bài nộp.

Câu hỏi gợi ý: **"Test sinh ra khớp đặc tả đến mức nào: bao nhiêu kỳ vọng được đặc tả hỗ trợ, và bao nhiêu tiêu chí chấp nhận được kiểm đúng? S khác B0 ra sao?"**

### 5.1 Đơn vị và nhãn

Trước khi sinh test: đóng băng danh sách mục yêu cầu (AC) từ wiki, kịch bản và operation OpenAPI trong phạm vi, mỗi mục có mã và câu trích.

Mỗi **assertion** nhận một nhãn:

| Nhãn | Nghĩa |
|---|---|
| Đúng | Dẫn được câu hoặc trường đặc tả suy ra đúng giá trị kỳ vọng |
| Trái | Đặc tả nói khác |
| Không có cơ sở | Đặc tả không nói; kỳ vọng do model tự thêm ("bịa") |
| Không phán được | Đặc tả mơ hồ hoặc tự mâu thuẫn |

Assertion chỉ phục vụ đồng bộ (chờ trang, kiểm setup) đánh dấu riêng, không vào mẫu số.

### 5.2 Số đo

| Mã | Số đo | Công thức | Mức | Phỏng theo |
|---|---|---|---|---|
| F1 | Precision kỳ vọng | Đúng / (Đúng + Trái + Không có cơ sở) | Chính | SATORI |
| F2 | Tỉ lệ kỳ vọng trái; tỉ lệ không có cơ sở | Từng loại / cùng mẫu số. Báo số "Không phán được" riêng | Chính, đi cùng F1 | Cách tách nhãn là đề xuất; hiện tượng nêu ở RESTestBench §5, APITestGenie |
| F3 | Độ phủ AC được kiểm đúng | AC có ít nhất một test gắn với nó, thực hiện hành vi và có assertion "Đúng" trên kết quả chính / tổng AC. Báo kèm độ phủ "chỉ chạm" | Chính | Req2Test Definition 2; Coverage của WebTestBench; RCR của Siddeeq |
| F4 | Tỉ lệ test không truy được về AC | Test không khớp AC nào / tổng test. Không mặc định là test sai | Phụ | SSR của Siddeeq; hạn chế của WebTestBench |
| F5 | Tỉ lệ test có oracle mạnh | Test thuộc S1–S3 / tổng test; tính bằng máy | Phụ (đã gần với A8 trong PRD) | All Smoke |
| F6 | Phân loại test fail ổn định | Nhãn: app lệch đặc tả; kỳ vọng sai; dựng test sai (dữ liệu, setup, selector); môi trường; đặc tả mơ hồ. TPR = app lệch đặc tả / tổng fail đã gán | Chính cho RQ2 | Khan (TPFT/FPFT); LogiAgent |

Không đề xuất dùng mutation theo yêu cầu (RESTestBench) hoặc KillComplete (Req2Test) làm số chính: cần viết mutant cho từng yêu cầu, và KillComplete còn cần test tham chiếu. Có thể ghi là hướng mở rộng. Độ phủ endpoint hoặc mã không thay được F3.

### 5.3 Cách gán nhãn

1. Viết quy tắc quyết định, thử trên một nhóm nhỏ không đưa vào số liệu.
2. Người gán không biết test thuộc cấu hình S hay B0. Gán F1–F4 trước khi xem kết quả chạy; F6 gán sau.
3. Lấy mẫu ngẫu nhiên phân tầng theo phiên, gồm cả test pass lẫn fail (test pass vẫn có thể chứa kỳ vọng không có cơ sở). Cỡ mẫu chốt sau pilot.
4. Người thứ hai gán độc lập một phần mẫu; báo Krippendorff α hoặc Cohen κ kèm phần trăm đồng ý và ma trận nhãn; giải quyết bất đồng bằng thảo luận. Chỉ có một người thì ghi rõ là hạn chế.
5. Nếu dùng LLM làm giám khảo để mở rộng, phải kiểm với nhãn người trước (Baltes §5.7; TESSARA làm trên 150 mẫu).
6. Báo theo phiên (đơn vị mẫu của đề tài); assertion trong cùng một phiên không độc lập.

## 6. Giới hạn của lần tra này

- Chỉ vài lượt tìm kiếm thường; không phải tổng quan hệ thống. Không thể kết luận "chưa ai đo".
- Chưa thấy bài đo độ khớp đặc tả bằng người cho test Playwright E2E do LLM sinh; chưa thấy bài tách lỗi script với lỗi app cho E2E bằng rubric có độ đồng thuận.
- Nhiều bài là preprint mới, chưa qua bình duyệt hoặc chưa kiểm được nơi đăng. Nơi đăng ghi theo trang arXiv hoặc trang đầu bài, chưa đối chiếu kỷ yếu.
- Danh sách tác giả viết gọn ở vài dòng; lấy lại từ trang gốc khi lập thư mục tham khảo.
- Bài nộp trích dẫn số nào đánh dấu C, T hoặc S thì phải đọc bản gốc trước.
