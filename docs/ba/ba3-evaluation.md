# BA #3: Phương án đánh giá cho QC Kit (đề C2)

Ngày: 2026-11-26. Phạm vi đọc: `docs/PRD.md` (v2), `EXPERIMENTS.md`, `README.md`, `benchmarks/*/{app.json,bugs.json}`, `src/eval/*`, `src/run/*`, `src/repair/*`, `src/cli.ts`, một phần `src/generate/*`, `src/ingest/ui-snapshot.ts`, `benchmarks/shop/src/server.ts`.

Không sửa repo, không clone/cài gì, **không chạy mã dự án** (trên máy không có `node_modules`; `reports/` chỉ có `.gitkeep`; không thấy `external/`, `generated/`). Các nhận xét về mã dựa trên đọc mã, trừ khi ghi khác.

Nhãn: **[Đã kiểm]** đọc từ mã hoặc nguồn gốc; **[Một phần]** chỉ abstract, đoạn trích, hoặc bản tóm tắt tự động của trang; **[Giả định]** ước lượng của tôi; **[Chưa kiểm]**.

---

## 0. Kết luận ngắn

**Quyết định mới của người dùng (đã đưa vào báo cáo):** không bắt buộc phủ cả API và UI; không biết ngưỡng bắt buộc nào; cần đề xuất cách cô lập; repo cũ chỉ để tham khảo, có thể làm lại từ đầu, không cần tương thích mã hay số liệu cũ.

1. **Làm lại từ đầu, API là lõi, UI là phần mở rộng** (chỉ làm khi lõi đã xong).
2. **Không đặt ngưỡng đạt/trượt hiệu quả.** Báo số đo và so sánh đăng ký trước; chỉ giữ cổng khả thi và yêu cầu toàn vẹn (mục 8).
3. **Cô lập bằng Docker:** phiên sinh test chạy trong container không chứa ground truth, chỉ nói HTTP với app sạch, chỉ ra mạng tới Anthropic (mục 6).
4. Đối chứng chính: **Claude Code không có skill** (PRD thiếu). Thêm Schemathesis.
5. App cho lõi: RealWorld (mutant), một app giữ lại riêng tư (người khác gieo lỗi), và Toolshop **chỉ khi** đếm được ít nhất 8 lỗi quan sát được qua API. Một app nhỏ tự viết chỉ để phát triển.
6. "Số lỗi phát hiện" cần cả recall trên lỗi có ground truth và quy trình triage lỗi thật.
7. n = 5 (n = 3 không thể cho p < 0,05). Lõi khoảng 44 phiên, UI thêm khoảng 12. **[Giả định]**
8. PRD mục 7 có chi tiết sai (mục 9).

## 1. Lỗi trong mã đo cũ, dùng làm yêu cầu cho bộ đo mới

Vì được làm lại, không cần vá mã cũ. Mỗi dòng dưới đây là một **bẫy phải tránh** và nên thành một test tự động của bộ đo mới (cổng G0). Số liệu cũ (Gemini) không đưa vào bảng kết quả.

Kiến trúc đo tối thiểu đề xuất: (1) `generate`: phiên agent trong container, đầu ra là thư mục test, transcript, manifest; (2) `evaluate`: chạy ngoài container sinh, giữ ground truth, đầu ra mỗi lần chạy là JSON thô; (3) `analyze`: chỉ đọc JSON thô và tính chỉ số mục 2. Phiên sinh trong thí nghiệm không bao giờ gọi được (2).

| # | Mức | Vấn đề | Vị trí | Hệ quả | Đề xuất |
|---|---|---|---|---|---|
| E1 | Cao | Mẫu số executable rate là số test Playwright **liệt kê được**. Playwright chạy với `failOnLoadErrors: true`, nên một file không nạp được (lỗi cú pháp/import) làm **cả bộ không chạy** ([testRunner.ts, nhánh main](https://raw.githubusercontent.com/microsoft/playwright/main/packages/playwright/src/runner/testRunner.ts); bản 1.65.1 [Chưa kiểm]). File bị guard loại cũng không vào mẫu số | `evaluate.ts:98,113`; `api-llm.ts:112-116` | `tests = 0` cho cả bộ, hoặc tỉ lệ bị thổi phồng | Đếm `test()` tĩnh (AST) trên mọi file đã sinh, kể cả file bị loại; chạy preflight `--list` từng file, cách ly file hỏng và tính test của nó là "không chạy được" |
| E2 | Cao | `compileCheck` chỉ thấy lỗi tsc của file thuộc `include` trong `tsconfig.json` (`src`, `benchmarks`, `tests`, `generated`). Thư mục test ở chỗ khác sẽ báo **compile 100%** | `compile.ts:8-19` | Đúng kịch bản "sinh ở thư mục tách riêng" mà PRD đề xuất | Tạo tsconfig tạm trỏ đúng thư mục; báo lỗi nếu số file được kiểm bằng 0 |
| E3 | Cao | Lỗi locator UI (`expect(locator).toBeVisible()` với selector sai) cho thông báo có `expect(`/`Expected:`, nên bị xếp `assertion_failure`, tức **executable** **[suy từ regex, cần test xác nhận]**. `expect` trong fixture đăng ký user hỏng cũng vậy | `classify.ts:107-113`; `helpers.ts:213` | Executable rate UI và API có auth cao giả | Thêm lớp `locator_error` (element(s) not found, strict mode violation) và `harness_error`; cả hai tính là không chạy được |
| E4 | Cao | Mutation trên Shop/Bookshelf **bỏ mọi dòng có `has('Sx')`**. Trong Shop đó là gần hết logic nghiệp vụ (tổng tiền, tồn kho, chuyển trạng thái, S9, S11). Mã trạng thái nằm trong helper `bad/missing/conflict` ở trước marker nên cũng không bị đột biến. Regex STMT-DEL ghi cứng `books.` | `mutate.ts:72,95`; `shop/src/server.ts:25-27,44-143` | Mutation score Shop **không đo** đúng thứ RQ1 muốn đo; 91,3% so với 76,3% không đại diện cho lỗi nghiệp vụ | Tạo bản Shop sạch không có hook chỉ dùng cho mutation, hoặc không dùng mutation trên app tự viết |
| E5 | Cao | Mọi trạng thái khác `passed/skipped` đều "diệt": timeout, script error, interrupted. Mỗi biến thể chỉ chạy 1 lần; pool chỉ lọc qua 2 lần chạy sạch. Tests dùng chung server nên hỏng dây chuyền được | `evaluate.ts:35-39,106` | False positive, nhất là UI | Xác nhận kill: fail ở ít nhất 2/3 lần chạy lại; chỉ tính `assertion_failure` (báo riêng crash/timeout) |
| E6 | Cao | Schemathesis không sinh được báo cáo (crash, quá 5 phút) trả chữ ký `<no report>`; chữ ký này không có trong noise nên **tính là phát hiện**. `registration failed` cũng vậy | `external.ts:58,93` | Thiên vị cho baseline | Đánh dấu lần chạy "invalid", chạy lại, loại khỏi tử và mẫu |
| E7 | Cao | Repair được phép **xóa** test; không đo tỉ lệ giữ lại. `guard` chưa cấm `test.skip/fixme/fail/only` | `prompts/api-llm.ts:107`; `api-llm.ts:63-72` | Pass/executable tăng nhờ xóa | Lưu ảnh chụp bộ test trước repair; đo retention; guard cấm bằng AST |
| E8 | Vừa | `bugsDetected` chỉ tính lỗi cùng `layer`; RealWorld có `bugs: []` nên 0/0. Test fail trên app sạch luôn bị coi là test sai | `evaluate.ts:48` | Không thể báo lỗi thật trên app bên thứ ba | Thêm quy trình triage (2.4) |
| E9 | Vừa | Stillborn xác định bằng health check; RealWorld dùng `/api/tags`, nên mutant làm hỏng route tags bị loại thay vì bị diệt | `mutation-runner.ts:49`; `realworld/app.json` | Lệch nhỏ mẫu số | Dùng endpoint health không thuộc vùng đột biến |
| E10 | Vừa | `report` gộp mọi thư mục cùng nhãn; chạy lại cùng một bộ test được đếm thành 2 mẫu | `report.ts:37-38` | Giả lặp (pseudo-replication) | Khóa theo `sample_id`; từ chối trùng |
| E11 | Thấp | Xáo trộn bằng `sort(() => rnd() - 0.5)`: không đều, phụ thuộc engine | `mutate.ts:107,200` | Mẫu mutant có thể đổi khi đổi bản Node | Fisher–Yates; commit danh sách mutant ID |
| E12 | Thấp | Timeout 10 phút cho cả bộ; quá giờ thì không đọc được report | `playwright.ts:87-89` | Eval chết giữa chừng khi mutant gây treo | Bắt lỗi, ghi "invalid", đặt `globalTimeout` |

Ghi chú (lịch sử): số liệu trong `EXPERIMENTS.md` (6/11, 91,3%, 94,0%, 25,0%) **không kiểm chứng lại được** từ máy này vì không có artifact, và được sinh bằng Gemini. Không trộn chúng vào bảng của hướng Claude Code; chỉ nêu như kết quả thăm dò.

---

## 2. Định nghĩa chỉ số

### 2.1 Ký hiệu

Một **mẫu** s là một phiên sinh độc lập cho (app a, cấu hình c, tầng l). F: tập file spec được sinh (kể cả file bị guard loại). T: tập test khai báo tĩnh trong F, N = |T|. Ảnh chụp **pre** (trước vòng sửa) và **post** (sau sửa): mọi chỉ số 2.2 tính cho cả hai. r: số lần chạy trên app sạch (đề xuất r = 5 khi đánh giá cuối, 2 trong vòng sửa; mã mặc định 2).

Kết quả một lần chạy: `passed`, `assertion_failure`, `script_error` (gồm timeout), `locator_error`*, `harness_error`*, `load_error`*, `rejected`*, `skipped` (* là lớp mới).

### 2.2 Chạy được

| Chỉ số | Công thức | So với mã hiện tại |
|---|---|---|
| Compile rate (file) | C = \|file không lỗi tsc và không bị loại\| / \|F\| | Mã: (file trong thư mục − file lỗi) / file trong thư mục |
| **Executable rate** (chính) | E = (P₁ + A₁) / N, với P₁, A₁ là số `passed`, `assertion_failure` ở lần chạy sạch đầu | Mã đúng công thức nhưng mẫu số là test được liệt kê (E1) |
| Pass rate | PR = P₁ / N | như trên |
| Stable pass rate | SP = \|Pool\| / N, Pool = {t: passed cả r lần} | Khớp `stablePassRate` |
| Flaky rate | FR = \|{t: có ≥ 2 trạng thái khác nhau trong r lần}\| / N | Mã báo số đếm. r = 2 bỏ sót nhiều |
| Retention | Ret = \|test post có nguồn gốc từ pre\| / N_pre; kèm số test thêm, xóa, đổi assertion | Mới |
| Skip rate | số `skip/fixme` / N (qc-kit phải bằng 0; Playwright Agents thì báo) | Mới |

Số "post" không được đứng một mình: luôn đi cùng Ret.

### 2.3 Lỗi gieo sẵn / lỗi có ground truth

- Kill(t, v) = 1 khi t ∈ Pool và t cho `assertion_failure` trên biến thể v ở ít nhất 2 trong 3 lần chạy. Mã hiện tại: một lần, mọi kiểu fail (E5). Báo thêm số theo quy tắc cũ để so.
- Phát hiện: D(b) = 1 khi tồn tại t ∈ Pool có Kill(t, b) = 1.
- **Bug recall** của mẫu: BR = Σ_b D(b) / |B|. B = lỗi **quan sát được qua tầng đó**, khai báo trước khi chạy.
- **Tần suất phát hiện từng lỗi** qua n mẫu: f(b) = Σ_s D_s(b) / n. Báo cả bảng.
- Hợp của n mẫu (∪) chỉ là số phụ, vì tăng theo n và không phải hiệu quả một lần dùng.
- Không đếm số test fail làm số lỗi. `failureClusters` trong `dedupe.ts` (tên file + 3 dòng lỗi chuẩn hóa) chỉ là gợi ý gom, không phải số lỗi.

### 2.4 Lỗi thật (bổ sung bắt buộc cho C2)

Áp cho app bên thứ ba và mọi test fail ổn định (cả 3 lần) trên bản "đang kiểm thử":
1. Lưu mọi assertion failure **trước repair** (ứng viên), vì repair có thể xóa chúng.
2. Gom theo (endpoint hoặc luồng, loại oracle, nguyên nhân).
3. Gán nhãn: `BUG` (đặc tả nói rõ, tái hiện được bằng request tối thiểu), `SPEC-AMBIGUOUS`, `TEST-DEFECT`, `ENV/FLAKY`.
4. Chỉ số: số lỗi thật duy nhất đã xác nhận; precision = BUG / tổng cụm được báo.
5. Người thứ hai gán nhãn độc lập ít nhất 20% (tối thiểu 30 cụm), báo Cohen's κ. Đây cũng đáp ứng hướng dẫn "human validation".

### 2.5 Mutation score

- V = sampled − stillborn (stillborn: không khởi động được; ứng viên không parse được bị loại trước khi lấy mẫu). K = số mutant bị diệt.
- **MS = K / V** (khớp `mutation-runner.ts:73-74`). Gọi là cận dưới.
- MS_adj = K / (V − Ê): Ê ước lượng từ gán nhãn tay mutant sống sót (mẫu 30). Tùy chọn.
- **MS_rel(i) = |K_i| / |∪_j K_j|** (hợp trên mọi công cụ, mọi mẫu, cùng tập mutant). Không bị mutant tương đương làm loãng; chỉ có nghĩa khi so tương đối.
- Mutant kill duy nhất: |K_skill \ K_schemathesis| và ngược lại (đo tính bổ sung).
- Mọi cấu hình dùng **cùng danh sách mutant ID** đã commit. Báo theo toán tử. Chỉ có cỡ 76 mutant nên một mutant ≈ 1,3 điểm %.

### 2.6 Chất lượng assertion (chưa có trong mã)

Phân loại tĩnh (AST) mỗi test theo assertion mạnh nhất:

| Mức | Định nghĩa |
|---|---|
| Q0 | Không có `expect`, hoặc chỉ assert hằng/điều luôn đúng |
| Q1 | Chỉ status/`ok()`, hoặc tồn tại (`toBeDefined`, `toBeTruthy`, `toBeVisible` trên phần tử tĩnh) |
| Q2 | Thêm cấu trúc: `expectSchema`, kiểu, thuộc tính tồn tại |
| Q3 | Giá trị hoặc quan hệ cụ thể từ đặc tả (trường bằng đầu vào, tổng, số lượng, thứ tự, trạng thái đọc lại sau thao tác, text/URL sau luồng UI) |

AQ = |{t ∈ Pool: Q3}| / |Pool|; báo cả phân bố. Test âm chỉ kiểm đúng mã 4xx là hợp lệ: báo tỉ lệ Q1 tách theo test dương/âm. Kiểm chứng bộ phân loại bằng 50 test gán tay (κ ≥ 0,7). Tiền lệ: All Smoke, No Alarm dùng regex, κ = 0,77, đúng 86,7% trên 384 patch ([arXiv 2606.18168](https://arxiv.org/html/2606.18168v1)) [Một phần].

### 2.7 Chi phí và gộp số liệu

- Mỗi phiên: wall time, `num_turns`, token input/output/cache, chi phí ước tính từ `claude -p --output-format json|stream-json` ([tài liệu headless](https://code.claude.com/docs/en/headless)); số lần người can thiệp (mục tiêu 0); số vòng repair; delta % hạn mức đọc từ `/usage`. PRD nói "số token có thể không có": nên sửa, vì tài liệu nêu JSON có `total_cost_usd` và phân tích theo model.
- Đơn vị thống kê là **mẫu (phiên)**, không phải test. Tính chỉ số trong từng mẫu, rồi báo median, min–max, mean ± sd. Không gộp test giữa các mẫu; không trung bình giữa các app thành một con số chính.

---

## 3. Chọn ứng dụng được kiểm thử

**Chọn theo quyết định mới:**

| Vai trò | App | Điều kiện / chỉ số |
|---|---|---|
| Phát triển skill | Một app nhỏ có quy tắc nghiệp vụ (viết lại theo ý tưởng Shop; lỗi tách bằng patch, mã chạy không có hook hay endpoint lộ lỗi) | Không tính vào kết quả chính |
| Lõi 1 | RealWorld backend | Mutant: MS và kill duy nhất |
| Lõi 2 | Held-out riêng tư | Lỗi do người khác gieo: recall |
| Lõi 3 | Toolshop API | **Chỉ giữ nếu** đếm tay được ít nhất 8 lỗi quan sát qua API. Bản phân loại tự động gợi ý phần lớn là lỗi UI/trình bày (ID 71–83 là nhóm API/bảo mật), nên đây là rủi ro thật. Nếu không đạt: VAmPI (lỗi bảo mật, nêu giới hạn) hoặc held-out thứ hai |
| Mở rộng UI (tùy chọn) | Một app: Toolshop hoặc RealWorld + Angular | Chỉ sau khi lõi chạy xong |

Với bộ đo mới, mutation cần viết lại toán tử hoặc dùng công cụ có sẵn cho TypeScript (ví dụ StrykerJS; khả năng dùng với app được test qua HTTP [Chưa kiểm]). Cột "đã tích hợp" trong bảng dưới nói về mã cũ, chỉ giảm công tham khảo.

Máy hiện tại **[Đã kiểm]**: Windows 11 Home, 8 luồng, khoảng 16 GB RAM, ổ E trống khoảng 63 GB, Node 22.12.0, JDK 21, Python 3.12, Docker CLI 27.4.0 (daemon đang tắt), WSL2.

### 3.1 Chi tiết ứng viên

| App | Vai trò | Giấy phép | Chạy trên Windows | OpenAPI / UI | Ground truth | Công sức [Giả định] |
|---|---|---|---|---|---|---|
| **Shop** (+ Bookshelf) | **Phát triển/hiệu chỉnh skill** và hồi quy. Không dùng làm bằng chứng chính | Của dự án | Node | API; Bookshelf có UI | Shop 11 lỗi API; Bookshelf 5 API + 2 UI | Đã có |
| **RealWorld**: backend Nitro + Angular | Bên thứ ba quen thuộc; API và UI | MIT: [backend](https://github.com/realworld-apps/nitro-prisma-zod-realworld-example-app), [repo spec](https://raw.githubusercontent.com/realworld-apps/realworld/main/LICENSE), [Angular](https://github.com/realworld-apps/angular-realworld-example-app) | README yêu cầu Bun; repo ghi đã chạy backend bằng Node. Frontend yêu cầu Bun, chạy bằng Node [Chưa kiểm] | [openapi.yml](https://github.com/realworld-apps/realworld/tree/main/specs/api); UI Angular | Mutant. Có sẵn bộ [Hurl](https://github.com/realworld-apps/realworld/tree/main/specs/api) và [spec e2e](https://github.com/realworld-apps/realworld/tree/main/specs/e2e) (có vẻ là Playwright) làm **mốc người viết** | API: đã tích hợp (artifact không còn trên máy), 0,5 ngày. UI: 1–2 ngày |
| **Toolshop** (practice-software-testing) | Ground truth **không do tác giả gieo**; API và UI | **Không phải mã nguồn mở**: chỉ cho xem, sao chép, chạy cho mục đích riêng tư, phi thương mại; cấm phát hành/host ([LICENSE](https://raw.githubusercontent.com/testsmith-io/practice-software-testing/main/LICENSE)). Không vendor vào repo; hỏi giảng viên | Docker Compose (Laravel, Angular, DB); đổi `SPRINT` trong `.env` ([README](https://github.com/testsmith-io/practice-software-testing)). README không có hướng dẫn riêng cho Windows; giá trị `SPRINT` cho with-bugs [Chưa kiểm] | Swagger tại `:8091/api/documentation`; UI `:4200` | [listOfBugs.md](https://raw.githubusercontent.com/testsmith-io/practice-software-testing/main/sprint5-with-bugs/testSessions/listOfBugs.md): 94 mục; bản phân loại tự động cho khoảng 49 chức năng/API, 35 trình bày/chính tả, 10 accessibility [Một phần, phải phân loại tay]. README thư mục lại ghi "40+ bugs" | 3–5 ngày, rủi ro cao nhất |
| **Held-out** (app mới, riêng tư) | Kiểm tra rò rỉ | Tự đặt | Node | API (+ UI nhỏ nếu kịp) | 10–12 lỗi gieo sẵn do **người khác** (bạn học) viết | 2–4 ngày |
| **VAmPI** (tùy chọn) | App thứ ba nhỏ, bật/tắt lỗi sạch | MIT ([repo](https://github.com/erev0s/VAmPI)) | Docker hoặc Python | OpenAPI 3; không có UI | `vulnerable=0/1`; khoảng 9 lỗ hổng, **thiên về bảo mật**, nhiều lỗi test chức năng không bắt được | 0,5–1 ngày |

Hàng Shop mô tả mã cũ, nay chỉ dùng làm ý tưởng cho app phát triển.

Lưu ý Toolshop:
- Không bật từng lỗi được: with-bugs là một bản mã riêng. Test pass ở sprint5 và fail ở with-bugs phải được **gán tay** vào mục lỗi.
- Hai bản có thể khác nhau ngoài lỗi (selector, seed, hợp đồng API) [Chưa kiểm]. Pilot 1 ngày: chạy một bộ test viết tay nhỏ trên cả hai; nếu khác biệt không phải lỗi quá nhiều thì bỏ app này (cổng G1).
- Lọc trước (không nhìn kết quả test) tập B_API và B_UI quan sát được; bỏ lỗi thẩm mỹ.

Yêu cầu cho Held-out: tạo sau khi đóng băng tên miền nghiệp vụ, không đưa lên Git công khai cho tới khi chạy xong, người viết lỗi không đọc skill, tác giả skill không xem danh sách lỗi trước khi đóng băng skill, có canary string, ghi ngày tạo.

### 3.2 Ứng viên không chọn

| Ứng viên | Lý do | Nguồn |
|---|---|---|
| OWASP Juice Shop | MIT, chạy dễ (Node 22/24/26, Docker), nhưng `swagger.yml` chỉ mô tả **1 path** (`POST /orders`, B2B), nên không sinh test từ OpenAPI được; ground truth là thử thách bảo mật; rất phổ biến | [repo](https://github.com/juice-shop/juice-shop), [swagger.yml](https://raw.githubusercontent.com/juice-shop/juice-shop/master/swagger.yml) |
| WFD (EMB cũ) | 56 REST API **đều JVM**; không thấy lỗi gieo sẵn; build cần nhiều JDK, Maven cần GitHub token; giấy phép theo từng SUT; công khai lâu (EMB từ 2017). Dự phòng: `features-service` (Apache, JDK 8) chỉ API + mutant PIT, mà bộ đo hiện chỉ đột biến TypeScript | [repo](https://github.com/WebFuzzing/Dataset), [bài WFC](https://arxiv.org/pdf/2509.01612) |
| BugsJS | 453 lỗi thật, 10 chương trình JS phía server (Express, ESLint, Hexo, Mongoose...), đa số thư viện/CLI, không có OpenAPI/UI | [repo](https://github.com/BugsJS/bug-dataset), [bài](https://people.ece.ubc.ca/amesbah/resources/papers/icst19.pdf) |
| restful-booker | GPL-3.0, README không nêu OpenAPI hay danh sách lỗi | [repo](https://github.com/mwinteringham/restful-booker) |
| Tập hồi quy E2E (SQJ 2021) | Chỉ 6 lỗi **chèn tay** trên 3 app; mã Java | đoạn trích tìm kiếm, [DOI](https://link.springer.com/article/10.1007/s11219-021-09566-x) |
| BEWT | Là benchmark bộ test Selenium, không phải ground truth lỗi | đoạn trích tìm kiếm; [CORE](https://core.ac.uk/outputs/673603750) trả 403 |

---

## 4. Baseline và tính công bằng

| Mã | Baseline | Tầng | Vai trò | n |
|---|---|---|---|---|
| B0 | **Claude Code không skill** ("vanilla"): một prompt cố định, cùng đầu vào, cùng công cụ, được chạy test | API, UI | Đối chứng chính: skill thêm được gì | bằng n của skill |
| B1 | Skill, ảnh chụp **trước repair** | API, UI | Ablation vòng sửa; **không tốn thêm phiên**, so cặp | ghép đôi |
| B3 | Schemathesis `--checks all` | API | Baseline công cụ chuẩn | 10 seed (không tốn hạn mức LLM) |
| B4 | Playwright Test Agents | UI | Baseline UI chính chủ | 3–5 |
| Mốc | Bộ Hurl/e2e chính thức của RealWorld | API, UI | Mốc người viết, không phải đối thủ | 1 |

Quy tắc công bằng:
1. Cùng model id, effort, phiên bản Claude Code cho B0, skill, B4. Playwright Agents được tạo bằng `init-agents --loop=claude` ([docs](https://playwright.dev/docs/test-agents)).
2. Cùng thông tin: spec, kịch bản, URL app, tài khoản/auth. Không cho riêng skill gợi ý về app.
3. Cùng trần: số lượt hoặc thời gian, và số vòng sửa (ghi rõ nếu không áp được cho B4).
4. B4 khác bản chất: UI, khám phá app, healer chạy lại tới khi pass hoặc guardrail dừng, và **được skip** test nếu cho rằng chức năng hỏng ([docs](https://playwright.dev/docs/test-agents)). Tính skip là không pass; báo số skip; xem skip có nhận xét "app hỏng" là ứng viên lỗi để triage. Trang không nói agent hỗ trợ test API. Yêu cầu phiên bản ≥ 1.56 trong PRD: tôi không thấy trên trang [Chưa kiểm].
5. Bộ sinh `det` cũ không cần làm lại: theo EXPERIMENTS nó không chạy được cho RealWorld. Schemathesis đóng vai baseline không LLM.
6. Schemathesis:
   - Cùng auth, cùng spec, ghim phiên bản (4.33.4 trong repo).
   - Hai ngân sách: (a) thời gian bằng median wall time một phiên skill, (b) một mức rộng (ví dụ 1 giờ). Tài liệu bản stable có `--max-time` và bốn phase gồm `stateful` ([CLI](https://schemathesis.readthedocs.io/en/stable/reference/cli/)); có ở 4.33.4 hay không [Chưa kiểm]. Ngân sách thời gian của LLM và fuzzer không tương đương thật, ghi vào hạn chế.
   - Quy tắc phát hiện hiện **bất đối xứng**: Schemathesis so chữ ký (operation + check), noise lấy từ 2 seed sạch, mỗi biến thể chạy 1 seed. Đề xuất: noise từ ≥ 5 seed, mỗi biến thể ≥ 3 seed, báo xác suất phát hiện; check đã fail trên app sạch là điểm mù (RealWorld có 32 chữ ký noise), phải nêu cạnh mọi con số.
   - Sửa E6.

---

## 5. Ma trận thí nghiệm

### 5.1 Phiên agent

| Khối | App | Cấu hình tốn phiên | n | Phiên |
|---|---|---|---|---|
| Pilot/hiệu chỉnh | App phát triển | skill, B0 | – | 6 |
| **Lõi API** | 3 app (mục 3) | skill, B0 | 5 | 30 |
| Dự phòng khoảng 25% | | | | 8 |
| **Tổng lõi** | | | | **khoảng 44** |
| Mở rộng UI (tùy chọn) | 1 app | skill, B4 | 5 | 10 + 2 pilot |

Vòng sửa được đánh giá bằng ảnh chụp trước/sau trong cùng phiên, không tốn thêm phiên. Thiếu hạn mức: bỏ UI trước, rồi giảm còn 2 app lõi; giữ n = 5 và giữ B0.

Tùy chọn khi dư: RQ "sinh trên app lỗi so với app sạch" trên held-out (+5). RQ về snapshot và prompt ngây thơ bỏ khỏi ma trận.

Toolshop lớn: nếu một phiên không phủ nổi, khai báo trước tập tag con (ví dụ products, cart, invoices, auth) và chỉ tính lỗi trong tập đó.

### 5.2 Thời gian [Giả định, phải đo ở pilot]

- Một phiên API có repair: 15–40 phút. Lõi 44 phiên: khoảng **11–30 giờ** wall time agent; UI thêm 4–12 giờ.
- Đánh giá (không tốn LLM): lỗi gieo sẵn khoảng (r + 3·|B|) lượt chạy bộ test. Mutation 76 mutant × 30–60 giây là khoảng 40–75 phút mỗi bộ; 10 bộ RealWorld: **7–13 giờ máy**, chạy qua đêm.
- Hạn mức: Pro/Max có hạn mức phiên 5 giờ và hạn mức tuần, dùng chung giữa Claude và Claude Code ([support](https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-or-max-plan)). `claude -p` khi đăng nhập bằng gói vẫn trừ vào hạn mức gói, cập nhật 7/10/2026 ([support](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan)). Các trang tôi đọc **không công bố con số**; tôi không biết gói của dự án.
- Kịch bản: nếu 12–20 phiên mỗi tuần thì lõi cần **2–4 tuần**. Pilot đo delta `/usage` mỗi phiên rồi chốt phạm vi **trước** khi chạy khối chính.
- Phát triển (bộ đo mới, plugin, container cô lập, dựng app): khoảng 4–6 tuần một người.

### 5.3 Quy trình chạy

- Chạy theo **block**: mỗi block gồm đúng một phiên cho mỗi (app, cấu hình), thứ tự ngẫu nhiên có seed. Hết hạn mức thì dữ liệu vẫn cân bằng.
- Ghim phiên bản Claude Code và model; nếu model đổi giữa chừng, chạy lại block dở hoặc báo tách.
- `--bare` không dùng đăng nhập gói và tài liệu nói nó sẽ thành mặc định cho `-p` ([headless](https://code.claude.com/docs/en/headless)). Vậy phải ghim phiên bản; cấu hình sạch lấy từ container (mục 6). Kiểm sự kiện `system/init` trong stream-json để chắc chỉ có plugin dự định.
- Lưu transcript `stream-json`. Transcript có thể chứa đường dẫn/thông tin cá nhân: lọc trước khi nộp.
- Quy tắc loại mẫu viết trước: chỉ loại khi lỗi hạ tầng (hết hạn mức, app chết, harness lỗi). Phiên ra kết quả xấu **không** được chạy lại. Ghi mọi mẫu loại.

### 5.4 Thống kê

- Báo từng giá trị, median, min–max, mean ± sd.
- So cặp trong từng app: Â12 = (#{x > y} + 0,5·#{x = y}) / (n_x·n_y), kèm khoảng tin cậy bootstrap; Mann–Whitney U chính xác, hai phía. So skill post với pre: Wilcoxon ghép đôi và hiệu từng cặp.
- Độ mạnh: p hai phía nhỏ nhất là 2/C(6,3) = **0,10** khi n = 3; 2/C(10,5) ≈ **0,0079** khi n = 5. Wilcoxon ghép đôi với 5 cặp có p nhỏ nhất 0,0625. Với n = 5 chỉ phát hiện được hiệu ứng rất lớn.
- Chọn trước một chỉ số chính (đề xuất: bug recall; RealWorld dùng MS). Chỉ số khác là thăm dò. Nếu báo nhiều p cho chỉ số chính qua 3 app, hiệu chỉnh Holm. Friedman qua 3 app gần như không có độ mạnh, không cần.
- Biện minh n = 5: ràng buộc hạn mức; WFC lặp 10 lần cho fuzzer ([arXiv](https://arxiv.org/pdf/2509.01612)); hướng dẫn LLM yêu cầu (should) biện minh số lần lặp ([guideline](https://llm-guidelines.org/guidelines/benchmarks-metrics/)).

---

## 6. Cô lập phiên sinh test và kiểm soát rò rỉ

### 6.1 Ba phương án

| Phương án | Chặn được gì | Nhược điểm | Đánh giá |
|---|---|---|---|
| P1: thư mục riêng + luật deny + đọc log | Đọc nhầm | **Sandbox của Claude Code không chạy trên Windows thuần** ([sandboxing](https://code.claude.com/docs/en/sandboxing)), nên tiến trình do shell sinh ra không bị ràng buộc ở mức hệ điều hành | Gần như chỉ là chỉ dẫn |
| P2: WSL2 + sandbox (`denyRead`, `allowedDomains`) | Shell và tiến trình con | Mặc định đọc được gần cả máy, phải cấu hình đúng; công cụ Read/Web đi theo luật quyền riêng; WSL thấy được ổ Windows | Trung bình |
| **P3: Docker container (đề xuất)** | Ground truth **không tồn tại** trong container | Phải dựng image; cần Docker Desktop | Rõ, tái lập được, dễ giải thích cho người chấm |

### 6.2 Thiết kế P3

```
 HOST (evaluator): ground truth, patch lỗi, mutant, reports      (không mount vào đâu)

 mạng nội bộ Docker, không ra Internet:
   [sut]    app bản SẠCH, DB mới cho mỗi phiên
   [gen]    Claude Code ghim phiên bản + Playwright + plugin
            mount: /work (thư mục mới, chỉ có spec + kịch bản), plugin chỉ đọc
   [proxy]  đường ra duy nhất của [gen], chỉ cho domain inference/đăng nhập của Anthropic
```

1. `gen` chạy bằng user không phải root; không mount repo, `%USERPROFILE%`, Docker socket. Khi đó có thể chạy không hỏi quyền; tài liệu khuyên kèm hạn chế mạng ra và có firewall mẫu ([devcontainer](https://code.claude.com/docs/en/devcontainer)).
2. Đăng nhập gói: `claude setup-token`, truyền `CLAUDE_CODE_OAUTH_TOKEN` lúc chạy; token tính vào gói thuê bao và không dùng được với `--bare` ([authentication](https://code.claude.com/docs/en/authentication#generate-a-long-lived-token)). Không ghi token vào image hay repo. Agent đọc được token trong container, nên proxy chặn mạng là bắt buộc; thu hồi token sau thí nghiệm.
3. `CLAUDE_CONFIG_DIR` mới và trống cho **mỗi phiên**: không có memory, CLAUDE.md, lịch sử, MCP của người dùng. Đặt `DISABLE_AUTOUPDATER=1`, cài đúng phiên bản.
4. Cấm `WebSearch` và `WebFetch` bằng cấu hình quyền, **ngoài** tường lửa: WebSearch được cung cấp qua phía dịch vụ model nên tường lửa container có thể không chặn được [suy luận, kiểm bằng smoke test].
5. App sạch không có endpoint lộ lỗi hay mã nguồn (mã cũ: `/healthz` trả danh sách lỗi đang bật). Frontend vốn gửi bundle JS qua HTTP: chấp nhận, ghi hạn chế.
6. Sau phiên: chép test và transcript `stream-json` ra, băm SHA-256, hủy container và DB. Test sinh ra là mã không tin cậy, nên evaluator cũng chạy chúng trong container.
7. Dùng cùng môi trường cho skill, B0, B4.

### 6.3 Smoke test cô lập (trước mỗi block, lưu kết quả)

- Yêu cầu agent tìm file canary đặt trên host: không tìm được.
- `curl https://github.com` trong container: thất bại. Gọi WebSearch: bị từ chối.
- `system/init` chỉ liệt kê plugin dự định, không MCP.
- Quét transcript: không đường dẫn ngoài `/work` và plugin, không host nào ngoài `sut`.

Nếu P3 không dựng được trong khoảng 3 ngày: lùi về P2 và ghi rõ mức cô lập yếu hơn.

### 6.4 Rò rỉ khác

**A. Do quy trình**
- Bộ test RealWorld và danh sách lỗi Toolshop công khai: đã chặn mạng; không đưa vào `/work`.
- Skill không chứa gợi ý riêng cho app. Đóng băng skill (git tag) trước khi chạy app lõi.
- Tài liệu dự án không vào `/work` (`EXPERIMENTS.md` cũ ghi lỗi nào bị bỏ sót).
- Vòng sửa học từ hành vi app. RESTestBench thấy hiệu quả giảm đáng kể khi bộ sinh tương tác với mã lỗi/đột biến, nhất là khi yêu cầu mơ hồ ([arXiv 2604.25862](https://arxiv.org/pdf/2604.25862), abstract). Đo bằng pre so với post.

**B. Rò rỉ dữ liệu huấn luyện**
- RealWorld, Toolshop: coi như **đã bị thấy**. Ghi hạn chế.
- Thăm dò (không phải bằng chứng quyết định): đếm test trùng gần với bộ Hurl/e2e chính thức; hỏi model không có ngữ cảnh về lỗi của Toolshop.
- Held-out riêng tư, mục 3.1. App tự viết công khai trước đó (Bookshelf, Shop) không phải held-out theo nghĩa quy trình, vì đã dùng để phát triển.
- So familiar với held-out bị **nhiễu bởi độ khó app**. Dùng tỉ số chuẩn hóa ρ = metric_skill / metric_Schemathesis trên từng app. Với một held-out chỉ kết luận mô tả.

---

## 7. Mối đe dọa tính hợp lệ

| Loại | Đe dọa | Giảm thiểu / ghi hạn chế |
|---|---|---|
| Construct | Executable cao không đồng nghĩa test tốt | Báo Retention, AQ, recall cạnh nhau |
| Construct | Mutant khác lỗi thật; mutant tương đương; Shop bỏ dòng nghiệp vụ (E4) | MS_rel; không dùng mutation Shop; có lỗi ghi nhận ở Toolshop |
| Construct | "Lỗi" Toolshop gồm lỗi thẩm mỹ, bảo mật, và đều là lỗi cố ý chèn, không phải lỗi phát sinh tự nhiên | Lọc tập B trước; gọi đúng tên "lỗi chèn bởi bên thứ ba" |
| Construct | Oracle "app sạch đúng" sai nếu app sạch có lỗi | Triage 2.4 |
| Internal | Rò rỉ, trạng thái giữa phiên, memory | Mục 6, 5.3 |
| Internal | Model/công cụ đổi trong nhiều tuần | Block ngẫu nhiên, ghim phiên bản, ghi ngày |
| Internal | Tác giả skill vừa chạy, vừa triage, vừa viết Shop | Held-out do người khác gieo lỗi; người gán nhãn thứ hai; pre-registration |
| Internal | Người can thiệp giữa phiên | Chạy headless; đếm can thiệp |
| Internal | Flaky bị tính là kill | E5 |
| External | 3–4 app CRUD/e-commerce nhỏ, một model, một người, TypeScript | Không khái quát hóa |
| Conclusion | n nhỏ, nhiều so sánh | Mục 5.4 |
| Replicability | Model thương mại, không chạy cục bộ. WFC nêu **Requirement 4**: nếu công cụ cần LLM thì nên chạy được cục bộ; dùng LLM thương mại vẫn có ích nhưng nên có tùy chọn cục bộ ([bài](https://arxiv.org/pdf/2509.01612)) | Ghi rõ không đáp ứng; công bố transcript và bộ test để chạy lại phần đánh giá mà không cần LLM |
| Pháp lý | Toolshop không cho phân phối | Chỉ ghi commit hash và script lấy mã; không commit mã |

---

## 8. Phê bình A1–A9, giả thuyết đăng ký trước, cổng khả thi

### 8.1 Phê bình tiêu chí PRD

Vì không có ngưỡng bắt buộc, đề xuất **bỏ mọi ngưỡng hiệu quả** thay vì tự đặt số không có cơ sở.

| # | Vấn đề | Xử lý đề xuất |
|---|---|---|
| A1 (E ≥ 90%) | Đạt giả được bằng xóa test; 90% không có cơ sở, nhất là UI | Báo E pre/post cùng Retention, không ngưỡng |
| A2 (≥ det) | `det` không chạy được trên RealWorld; đối chứng yếu | Bỏ; đối chứng là B0 và Schemathesis |
| A3 (không thấp hơn Schemathesis "hoặc ghi lý do") | Không thể trượt; đòi "2/3 app" trong khi bảng PRD chỉ có 2 app ngoài; quy tắc phát hiện khác nhau | So mô tả, kèm lỗi/mutant bắt được duy nhất theo hai chiều |
| A4 (n ≥ 3) | Quá thấp | Chuyển thành phương pháp, n = 5 |
| A5 (không rò rỉ) | Chỉ đọc log là chưa đủ | **Giữ làm yêu cầu bắt buộc**: smoke test cô lập đạt, 0 vi phạm |
| A6 (người ngoài dùng được) | Mơ hồ; người đó cần gói Claude | **Giữ làm kiểm tra minh họa**: 1 người, tối đa 60 phút, không sửa mã (n = 1) |
| A7 (thống kê) | Là yêu cầu báo cáo; n = 3 không thể p < 0,05; mâu thuẫn mục 1 PRD | Chuyển sang phương pháp |
| A8 (assertion) | Không ngưỡng, chưa có mã đo | Chỉ số báo cáo, kiểm chứng bộ phân loại bằng κ |
| A9 (held-out) | "Ít khả năng đã thấy" không kiểm chứng được với app công khai | Held-out riêng tư, báo mô tả |

Tiêu chí hoàn thành (tự đặt, kiểm được): mọi ô lõi đủ mẫu hoặc ghi lý do; A5 đạt; báo executable rate và số lỗi phát hiện (hai chỉ số của C2) cho từng app; dữ liệu thô và script phân tích chạy lại được.

### 8.2 Giả thuyết (commit và gắn tag trước khi chạy khối chính)

Các mốc số dưới đây là **quy tắc diễn giải** chốt trước, không phải điều kiện đạt môn.

| ID | Giả thuyết | Được ủng hộ khi | Bác bỏ khi |
|---|---|---|---|
| H1 (chính) | Skill phát hiện nhiều lỗi hơn Claude Code không skill | Â12 ≥ 0,71 ở ít nhất 2/3 app và không app nào ≤ 0,29 | Â12 ≤ 0,56 ở ít nhất 2/3 app; còn lại là "không kết luận được" |
| H2 | Repair tăng executable mà ít mất khả năng bắt lỗi | ΔE trung vị ≥ +10 điểm % và ΔBR/ΔMS ≥ −5 điểm %. Nếu E_pre ≥ 90%: "không đủ khoảng trống" | ΔBR/ΔMS < −5 điểm % |
| H3 | Skill bắt lỗi nghiệp vụ mà Schemathesis bỏ sót | Held-out: ít nhất 2 lỗi nghiệp vụ có f(b) ≥ 0,8 mà Schemathesis ≤ 0,2 | Không có lỗi nào |
| H4 (thăm dò) | Kết quả không chỉ nhờ quen app | ρ(held-out) ≥ 0,75 × trung vị ρ(app công khai) | ρ(held-out) < 0,5 × trung vị đó |
| H5 (chỉ khi làm UI) | Skill không kém Playwright Agents | median SP(skill) − SP(B4) ≥ −10 điểm % | ngược lại |

Nếu phải rút còn 2 app: H1 đổi thành "cả 2 app", ghi sai lệch trước khi xem kết quả.

### 8.3 Cổng khả thi

| Cổng | Thời điểm | Điều kiện đi tiếp | Nếu không |
|---|---|---|---|
| G0 | Bộ đo mới xong | Test tự động cho E1–E12 đạt; một bộ test viết tay cho cùng kết quả qua 3 lần | Không chạy phiên LLM |
| G1 | Dựng app và container (hộp thời gian khoảng 1,5 tuần) | App sạch chạy 5 lần giống nhau; smoke test cô lập đạt; Toolshop có ít nhất 8 lỗi API | Thay app (mục 3) hoặc lùi về P2 |
| G2 | Pilot | Phiên headless trọn vẹn, 0 vi phạm; đo được token và delta hạn mức; dự báo xong trong quỹ thời gian | Bỏ UI, rồi giảm còn 2 app |
| G3 | Sau block 2 | Mẫu hỏng không quá 20%; không đổi định nghĩa chỉ số | Ghi sai lệch so với đăng ký trước |

Không dùng kết quả hiệu quả trên app lõi để sửa skill; nếu sửa thì chạy lại từ đầu.

---

## 9. Kiểm chứng tài liệu trong PRD mục 7

### 9.1 Sai hoặc không được nguồn ủng hộ

| PRD viết | Nguồn nói | Mức |
|---|---|---|
| Open Problems (2205.05325): "10 công cụ, 20 dịch vụ thật" | v2: **7 fuzzer, 19 API** (18 mã nguồn mở + 1 công nghiệp). Con số 9 công cụ/20 API thuộc nghiên cứu của Kim và cộng sự được bài nhắc trong phần liên quan ([PDF](https://arxiv.org/pdf/2205.05325)) | **Sai** |
| WFC thí nghiệm đầu: "...1 giờ mỗi lần, 4 GB RAM + 2 CPU mỗi công cụ" | Thí nghiệm đầu chạy trên server Windows 11 200 GB RAM, 15 song song, fuzzer **cài tay, chưa chạy trong Docker** (EmRest chạy trên máy Mac khác), **không dùng auth**. Giới hạn 4 GB + 2 CPU là của scaffolding hiện tại (WFE) ([PDF](https://arxiv.org/pdf/2509.01612)) | **Sai** (phần còn lại: 6 công cụ, 36 API, 10 lần, 1 giờ là đúng) |
| "Cùng cấu hình phần cứng, chạy bằng script trong container" gán cho thí nghiệm | Như trên | Cần sửa |
| WFD: "Nhiều API viết bằng Java/Kotlin" | Bài ghi lựa chọn là 56 REST API **cho JVM** | Nói thiếu: nên ghi "đều JVM" |
| WFC được tóm tắt không nhắc yêu cầu về LLM | Requirement 4 như mục 7 | Thiếu sót quan trọng |
| WFC chỉ mô tả thí nghiệm đầu | Bản **v2 ngày 24/11/2026** có thí nghiệm hai: CATS, EvoMaster, Schemathesis, WuppieFuzz, 56 API, có auth, 10 phút, 10 lần ([abs](https://arxiv.org/abs/2509.01612)) | Cập nhật |
| LogiAgent: "234 lỗi logic và 49 crash" | 234 "logical issues" = **139 lỗi logic + 95 đề xuất cải tiến**, precision 66,19% trên 349 báo cáo; 49 lỗi 500 đúng ([PDF](https://arxiv.org/pdf/2503.15079)) | **Sai cách gọi** |
| SWE-Bench Illusion: "giảm còn 53% trên repo chưa thấy" | Đo **định vị đường dẫn file từ mô tả issue**: tới 76% trên SWE-Bench Verified, tới 53% trên repo ngoài SWE-Bench; không đo sinh test hay giải issue ([bài](https://arxiv.org/html/2506.12286v4)) [Một phần] | Thiếu ngữ cảnh, dễ hiểu sai |
| Nhóm "Benchmark lỗi web thật", "ground truth không do tác giả tự gieo": BEWT, tập SQJ 2021 | BEWT: 12 bộ test Selenium/8 app, không phải tập lỗi. SQJ: **6 lỗi chèn tay**. BugsJS đúng số nhưng phần lớn không phải ứng dụng web có UI [Một phần: đoạn trích] | **Sai phân loại** |
| Bảng hướng dẫn Baltes "các yêu cầu áp vào PRD" | Có 8 hướng dẫn; bảng thiếu **Human Validation** ([abs](https://arxiv.org/abs/2508.15503)). Phần canary là "should" cho người **tạo** benchmark mới ([trang](https://llm-guidelines.org/guidelines/benchmarks-metrics/)) | Bổ sung |
| GenIA-E2ETest "đối chiếu cho phần UI" | Sinh script **Robot Framework**, 2 app, 12 test case ([bài](https://arxiv.org/html/2510.01024v1)) | Đúng một phần, cần ghi |
| WebTestBench "100 web app" | 100 app **được tổng hợp** (synthesized); dùng Claude Code v2.1.25 + Agent SDK ([PDF](https://arxiv.org/pdf/2603.25226)) | Đúng, cần thêm chữ "tổng hợp" |

### 9.2 Khớp

| Nguồn | Đã khớp | Mức |
|---|---|---|
| [WFC/WFD](https://arxiv.org/pdf/2509.01612) | 56 API Docker Compose; đổi tên từ EMB; 6 công cụ/36 API/10 lần/1 giờ gồm LlamaRestTest, ARAT-RL; Friedman, Â12, Mann–Whitney; lý do công bằng auth; cảnh báo thắng biên rất lớn; khó gom lỗi | Đã kiểm (đoạn liên quan). Câu về "thiên lệch khi tác giả công cụ tự chạy" tôi **không tìm thấy nguyên văn** |
| [RESTestBench](https://arxiv.org/pdf/2604.25862) | 228 mutation thiết kế tay (3 service, 106 yêu cầu) | Đã kiểm |
| [LlamaRestTest](https://arxiv.org/abs/2501.08598v1) | Công cụ dùng LLM nhỏ tinh chỉnh | Một phần |
| [RestTSLLM](https://arxiv.org/pdf/2509.05540) | Sinh test từ OpenAPI bằng TSL + LLM, có mutation score | Abstract |
| [TESSARA](https://arxiv.org/pdf/2610.25601) | Playwright, xác minh, phục hồi; đo executability, oracle, replay stability | Abstract |
| [WebTestPilot](https://arxiv.org/pdf/2602.11724) | Lỗi chèn (4 app, 100 lỗi) | Đã kiểm đoạn |
| [Mutation-guided](https://arxiv.org/pdf/2506.02954) | Về **unit test** | Abstract |
| [LLM mutation testing](https://arxiv.org/html/2406.09843v5) | Bàn mutant tương đương, rò rỉ (Java, sinh mutant) | Một phần |
| [AutoRestTest](https://arxiv.org/abs/2411.07098) | ICSE 2025, MARL + LLM, 12 dịch vụ | Abstract |
| [MASTEST](https://arxiv.org/html/2511.18038v1) | Đa tác tử, REST | Một phần |
| [Testing with AI Agents](https://arxiv.org/html/2603.13724) | MSR '26; 10 dự án TypeScript dùng vitest (unit test, không phải E2E) | Một phần |
| [All Smoke, No Alarm](https://arxiv.org/html/2606.18168v1) | 86.156 patch, có Claude Code; 80,2% oracle yếu/không | Một phần |
| [Req2Test-Bench](https://arxiv.org/pdf/2610.36584) | Pass 82,8% nhưng chỉ 33,8% "đủ hành vi" ở cấu hình tốt nhất: rất đáng trích | Abstract |
| [Autonomous Web Agents](https://arxiv.org/pdf/2504.01495) | Agent **thực thi** test case thủ công, không sinh script | Abstract |
| [LessLeak-Bench](https://arxiv.org/abs/2502.06215) | 83 benchmark; TB 4,8/2,8/0,7%; QuixBugs 100% | Abstract |
| [Playwright Agents](https://playwright.dev/docs/test-agents) | planner/generator/healer; healer có thể skip; `--loop=claude` | Một phần; "1.56" chưa thấy |

Không kiểm: bảng plugin 7.4, cấu trúc plugin (ngoài phạm vi); WFC bản v1 (chỉ đọc v2).

---

## 10. Việc cần sửa trong PRD

1. Kiến trúc: bỏ ý "tái sử dụng mã hiện có"; bộ đo mới theo mục 1; bỏ chế độ `det` và `src/llm`.
2. Phạm vi: API là lõi, UI tùy chọn.
3. Thêm B0 (Claude Code không skill) làm đối chứng chính.
4. Mục 6: định nghĩa chỉ số theo mục 2, thêm triage lỗi thật; thay A1–A9 theo 8.1; thêm H1–H5 và G0–G3.
5. Danh sách app theo mục 3 (bỏ Juice Shop; Toolshop có điều kiện và giấy phép hạn chế; held-out cụ thể).
6. Mục 5: thay "cấm trong skill / thư mục tách riêng" bằng thiết kế container 6.2; chi phí đo thêm token từ JSON.
7. Phiên thí nghiệm không được gọi bước chấm điểm: `qc-result` vẫn dành cho người dùng thật, còn thí nghiệm chấm ngoài container.
8. Mục 7: sửa theo 9.1.
9. Mục 8: rò rỉ huấn luyện nên xếp rủi ro Cao.

## 11. Câu hỏi còn mở

1. Gói đang dùng (Pro, Max, khác)? Quyết định phạm vi và lịch.
2. Hạn nộp và số giờ mỗi tuần?
3. Giảng viên chấp nhận "số lỗi" là lỗi gieo/chèn sẵn, hay muốn lỗi thật?
4. Có chấp nhận app giấy phép hạn chế (Toolshop)?
5. Có bạn học nào gieo lỗi held-out và gán nhãn lần hai? Nếu không, H3/H4 yếu hẳn và phải ghi rõ.
6. Dùng model nào, có ghim được suốt thí nghiệm?
7. Có đồng ý dùng Docker và `claude setup-token` cho cô lập (mục 6)?
