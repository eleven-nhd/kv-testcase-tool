# PRD: QC Kit, bộ plugin Claude Code sinh và chạy test từ đặc tả

> **Đã được thay thế bởi [SPEC.md](SPEC.md).** Một số trích dẫn tài liệu ở mục 7 bên dưới sai; xem phụ lục C của spec.

Trạng thái: bản nháp v2, 2026-11-26. Yêu cầu gốc **C2**: "Sinh test từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright); đo tỉ lệ chạy được và số lỗi phát hiện".

Thay đổi so với v1: sản phẩm là **plugin gồm các skill cho Claude Code**, chạy trên máy cá nhân bằng đăng nhập Claude Code sẵn có. **Không có API key, không có provider LLM trong mã.** Claude (đang chạy trong phiên) đóng vai LLM; mã TypeScript của repo trở thành bộ máy xác định (đọc đặc tả, chạy test, chấm điểm).

## 1. Mục tiêu sản phẩm

Người dùng (QC/dev) mở Claude Code trong repo của mình và dùng các skill để:

1. **Phân tích** đặc tả (OpenAPI, kịch bản, giao diện đang chạy) thành kế hoạch test.
2. **Sinh** test Playwright (API và UI).
3. **Chạy** test trên app sạch, tự sửa test lỗi.
4. **Cập nhật kết quả**: số liệu chạy được và lỗi phát hiện, ghi ra báo cáo.

Mục tiêu đánh giá: chứng minh bộ kit này **dùng được trên repo thật** và đạt ngưỡng chấp nhận trên benchmark (mục 6), bằng cách đo đúng hai chỉ số của C2: tỉ lệ chạy được và số lỗi phát hiện.

Không phải mục tiêu: gọi API LLM từ mã; thay thế EvoMaster/RESTler; kết luận có ý nghĩa thống kê.

## 2. Người dùng và kịch bản

- **QC/dev trên máy cá nhân:** "Đây là `openapi.yaml` và app đang chạy ở cổng 3000, sinh test cho tôi rồi chạy thử."
- **Người chấm bài:** chạy lại quy trình trên benchmark và thấy cùng loại số liệu.

## 3. Kiến trúc

```
Claude Code (LLM)  ──dùng──►  Skills (hướng dẫn quy trình)
                                   │ gọi
                                   ▼
                      CLI xác định: src/cli.ts (không gọi LLM)
          ingest │ guard │ run+classify │ eval (bugs, mutants) │ report
                                   │
                                   ▼
                       app đang kiểm thử + Playwright
```

- **Phần LLM:** do Claude Code đảm nhiệm khi đọc skill: đọc đặc tả, viết `*.spec.ts`, đọc lỗi rồi sửa.
- **Phần xác định:** tái sử dụng mã hiện có, tách khỏi LLM: `src/ingest`, `src/run`, `src/repair/classify.ts`, `src/eval`, `src/generate/api-deterministic.ts` (baseline), guard trong `src/generate/api-llm.ts`.
- **Mã sẽ không còn dùng trong luồng plugin:** `src/llm/*` (Gemini, cache, mock) và phần gọi provider trong `gen-api`/`gen-ui`. Giữ nguyên để không phá kết quả cũ, nhưng không nằm trong đường chạy của plugin.

## 4. Skill (yêu cầu chức năng)

Cấu trúc plugin theo chuẩn plugin của Claude Code (`.claude-plugin/plugin.json`, thư mục `skills/<tên>/SKILL.md`). Cần đối chiếu tài liệu chính thức khi dựng, tôi chưa kiểm tra.

| Skill | Việc | Đầu vào | Đầu ra | Gọi CLI |
|---|---|---|---|---|
| `qc-analyze` | Đọc OpenAPI và kịch bản, chụp accessibility snapshot nếu có UI, đề xuất kế hoạch test (nhóm endpoint, quy tắc nghiệp vụ, ca biên, luồng UI) | `openapi.yaml`, thư mục scenarios, `app.json` | `plan.md` + bản tóm tắt cấu trúc dạng JSON | `ingest` (mới) |
| `qc-generate` | Viết file `*.spec.ts` theo kế hoạch, theo quy tắc guard (chỉ gọi app đang test, không URL tuyệt đối, dùng helper có sẵn) | `plan.md`, spec | `generated/<tên>/*.spec.ts` | `guard` (mới), tùy chọn `gen-api --mode det` làm nền |
| `qc-run` | Chạy trên app **sạch**, phân loại kết quả (pass / assertion fail / lỗi script / lỗi compile), sửa test lỗi, lặp tối đa N lần | thư mục test | bản test đã sửa + `run.json` | `run` (mới: bọc `tscErrors`, `runPlaywright`, `classify`) |
| `qc-result` | Chạy đánh giá đầy đủ: lỗi gieo sẵn hoặc mutant, tính chỉ số, cập nhật báo cáo | thư mục test, tên app | `reports/<..>/summary.json`, `reports/comparison.md` | `eval`, `report` (có sẵn) |

CLI mới cần thêm (đều **không gọi LLM**):
- `ingest --spec ... [--app ...]`: in cấu trúc operation, schema, yêu cầu auth, snapshot UI.
- `guard --tests <dir>`: kiểm tra từng file test theo quy tắc, báo file nào bị từ chối và vì sao.
- `run --app ... --tests <dir>`: chạy trên app sạch, in JSON kết quả đã phân loại, để skill đọc được.

Yêu cầu chung cho skill:
- Mỗi skill ghi rõ đầu vào, đầu ra, và điều kiện dừng.
- Quy trình sửa test có **trần số vòng** (mặc định 2) và ghi lại lịch sử, như vòng repair hiện có.
- Skill chỉ ghi vào `generated/` và `reports/`.

## 5. Ràng buộc khoa học đặc thù của hướng agent

Vì Claude là agent tương tác, không phải hàm gọi API, có các rủi ro mới cần chặn:

1. **Rò rỉ ground truth.** Skill phải cấm đọc `benchmarks/<app>/bugs.json`, mã server của app, và `reports/` khi sinh test. Test sinh ra chỉ dựa vào đặc tả (black-box). Với app bên thứ ba, có thể chạy phiên sinh test ở thư mục không chứa mã server. Ghi vào manifest rằng ràng buộc này được áp dụng.
2. **Không có nhiệt độ, salt, cache.** Mỗi mẫu là một phiên mới trong ngữ cảnh sạch (không dùng chung lịch sử). Ghi model id, ngày, phiên bản skill, số lượt hội thoại, thời gian chạy. Số token có thể không có, nên cost đo bằng thời gian và số lượt.
3. **Phiên sau thấy kết quả phiên trước.** Mỗi mẫu bắt đầu từ thư mục `generated/<tên>-<n>` trống. Không để skill đọc mẫu khác.
4. **Vòng sửa coi app sạch là đúng**, nên có thể "sửa mất" lỗi thật. Giữ cảnh báo này trong báo cáo.

## 6. Đánh giá và tiêu chí chấp nhận

**Repo dùng để đo** (xem phần ứng viên trong lịch sử trao đổi):

| App | Vai trò | Ground truth |
|---|---|---|
| Bookshelf, Shop (sẵn có) | Chạy thử và so với kết quả cũ | Lỗi gieo sẵn (B1–B7, S1–S11) |
| RealWorld/Conduit (bên thứ ba, cần clone vào `external/`) | Bằng chứng ngoài app tự viết | Mutant tự động, seed cố định |
| Juice Shop hoặc app thật thứ ba | Lỗi thật | Danh sách lỗi đã biết của app |

**Chỉ số** (giữ như `src/eval/evaluate.ts`): compile rate, executable rate, pass rate, stable pass, flaky; bugs found (chỉ tính test đã pass trên app sạch); mutation score; thời gian và số lượt.

**Baseline để so:** chế độ `det` (không LLM) và Schemathesis `--checks all`.

**Tiêu chí chấp nhận**, đặt trước khi chạy, các ngưỡng cần bạn chốt (đề xuất ban đầu):

| # | Tiêu chí | Ngưỡng đề xuất |
|---|---|---|
| A1 | Executable rate sau sửa, trên mỗi app | ≥ 90% |
| A2 | Số lỗi phát hiện so với `det` trên cùng app | ≥ `det` trên mọi app, và > `det` trên ít nhất một app có quy tắc nghiệp vụ (Shop) |
| A3 | Mutation score so với Schemathesis `--checks all` | không thấp hơn baseline trên ít nhất 2/3 app bên thứ ba hoặc ghi rõ lý do |
| A4 | Tái lập | n ≥ 3 phiên độc lập mỗi (app, cấu hình), báo trung bình ± độ lệch chuẩn và từng giá trị; nêu lý do chọn n (WFC/WFD dùng 10) |
| A7 | Thống kê | Khi so hai cấu hình: báo Vargha-Delaney Â12 và p-value Mann-Whitney U. Với n=3 nêu rõ độ mạnh thấp, không kết luận "có ý nghĩa" chỉ từ p-value |
| A8 | Chất lượng assertion | Trong test pass trên app sạch, ghi tỉ lệ test có assertion về giá trị/trạng thái cụ thể (không chỉ kiểm tra status 2xx). Tránh trường hợp "chạy được nhưng không bắt được gì" (xem "All Smoke, No Alarm") |
| A9 | Tập giữ lại | Có ít nhất một app/phiên bản mà model ít khả năng đã thấy; báo điểm tách riêng để đánh giá rò rỉ |
| A5 | Không rò rỉ | Nhật ký phiên không có lần đọc `bugs.json` hoặc mã server trước khi sinh xong |
| A6 | Dùng được | Người ngoài làm theo README chạy được `qc-analyze` → `qc-result` trên một app mới, không cần API key |

Giả thuyết đăng ký trước (giữ RQ1–RQ5 của `EXPERIMENTS.md`, thêm): RQ6 kết luận có giữ trên app bên thứ ba không; RQ7 skill có thiết kế "phân tích → sinh → chạy → sửa" tốt hơn chỉ sinh một lần (sửa 0 vòng) không.

## 7. Cơ sở từ tài liệu

Tìm kiếm ngày 2026-11-26. Mức kiểm chứng khác nhau: **WFC/WFD và Guidelines for Empirical Studies with LLMs đã đọc phần lớn (một phần chỉ qua tóm tắt tự động)**; các bài còn lại **chỉ có đoạn trích từ kết quả tìm kiếm**. Mọi mục đều cần đối chiếu bản gốc trước khi trích dẫn trong bài nộp.

| Nguồn | Dùng để |
|---|---|
| [WFC/WFD (arXiv 2509.01612)](https://arxiv.org/pdf/2509.01612): so sánh EvoMaster, ARAT-RL, LlamaRestTest, RESTler, Schemathesis và nêu các lỗi hay gặp khi so sánh | Căn cứ cho phần 6 và hạn chế; nên đọc kỹ |
| [Open Problems in Fuzzing RESTful APIs](https://arxiv.org/pdf/2205.05325): 10 công cụ, 20 dịch vụ thật | Lý do dùng nhiều app thật và Schemathesis làm baseline |
| [RESTestBench](https://arxiv.org/pdf/2604.25862): LLM sinh test REST, 228 mutation thiết kế tay | Mutation làm ground truth là hướng được chấp nhận |
| [LlamaRestTest](https://arxiv.org/abs/2501.08598v1), [RestTSLLM](https://arxiv.org/pdf/2509.05540) | Công cụ LLM để đối chiếu thiết kế prompt/skill |
| [TESSARA](https://arxiv.org/pdf/2610.25601): Playwright từng bước, xác minh, phục hồi; đo chạy được và ổn định | Gần nhất với `qc-run` và chỉ số executable/stable |
| [WebTestPilot](https://arxiv.org/pdf/2602.11724), [GenIA-E2ETest](https://arxiv.org/html/2510.01024v1) | Đối chiếu cho phần UI; nhắc rằng oracle là điểm yếu |
| [Mutation-guided test generation](https://arxiv.org/pdf/2506.02954), [LLM cho mutation testing](https://arxiv.org/html/2406.09843v5) | Mối đe dọa: mutant tương đương, độ phủ không bằng phát hiện lỗi, rò rỉ dữ liệu huấn luyện |

### 7.1 Phương pháp luận: hai tài liệu hướng dẫn đã đọc

**[Guidelines for Empirical Studies in SE involving LLMs](https://arxiv.org/abs/2508.15503)** (Baltes và cộng sự, đã nhận đăng ở Empirical Software Engineering; phần 5.1–5.5 đọc nguyên văn, 5.6–5.8 chỉ qua tóm tắt). Dự án này thuộc loại "LLM cho công cụ SE mới" và "đánh giá trên benchmark". Các yêu cầu áp vào PRD:

| Yêu cầu của hướng dẫn | Áp dụng trong dự án |
|---|---|
| Khai báo vai trò LLM | README và báo cáo ghi: Claude Code sinh và sửa test, mã xác định chấm điểm |
| Ghi đúng tên/phiên bản model, tham số, **ngày chạy**; temperature 0 không bảo đảm xác định | Manifest mỗi phiên ghi model id, phiên bản Claude Code, ngày, phiên bản skill |
| Công bố toàn bộ prompt/template | Chính là nội dung `SKILL.md` của từng skill, nằm trong repo |
| **Nhật ký phiên** (lời gọi công cụ, tham số, kết quả, thứ tự, artifact nào được kích hoạt) làm tài liệu bổ sung | Lưu transcript mỗi phiên vào `reports/<..>/session/`; đồng thời dùng để kiểm tra rò rỉ (A5) |
| Biện minh benchmark và metric, bàn về construct validity; chỉ "đã dùng ở bài trước" là chưa đủ | Phần 6 giải thích vì sao "executable" và "bug found" đo đúng C2, và giới hạn của mutation |
| **Lặp lại** vì không xác định; báo thống kê mô tả; dùng kiểm định suy diễn kèm effect size; biện minh số lần lặp | A4 và A7 bên dưới |
| Dùng baseline không LLM; báo độ trễ; phân tích lỗi | `det` và Schemathesis làm baseline; ghi thời gian; có mục phân tích lỗi trong báo cáo |
| Với benchmark mới: nêu nguồn, ngày thu thập, chống rò rỉ (tập giữ lại, canary string) | Nêu ngày và nguồn cho các lỗi gieo sẵn tự viết; thêm tập giữ lại (xem 7.3) |
| Nên có baseline LLM mã nguồn mở (nếu có thể) | Tùy chọn, ghi là ngoài phạm vi nếu không làm |

**[WFC/WFD, Sahin và cộng sự](https://arxiv.org/abs/2509.01612)** (đọc phần giới thiệu, phần thống kê và kết quả thí nghiệm đầu; các phần còn lại qua tóm tắt, đánh dấu cần kiểm). Đây là tài liệu hướng dẫn so sánh công cụ fuzz REST. Bộ dữ liệu WFD có 56 API REST mã nguồn mở chạy bằng Docker Compose, là bản đổi tên và cập nhật của EMB. Thí nghiệm đầu: 6 công cụ, 36 API, mỗi cặp lặp **10 lần**, 1 giờ mỗi lần, 4 GB RAM + 2 CPU mỗi công cụ. Các điểm rút ra:

| Điểm của bài | Áp dụng |
|---|---|
| Chọn công cụ so sánh theo tiêu chí khách quan; loại công cụ phải có số liệu biện minh | Nêu tiêu chí chọn baseline: Schemathesis (đã dùng rộng, đã có trong repo), `det` (nền không LLM). Không so với EvoMaster/RESTler trừ khi có thời gian, và ghi rõ đó là giới hạn |
| **Cùng quyền xác thực cho mọi công cụ** (cùng có hoặc cùng không), tránh lợi thế bất công | Skill và Schemathesis dùng chung cấu hình auth trong `app.json` |
| Cùng cấu hình phần cứng, chạy bằng script trong container | Ghi phần cứng; chạy bằng script `exp.sh` |
| Dùng nhiều metric; chỉ dùng HTTP 500 là cái nhìn hạn chế | Ngoài bug found, ghi thêm executable/pass rate và mutation score; cân nhắc độ phủ endpoint 2xx |
| **Loại trùng lỗi** (nhiều response 500 cùng một endpoint) khó và heuristic nào cũng có chỗ sai | Giữ `src/eval/dedupe.ts`, ghi rõ cách gom |
| Đánh giá trên **test sinh ra thực thi lại được**, không chỉ trong phiên | Đúng với thiết kế: chỉ tính test đã pass trên app sạch rồi chạy lại trên bản có lỗi |
| Thống kê: kiểm định Friedman qua nhiều công cụ; so cặp bằng Vargha-Delaney Â12 và Mann-Whitney U | A7 |
| Cảnh báo khi một công cụ thắng với biên rất lớn; lo ngại thiên lệch khi tác giả công cụ tự chạy thí nghiệm | Ghi trong hạn chế: tác giả skill cũng là người chạy thí nghiệm; Bookshelf/Shop do chính tác giả viết |
| Công bố script, cấu hình, kết quả | Toàn bộ nằm trong repo; kết quả thô trong `reports/` |

Lưu ý: bài này khuyên **lặp 10 lần**, trong khi PRD đặt n ≥ 3. Với chi phí của agent (mỗi phiên là một lần chạy Claude Code), n=3 là thỏa hiệp. Cần nêu rõ lý do, và nếu thấy hạn mức cho phép thì tăng lên.

### 7.2 Công cụ và nghiên cứu liên quan (chỉ đoạn trích)

| Nhóm | Nguồn | Điều rút ra |
|---|---|---|
| LLM đa tác tử cho REST | [AutoRestTest](https://arxiv.org/abs/2411.07098) (ICSE 2025, MARL + LLM, 12 dịch vụ thật); [LogiAgent](https://arxiv.org/pdf/2503.15079) (lỗi logic, 234 lỗi logic và 49 crash); [MASTEST](https://arxiv.org/html/2511.18038v1) | Đối thủ trực tiếp về ý tưởng. LogiAgent nhắm lỗi nghiệp vụ, đúng chỗ giả thuyết RQ1 của repo |
| Agent lập trình viết test | [Testing with AI Agents (MSR '26)](https://arxiv.org/html/2603.13724); [All Smoke, No Alarm](https://arxiv.org/html/2606.18168v1) (86k patch test từ PR do agent viết, có cả Claude Code, xét xem test có assertion thật không); [Requirements-based test generation benchmark](https://arxiv.org/pdf/2610.36584) | **Tiền lệ cho hướng plugin.** Cảnh báo cần theo dõi: test do agent viết có thể không có assertion có nghĩa. Cần chỉ số chất lượng assertion, không chỉ "chạy được" |
| E2E web bằng agent | [WebTestBench](https://arxiv.org/pdf/2603.25226) (100 web app; dùng Claude Code v2.1.25 và Agent SDK); [Are Autonomous Web Agents Good Testers?](https://arxiv.org/pdf/2504.01495); [TESSARA](https://arxiv.org/pdf/2610.25601); [WebTestPilot](https://arxiv.org/pdf/2602.11724) | Benchmark UI có sẵn và có cách đo tham khảo; WebTestPilot dùng lỗi được chèn, không phải lỗi thật |
| Benchmark lỗi web thật | [BugsJS](https://people.ece.ubc.ca/amesbah/resources/papers/icst19.pdf) (453 lỗi thật, 10 chương trình JS phía server); [BEWT](https://core.ac.uk/outputs/673603750) (12 bộ test Selenium, 8 web app, Docker); tập dữ liệu lỗi hồi quy phát hiện bởi E2E ([Springer SQJ 2021](https://link.springer.com/article/10.1007/s11219-021-09566-x)) | Nguồn ground truth **không do tác giả tự gieo**. Cần kiểm tra khả năng chạy lại |
| Rò rỉ dữ liệu | [LessLeak-Bench](https://arxiv.org/abs/2502.06215) (83 benchmark SE, mức rò rỉ trung bình thấp nhưng có benchmark 100%); [SWE-Bench Illusion](https://arxiv.org/html/2506.12286v4) (giảm còn 53% trên repo chưa thấy) | Chống rò rỉ bằng 7.3 |

### 7.3 Khoảng trống và cách xử lý (kết luận có điều chỉnh)

- **Đính chính so với bản trước.** Bản trước ghi "chưa thấy đối sánh nào đặt công cụ LLM cùng EvoMaster/RESTler/Schemathesis". Điều đó **không đúng**: thí nghiệm đầu của WFC/WFD có LlamaRestTest và ARAT-RL cùng EvoMaster, RESTler, Schemathesis (36 API, lặp 10 lần). Khoảng trống còn lại hẹp hơn: chưa thấy đối sánh có **agent lập trình viết test qua skill** trong cùng thiết lập.
- **Phần agent có tiền lệ chứ không phải không có.** Các nghiên cứu mô tả ở bảng 7.2 (nhóm "Agent lập trình viết test") đã dùng Claude Code. Đóng góp của dự án nằm ở chỗ đo trên **benchmark có ground truth** theo hướng dẫn WFC/WFD, thay vì khai thác PR.
- **Chống rò rỉ cho RealWorld và Juice Shop** (app rất phổ biến, nhiều khả năng đã nằm trong dữ liệu huấn luyện): ngoài việc ghi vào hạn chế, thêm **một tập giữ lại** gồm app hoặc phiên bản mà model khó đã thấy (ví dụ API tự viết mới với quy tắc nghiệp vụ lạ, hoặc app nhỏ ít phổ biến từ WFD), và so điểm giữa tập quen thuộc và tập giữ lại như một phép kiểm tra rò rỉ (cách làm tương tự bài SWE-Bench Illusion).
- **Nguồn app bổ sung nên cân nhắc: WFD** (56 API REST mã nguồn mở, có Docker Compose, có cấu hình xác thực). Chọn 3–5 API không quá lớn. Nhược điểm: nhiều API viết bằng Java/Kotlin, cần JVM và Docker.

### 7.4 Plugin và công cụ QC đã có (khảo sát 2026-11-26)

Dựa trên trang tài liệu/README, chưa cài hay chạy thử cái nào.

| Công cụ | Giấy phép | Có gì | Đo chất lượng test? | Nên lấy |
|---|---|---|---|---|
| [Playwright Test Agents](https://playwright.dev/docs/test-agents) (chính chủ) | không ghi trên trang | planner → generator → healer; `npx playwright init-agents --loop=claude`; UI, khám phá app thật | Không thấy | Tách plan/generate/heal, mỗi bước một artifact; seed test; header truy vết `// spec:`. **Cảnh báo:** healer được phép **skip** test nếu cho rằng chức năng hỏng |
| [voidmatcha/e2e-skills](https://github.com/voidmatcha/e2e-skills) | Apache-2.0 | generator, reviewer, debugger; scanner tĩnh 24 mẫu lỗi | Có số liệu về phát hiện của scanner, không có coverage/mutation | Scanner xác định chạy trước LLM; lớp lỗi "test pass khi chức năng hỏng"; phân loại fail (FLAKY, APP-REGRESSION, TEST-DEFECT-FIXED, ENV, UNCLEAR); sửa không được làm yếu assertion và phải chạy lại đạt. **Không hỗ trợ Windows thuần** (cần WSL) |
| [benweese/claude-plugins](https://github.com/benweese/claude-plugins) (`qa`) | MIT | plan, review của người, generate, run, heal; API và UI | Không | Cổng duyệt kế hoạch trước khi sinh mã |
| [neonwatty/qa-skills](https://github.com/neonwatty/qa-skills) | MIT | 14 skill, 6 agent; E2E; khám phá app thật | Không | Chốt manifest trước khi chạy agent; hồ sơ auth để ngoài git |
| [shironigun/marketplace](https://github.com/shironigun/marketplace) | MIT | phân tích story (Azure DevOps) → case → Playwright → bug; API và UI | Không | Chạy thử rồi xác nhận trước khi ghi ra hệ thống ngoài |
| [testland/qa](https://github.com/testland/qa) | MIT | marketplace nhiều skill QA, duyệt thủ công | Không | Yêu cầu skill trích nguồn |

Chưa đọc (chỉ thấy trong kết quả tìm kiếm): [qaskills.sh](https://qaskills.sh/blog/best-claude-code-skills-for-automated-testing) có nhắc skill sinh contract test từ OpenAPI; [RobinBeraud/claude-qa-skills](https://github.com/RobinBeraud/claude-qa-skills).

**Kết luận:** quy trình plan → generate → run → heal đã có sẵn, không nên coi là điểm mới. Trong 6 công cụ đã đọc, không trang nào nêu đầu vào OpenAPI kèm đo **số lỗi phát hiện** trên benchmark có ground truth. Đó là phần QC Kit nên tập trung: đầu vào từ đặc tả, cùng bộ đo (`eval`) đã có trong repo.

**Quyết định thiết kế rút ra:**
1. Không viết lại agent UI từ đầu: thử Playwright Test Agents (repo đã khai báo `@playwright/test` ^1.65.1, trên mức 1.56 mà tính năng yêu cầu) và dùng làm **baseline** cho phần UI.
2. `qc-run` **cấm** `test.skip`, `test.fixme`, `test.only` và cấm làm yếu assertion; `guard` kiểm tra bằng mã. Test bị nghi do app lỗi thì giữ fail và gắn nhãn.
3. Nếu sao chép nội dung từ plugin khác, giữ giấy phép và ghi nguồn.
4. Đọc `.mcp.json`, `hooks/`, `bin/` trước khi cài bất kỳ plugin bên thứ ba nào.

Cấu trúc plugin đã đối chiếu qua đoạn trích [tài liệu Claude Code](https://code.claude.com/docs/en/plugins-reference): `.claude-plugin/plugin.json`, `skills/<tên>/SKILL.md` ở gốc plugin, `.claude-plugin/marketplace.json` để phân phối; kiểm tra bằng `claude plugin validate`.

## 8. Rủi ro

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Agent đọc lén mã server hoặc `bugs.json` | Cao | Cấm trong skill, chạy phiên sinh ở thư mục tách riêng, kiểm tra nhật ký (A5) |
| Kết quả dao động giữa các phiên | Trung bình | n ≥ 3, báo từng giá trị, không kết luận thống kê |
| Hạn mức gói Claude cạn khi chạy nhiều mẫu | Trung bình | Chạy theo lô nhỏ, ghi tiến độ vào `reports/` để tiếp tục (như `exp.sh`) |
| Mutant tương đương làm điểm thấp hơn thực tế | Trung bình | Gọi là cận dưới, ghi cỡ mẫu và seed |
| Vòng sửa "sửa mất" lỗi thật | Cao | Nêu rõ; chỉ coi app sạch là đúng trên benchmark |
| Định dạng plugin/skill khác dự kiến | Thấp | Đối chiếu tài liệu Claude Code khi dựng |
| Rò rỉ dữ liệu huấn luyện (RealWorld, Juice Shop phổ biến) | Trung bình | Ghi vào hạn chế |

## 9. Mốc thực hiện

| Mốc | Nội dung | Hoàn thành khi |
|---|---|---|
| M0 | Cài đặt, `typecheck`, `eval:det` trên Bookshelf và Shop | Có baseline không LLM |
| M1 | CLI xác định mới: `ingest`, `guard`, `run` | Chạy được trên Bookshelf, đầu ra JSON |
| M2 | Plugin: `plugin.json` và bốn skill, README dùng thử | Chạy trọn `qc-analyze` → `qc-result` trên Bookshelf không cần key |
| M3 | Dựng RealWorld (và app thật thứ ba nếu có) | `eval` chạy được trên app ngoài, mutant khôi phục sạch |
| M4 | Chạy ma trận n ≥ 3 | Có số liệu cho mọi ô, hoặc ghi lý do bỏ |
| M5 | Chấm A1–A6, cập nhật `EXPERIMENTS.md`, README, `reports/comparison.md` | Có kết luận đạt/không đạt từng tiêu chí |

## 10. Câu hỏi còn mở

1. Ngưỡng ở mục 6 có hợp lý không, hay người giao đề đã có ngưỡng riêng?
2. Đề C2 yêu cầu tối thiểu bao nhiêu app? Kế hoạch đặt 3 theo ý chặt chẽ khoa học.
3. Có chấp nhận chạy phiên sinh test ở thư mục tách riêng (chặn rò rỉ) không, hay chỉ dựa vào chỉ dẫn trong skill?
4. Giữ hay xóa mã `src/llm/*` khi nộp? Giữ thì README phải nói rõ nó không thuộc luồng plugin.
