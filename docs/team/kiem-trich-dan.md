# Kiểm trích dẫn trong báo cáo và PRD

Ngày kiểm: 2026-12-05. Đối tượng: [bao-cao.md](../report/bao-cao.md) (bản sửa lúc 11:15; dẫn bằng câu văn) và các chỗ [rq-papers.md](rq-papers.md) đã chỉ ra trong [PRD.md](../PRD.md). Không sửa file nào ngoài file này.

## 0. Kết luận

- **Không thấy con số nào trích từ bài báo bị sai.** 82,8% và 33,8% khớp bản gốc; 138 đường dẫn, 204 thao tác, OpenAPI 3.1 khớp file đặc tả cục bộ.
- 13 khẳng định về nội dung bài ở mục 2 đều có cơ sở. Hai câu nên sửa cho chính xác (Qi, All Smoke), một câu nên thêm điều kiện (Konstantinou).
- Danh sách tham khảo: mã arXiv và URL của cả 10 mục mở được, đúng bài. **Tên bài [7] sai** (thêm tiền tố "TESSARA:"); **[10] thiếu tác giả và tên bài**; [1], [6], [9] viết tắt tên; [2], [3] thiếu nơi đăng có ghi trên trang arXiv.
- **Chưa kiểm:** ngày phát hành 2.7.0 và 2.8.0, cỡ kho 177 MB, mô tả Go, Vue, SQLite, một file chạy (không mở theo luật của việc này).
- PRD: 5 chỗ rq-papers nêu được xác nhận lại là sai hoặc gán quá; thêm 3 chỗ (tiêu chí A8 và hai chỗ về WFC/WFD).

## 1. Cách kiểm và mức đã đọc

Tải trang `arxiv.org/abs/<mã>` và `arxiv.org/html/<mã>`, đổi sang văn bản, đọc đoạn và tìm theo từ khóa. Không xem hình. Không mở trang nơi đăng hay kỷ yếu: "nhận đăng" dưới đây là theo ghi chú trên trang arXiv.

| Bài | Mức tôi đã đọc lần này |
|---|---|
| [8] All Smoke | **Toàn văn bản HTML** (không xem hình) |
| [1] Baltes | Một phần: tóm tắt; các câu ở §5.2, §5.5, §5.7 |
| [2] SATORI | Một phần: tóm tắt, cuối §II, §III-C, §IV-A1, đoạn kết quả và hạn chế liên quan |
| [3] Khan | Một phần: tóm tắt, §IV-C, §IV-D, Bảng I–III |
| [4] Qi | Một phần: tóm tắt, §1, một phần §2 và §3.2, §3.3, §4.2–4.3, §5.1, Bảng 4 |
| [5] Konstantinou | Một phần: v1 (tóm tắt, mở đầu, §V, §VI); v2 (tóm tắt, vài đoạn tìm theo từ khóa) |
| [6] WFC/WFD | Một phần: tóm tắt, thiết lập thí nghiệm §7.1.1, §8, §9, câu tìm theo từ khóa |
| [7] TESSARA | Một phần: tóm tắt, phần kiểm chứng ba mức, số đo ở §V, §V-D |
| [9] RESTestBench | Một phần: cuối §5, §6, §7, câu tìm theo từ khóa |
| [10] AutoRestTest | Chỉ tóm tắt và thông tin trang arXiv |

## 2. Khẳng định trong báo cáo

### 2.1 Mục "Công trình liên quan"

| # | Câu trong báo cáo (rút gọn) | Bài, URL | Kết quả | Bằng chứng nguyên văn và vị trí | Câu sửa đề xuất |
|---|---|---|---|---|---|
| 1 | "đã có nhiều công cụ, ví dụ AutoRestTest [10]" | [2411.07098](https://arxiv.org/abs/2411.07098) | Khớp (mức tóm tắt) | "integrates multi-agent reinforcement learning (MARL) with a semantic property dependency graph (SPDG) and Large Language Models (LLMs)"; "LLMs handle domain-specific value generation" (tóm tắt) | Không bắt buộc. Nếu muốn rõ: "AutoRestTest [10], trong đó mô hình ngôn ngữ lo sinh giá trị đầu vào" |
| 2 | "WFC/WFD [6] bàn cách so sánh công cụ kiểm thử REST" | [2509.01612](https://arxiv.org/abs/2509.01612) | Khớp | "We also discuss common pitfalls in tool comparisons, as well as providing guidelines" (tóm tắt) | Giữ |
| 3 | "và yêu cầu so trên test sinh ra" | như trên | Khớp | "It does not matter what a fuzzer can find during its fuzzing session, if then no generated test given to the engineers can reproduce it. As such, comparisons among tools must be carried out based on the generated tests." (§8, đoạn "Test Generation") | Giữ |
| 4 | "All Smoke [8] phân tích tĩnh các bản vá do agent tạo và thấy phần lớn có tín hiệu kiểm tra yếu hoặc không có" | [2606.18168](https://arxiv.org/abs/2606.18168) | Khớp, **thiếu chữ "file test"** | "86,156 test-file patches from 33,596 agent-authored PRs"; "80.2% of test patches contain weak or no explicit oracle signals" (tóm tắt, §III-A) | "All Smoke, No Alarm [8] phân tích tĩnh (khớp mẫu trên diff) 86.156 bản vá của file test trong pull request do agent viết và thấy 80,2% có tín hiệu kiểm tra yếu hoặc không có" |
| 5 | "(không chạy test, không xét kỳ vọng đúng sai)" | như trên | Khớp | "Our regex-based taxonomy classifies syntactic oracle signals in patch diffs, not complete source files"; "A patch classified as S1 confirms that an equality check exists, not that it checks the right property." (§V). Toàn văn không mô tả bước chạy test | Giữ |
| 6 | "TESSARA [7] đo tỉ lệ script chạy được và mức trạng thái đích khớp ý định (do mô hình phán)" | [2610.25601](https://arxiv.org/abs/2610.25601) | Khớp | "Oracle Satisfaction (OS): This is the percentage of tasks where the test script both executes successfully and satisfies its oracle — i.e., the landing state is judged consistent with the testing intent." (§V, số đo); "The LLM-based check is treated as an oracle." (phần kiểm chứng ba mức) | Giữ. Bài còn đo Prefix-match, Exact-match |
| 7 | "Qi và cộng sự [4] coi một test đủ về hành vi khi vừa thực hiện hành vi mà yêu cầu nêu, vừa kiểm đúng kết quả" | [2610.36584](https://arxiv.org/abs/2610.36584) | Khớp | "Definition 2 (Behavioral Adequacy). A test is behaviorally adequate for a requirement if it exercises the behavior prescribed by that requirement and correctly checks the expected outcomes in the project's context." (§1) | Giữ. Có thể thêm "trong bối cảnh dự án" |
| 8 | "cấu hình tốt nhất của họ pass 82,8% nhưng chỉ 33,8% bắt hết các lỗi cấy tương ứng" | như trên | Số khớp; **chữ "tốt nhất" dễ hiểu sai** | Tóm tắt: "The best-performing configuration, Codex with DeepSeek-V4.1-Flash, produces passing tests for 82.8% of instances, yet only 33.8% are behaviorally adequate." §5.1: "the best-passing configuration, Codex/DS, passes 82.8% of the target-hidden instances". Bảng 4: Claude Code + Sonnet 5.5 pass 80,9% nhưng KillComplete **35,9%**, cao hơn 33,8%. "a kill-complete test kills every mutant that the ground-truth test kills" (tóm tắt) | "trong cấu hình có tỉ lệ pass cao nhất của họ (Codex với DeepSeek-V4.1-Flash, chỉ ẩn mã của hành vi đích; trung bình 8 dự án), 82,8% số ca pass nhưng chỉ 33,8% số ca vừa pass vừa diệt hết các lỗi cấy mà test của lập trình viên diệt được" |
| 9 | "Konstantinou và cộng sự [5] (GPT-3.5, Java) thấy mô hình có xu hướng sinh kỳ vọng theo hành vi thực của mã hơn là hành vi mong đợi" | [2410.21136v1](https://arxiv.org/abs/2410.21136v1) | Khớp với v1 | "LLMs are more likely to generate test oracles that capture the actual program behaviour (what is actually implemented) rather than the expected one, i.e., the intended behaviour." (§I). "the LLM's accuracy to correctly classify a correct assertion as positive, drops when the given code is buggy" (§V-B). Chỉ dùng GPT 3.5 Turbo (§VI-A) | Nên thêm điều kiện, vì phiên của đề tài không có mã nguồn: "thấy khi được đưa mã nguồn, mô hình có xu hướng..." |
| 10 | "SATORI [2] đo độ chính xác của kỳ vọng sinh từ OpenAPI so với đáp án gán tay, ở mức trường phản hồi" | [2508.16318](https://arxiv.org/abs/2508.16318) | Khớp | "We manually created the ground truth of all the oracles supported by SATORI for all the response fields of these API operations" (§IV-A1); precision của SATORI 81,2% (đoạn kết quả và bảng so với AGORA+) | Giữ |
| 11 | "Khan và cộng sự [3] tách test fail do lỗi thật khỏi test fail do viết sai hoặc hiểu sai đặc tả" | [2605.28321](https://arxiv.org/abs/2605.28321) | Khớp | "False positives failing tests (FPFT) are failures caused by incorrect test construction or incorrect assumptions derived from the specification rather than by faults in the SUT; these are identified through manual inspection of execution traces and logs." (§IV-C) | Giữ. Có thể thêm "bằng soi tay" |
| 12 | "RESTestBench [9] nêu rằng không thể tự động phân biệt hai trường hợp này" | [2604.25862](https://arxiv.org/abs/2604.25862) | Khớp | "we cannot algorithmically determine whether a failing requirements-based test reflects an invalid test or a latent defect, due to the undecidability of non-trivial program properties" (§6, Construct Validity) | Giữ |
| 13 | "Baltes và cộng sự [1] hướng dẫn...: ghi phiên bản mô hình, lặp lại, có mốc so sánh, quy trình người gán nhãn" | [2508.15503](https://arxiv.org/abs/2508.15503) | Khớp | "Researchers must report the exact LLM model or tool version, configuration, and date of study execution" (§5.2); "experiments should be repeated; the result distribution should then be reported using descriptive statistics" (§5.5); "(5) use suitable baselines, benchmarks, and metrics ... (7) validate LLM outputs against human judgment" (tóm tắt); mục tiêu "Krippendorff's α>0.8" (§5.7.2) | Giữ |
| 14 | "Các số đo ở mục 5 là tự định nghĩa hoặc phỏng theo... Không bài nào đã kiểm đo đúng trường hợp của đề tài" | cả 10 | Không thấy phản chứng trong phần đã đọc | Gần nhất: TESSARA sinh Playwright nhưng từ ý định ngôn ngữ tự nhiên: "converts natural-language test intent into Playwright scripts" (tóm tắt) | Giữ, vì đã giới hạn ở "bài đã kiểm" |
| 15 | "không bài nào được đọc toàn văn; ... nhiều bài là bản thảo chưa kiểm được nơi đăng" | trang abs | Phần sau **nói được cụ thể hơn** | Trang arXiv ghi nơi nhận đăng cho [1], [2], [3], [8], [9], [10]; không ghi cho [4], [5], [6], [7] | "trang arXiv của [4]–[7] không ghi nơi đăng; nơi đăng của các bài còn lại chưa đối chiếu kỷ yếu". Lượt kiểm này đã đọc toàn văn bản HTML của [8]; nhóm tự quyết có ghi vào mức đọc không |

### 2.2 Mục "Đối tượng đo"

| Khẳng định | Kết quả | Bằng chứng |
|---|---|---|
| API v2, đặc tả OpenAPI 3.1 của bản 2.7.0, 138 đường dẫn, 204 thao tác | **Khớp** (file cục bộ) | `bench/vikunja/openapi.v2.json`: `openapi` = 3.1.0, `info.version` = v2.7.0, đếm được 138 path, 204 operation |
| Giấy phép AGPL-3.0 | Khớp một nguồn cục bộ | `bench/vikunja/wiki/raw/api-v1-docs.json.txt`: "AGPL-3.0-or-later" (bản tải đặc tả API v1). Có thể ghi "AGPL-3.0-or-later" |
| Backend Go, giao diện Vue, chạy một file trên Windows, SQLite | Không kiểm bản gốc | Không mở trang Vikunja. [research-benchmarks.md](research-benchmarks.md) ghi cùng nội dung |
| Kho mã khoảng 177 MB (GitHub, 2026-12-04) | Không kiểm bản gốc | Chỉ khớp ghi chép nội bộ: bảng "Sao / cỡ" của research-benchmarks ghi "6,3k / 177" |
| 2.7.0 phát hành 2026-10-02; 2.8.0 ngày 2026-11-05 | **Không kiểm** (cấm mở trang release) | Chỉ khớp research-benchmarks (nguồn ghi ở đó là trang Releases). Người nộp tự xác nhận |

## 3. Danh sách tham khảo

Tác giả đầu, thứ tự tác giả và mã arXiv đúng ở [1]–[9]. "Baltes và 21 tác giả" đúng (trang liệt kê 22 người).

| Mục | Kết quả | Sửa đề xuất |
|---|---|---|
| [1] | Tên viết tắt; "nhận đăng Empirical Software Engineering" khớp ("accepted in Empirical Software Engineering"); thiếu năm | *Guidelines for Empirical Studies in Software Engineering involving Large Language Models.* 2025 (bản v8, 2026) |
| [2] | Tên đúng; **thiếu nơi đăng, năm**: "Accepted for publication at 40th IEEE/ACM International Conference on Automated Software Engineering, ASE 2025" | Thêm "ghi nhận đăng ASE 2025" |
| [3] | Đúng; **thiếu nơi đăng**: "Author submitted version accepted for publication the IEEE Conference on Computers, Software, and Applications (COMPSAC2026)" | Thêm "ghi nhận đăng COMPSAC 2026" |
| [4] | Đúng | Giữ |
| [5] | Đúng với v1. Bản v2 (2026-10-05) đổi tên thành *Can we find bugs using LLM-generated oracles?*, thêm GPT-4o-mini, DeepSeek V3, Codestral (và lặp lại một phần với GPT-5-mini), kết luận cùng hướng | Thay ngoặc bằng "(bản v2, 2026, đổi tên thành *Can we find bugs using LLM-generated oracles?*; số mô hình trích ở đây theo v1)" |
| [6] | Tác giả đúng; chỉ ghi tên gọi tắt | *Web Fuzzing Commons, Dataset, Guidelines and Evaluations to Support Experimentation in REST API Fuzzing.* 2025 (v2, 2026) |
| [7] | **Sai tên:** tiêu đề trên trang abs và bản HTML không có "TESSARA:" (TESSARA là tên framework) | *Step-Aligned Script Generation with Verification and Recovery for Web Automation Testing* (framework TESSARA) |
| [8] | Đúng ("Accepted at the 8th IEEE International Conference on Artificial Intelligence Testing, 2026") | Thêm năm 2026 nếu cần đồng nhất |
| [9] | Tên viết tắt; "Accepted for EASE 2026" khớp | *RESTestBench: A Benchmark for Evaluating the Effectiveness of LLM-Generated REST API Test Cases from NL Requirements* |
| [10] | **Thiếu tác giả, tên bài.** "To be published in ... ICSE 2025" khớp | Kim, Stennett, Sinha, Orso. *A Multi-Agent Approach for REST API Testing with Semantic Graphs and LLM-Driven Inputs* (AutoRestTest). arXiv:2411.07098, 2024; ghi nhận đăng ICSE 2025 |

Ghi mức đọc: [10] "T" vẫn đúng. Báo cáo nêu cỡ hiệu ứng Vargha–Delaney Â12 mà không có mục tham khảo; thêm hay không tùy yêu cầu môn học (tôi chưa mở bản gốc nên không đề xuất dòng trích).

## 4. PRD.md: đề xuất sửa (chỉ đề xuất)

PRD đã ghi đầu file là được thay bằng SPEC; [SPEC.md](../SPEC.md) phụ lục C đã đính chính một phần.

| Chỗ trong PRD | Kết quả kiểm bản gốc | Câu sửa đề xuất |
|---|---|---|
| "Open Problems in Fuzzing RESTful APIs: 10 công cụ, 20 dịch vụ thật" | **Sai.** [2205.05325](https://arxiv.org/abs/2205.05325): "we compare seven state-of-the-art fuzzers on 18 open-source and one industrial RESTful APIs" (tóm tắt). Số 10 và 20 là của [2204.08348](https://arxiv.org/abs/2204.08348) (Kim, Xin, Sinha, Orso, ISSTA 2022): "a set of 10 state-of-the-art REST API testing tools", "a benchmark of 20 real-world open-source RESTful services" (tóm tắt) | "Open Problems...: so 7 fuzzer trên 19 API (18 mã nguồn mở, 1 công nghiệp)" |
| "LogiAgent (lỗi logic, 234 lỗi logic và 49 crash)" | **Sai một phần.** [2503.15079](https://arxiv.org/abs/2503.15079) §1: "identifying 234 issues (139 bugs and 95 enhancements)"; "(49 errors identified in total)" cho lỗi 500. §4.2.2: 234 trên 349 báo cáo được xác nhận tay. Con số 49 nay đã đối chiếu (rq-papers mới ở mức C) | "234 vấn đề logic được xác nhận (139 lỗi, 95 đề xuất cải tiến) trên 349 báo cáo; 49 lỗi máy chủ (500)" |
| "WebTestPilot, GenIA-E2ETest: ... nhắc rằng oracle là điểm yếu" | **Không có cơ sở cho GenIA.** [2510.01024](https://arxiv.org/abs/2510.01024) không có chữ "oracle" trong bản HTML; khó khăn nêu: "context-dependent navigation, dynamic element injection, semantic ambiguities, external content interference, and fragile locators" (§4.2.4). WebTestPilot có nói về oracle: "Existing LLM-based approaches fail to capture such implicit oracles" (tóm tắt, [2602.11724](https://arxiv.org/abs/2602.11724)) | "WebTestPilot nêu suy ra oracle ngầm là thách thức; GenIA-E2ETest sinh script Robot Framework từ mô tả tự nhiên, khó khăn chính ở điều hướng phụ thuộc ngữ cảnh, phần tử động và locator dễ vỡ" |
| "TESSARA: ... đo chạy được và ổn định"; "Gần nhất với qc-run và chỉ số executable/stable" | **Gán quá.** Tóm tắt có "replay stability", nhưng tìm "stabil", "replay" trong bản HTML không thấy định nghĩa số đo hay bảng kết quả cho nó; số đo định nghĩa ở §V là Script Executability, Oracle Satisfaction, Prefix-match, Exact-match | "TESSARA: ...; đo tỉ lệ script chạy được và trạng thái đích khớp ý định (mô hình phán)"; bỏ "stable" |
| "SWE-Bench Illusion (giảm còn 53% trên repo chưa thấy)" | **Diễn đạt sai đối tượng đo.** [2506.12286](https://arxiv.org/abs/2506.12286): "up to 76% accuracy in identifying buggy file paths using only issue descriptions... merely up to 53% on tasks from repositories not included in SWE-Bench" (tóm tắt) | "đoán đường dẫn file lỗi chỉ từ mô tả issue: tối đa 76% trên SWE-Bench-Verified, tối đa 53% trên repo ngoài SWE-Bench" |
| A8 "chạy được nhưng không bắt được gì (xem All Smoke)" | **Gán quá nhẹ.** All Smoke không chạy test (dòng 5 mục 2.1) | "Tránh test có assertion yếu hoặc không có (All Smoke phân tích tĩnh)". Dòng bảng 7.2 về All Smoke khớp |
| WFC/WFD: "so sánh EvoMaster, ARAT-RL, LlamaRestTest, RESTler, Schemathesis" | Thiếu một công cụ. [2509.01612](https://arxiv.org/abs/2509.01612) §7.1: "six representatives..., namely ARAT-RL, EmRest, EvoMaster, LLamaRestTest, RESTler and Schemathesis" | Thêm EmRest; ghi bản v2 còn thí nghiệm thứ hai: "CATS, EvoMaster, Schemathesis, and WuppieFuzz on the latest version of WFD containing 56 APIs" |
| WFC/WFD 7.1: "Thí nghiệm đầu: ... 4 GB RAM + 2 CPU mỗi công cụ" | **Sai** (SPEC phụ lục C đã nêu, nay đối chiếu). §7.1.1: "support for running the fuzzers in Docker was not ready yet. Each fuzzer was manually installed on that Windows machine". Giới hạn "4GB of RAM, and up to 2 CPUs per fuzzer" là của bộ chạy hiện tại (§6) | Bỏ "4 GB RAM + 2 CPU" khỏi thí nghiệm đầu; ghi thêm thí nghiệm này không dùng xác thực |

Đã đối chiếu thêm và **khớp**: LessLeak-Bench (83 benchmark, trung bình thấp, QuixBugs 100%; tóm tắt); WebTestBench (100 web app tổng hợp, Claude Code v2.1.25 và Agent SDK); WebTestPilot dùng lỗi chèn; RESTestBench 228 mutation thiết kế tay.

**Không kiểm trong lượt này:** BugsJS, BEWT, tập SQJ 2021, các trang plugin ở 7.4, tài liệu plugin Claude Code, các bài PRD chỉ nêu tên (LlamaRestTest, RestTSLLM, MASTEST, Testing with AI Agents, Are Autonomous Web Agents Good Testers, hai bài mutation).

Ghi thêm cho rq-papers: dòng SATORI ghi "trang đọc được không nêu nơi đăng"; trang abs có ghi ASE 2025.
