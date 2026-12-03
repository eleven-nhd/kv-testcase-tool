# BA #2 (System Analyst): hiện trạng, khoảng cách và hợp đồng CLI cho "QC kit"

Repo: `e:\Master\kv-testcase-tool` (commit `eb33e44`). Ngày: 2026-11-26. Đối chiếu với `docs/PRD.md` (nháp v2), `README.md`, `EXPERIMENTS.md`.

**Nhãn kiểm chứng**
- **[ĐỌC]**: xác minh bằng đọc mã.
- **[CHẠY]**: xác minh thêm bằng lệnh chỉ đọc, hoặc chạy bản sao trong scratchpad.
- **[CHƯA]**: suy luận từ hiểu biết về thư viện hoặc công cụ, chưa kiểm chứng. `node_modules` không có trong repo nên không chạy được mã dự án.

Không sửa file nào trong repo, không cài gì.

---

## 0. Tóm tắt điều hành

1. Bộ máy xác định dùng lại được phần lớn, nhưng **toàn bộ giả định `process.cwd()` = gốc repo công cụ** và app nằm ở `benchmarks/<app>/`. Cài làm plugin vào repo khác sẽ không chạy.
2. **Trên máy này (Windows, `core.autocrlf=true`) toán tử mutant `STMT-DEL` bị vô hiệu 100%** [CHẠY]: Bookshelf 11/67, Shop 14/80 mutant trong mẫu seed 1 giống hệt bản gốc, nên không thể bị diệt.
3. **Rò rỉ ground truth không chỉ qua `bugs.json`**: `/healthz` trả danh sách bug đang bật, HTML chứa `window.__BUGS__`, thư mục `.schemathesis/` đã commit, guard bị vượt dễ dàng, test đọc được `BUGS` từ môi trường. Cấm trong `SKILL.md` không đủ.
4. Các chỉ số có chỗ sai hoặc thổi phồng: lỗi locator UI được tính là "chạy được"; test bị guard loại không vào mẫu số; compile rate có nhiều đường ra 100% giả; báo cáo làm tròn trung bình số bug thành số nguyên.
5. PRD thiếu hợp đồng cho: khai báo app trong repo người dùng, phiên và manifest, kiểm tra rò rỉ, đo thời gian và số lượt, A7, A8, ground truth cho app không gieo được lỗi.

---

## 1. Kiến trúc hiện tại và luồng dữ liệu

### 1.1 Các lớp

| Lớp | File | Vai trò |
|---|---|---|
| CLI | `src/cli.ts` | `gen-api`, `gen-ui`, `eval`, `probe-external`, `eval-external`, `report`, `models` (`cli.ts:263-297`) |
| Ingest | `src/ingest/openapi.ts`, `scenario.ts`, `ui-snapshot.ts` | `ApiModel`; `Scenario`; profile app, khởi động app, aria snapshot |
| Generate | `src/generate/*` | Sinh det, sinh LLM, guard, prompt |
| LLM | `src/llm/*` | Gemini, mock, cache |
| Run | `src/run/compile.ts`, `playwright.ts`, `helpers.ts` | tsc, Playwright, fixture auth/base path |
| Repair | `src/repair/loop.ts`, `classify.ts` | Vòng sửa; phân loại |
| Eval | `src/eval/*` | Đánh giá, mutant, Schemathesis, dedupe, báo cáo |

### 1.2 `gen-api`
`cli.ts:55` `loadOpenApi` (dereference `openapi.ts:81`, flatten `:39-63`) → `cli.ts:58` `generateApiTests` (trừ mode llm) → `cli.ts:72` `generateApiTestsLlm`, gọi provider theo nhóm path segment (`api-llm.ts:15-22, 91-107`) → `parseFiles` (`:25-43`) → `guard` (`:63-72`) → `rmSync(outDir)` và ghi file (`cli.ts:82-84`) → `repairLoop` (`cli.ts:92-111`) → `manifest.json` (`cli.ts:128`).

### 1.3 `gen-ui`
`loadScenarios` (`scenario.ts:113-119`; free text cần LLM `:83-110`) → `withApp(captureSnapshots)` (`cli.ts:180-182`, `ui-snapshot.ts:148-174`) → `generateUiTests`, công cụ tự gắn import và reset (`ui-llm.ts:19-38`), guard (`:75`) → repair.

### 1.4 `eval`
`evaluate.ts:47` đọc `benchmarks/<app>/bugs.json` → `:51` profile → `:54` compile check → `:59-61` chạy sạch N lần → `:69` pool = test pass ở mọi lần sạch → `:72-85` mỗi bug một lần chạy với `BUGS=<id>` → `:89-96` mutant → `:152` `reports/<stamp>_<label>/summary.json`.

`runPlaywright` (`playwright.ts:52-93`): `startPlan` → truyền `SERVER_CMD/CWD/ENV`, `HEALTH_PATH`, `APP_BASE`, `APP_AUTH` qua env → spawn Playwright CLI với `playwright.config.ts` → đọc JSON report → `walk`.

Lưu ý: **cổng khi chạy test là `BENCH_PORT` hoặc 3100** (`playwright.ts:65`, `playwright.config.ts:3`), còn snapshot, startable và Schemathesis dùng `profile.start.port` = 3199 (`ui-snapshot.ts:119`). `start.port` bị bỏ qua khi chạy test. [ĐỌC]

---

## 2. Tái sử dụng và không dùng trong luồng plugin

| File / hàm | Trạng thái | Việc cần làm |
|---|---|---|
| `ingest/openapi.ts` | Dùng lại | Chống `$ref` vòng; giữ header param, securitySchemes, `requestBody.required`, content-type khác JSON |
| `ingest/scenario.ts` `parseGherkin` | Dùng lại | Sửa `Rule:`, DataTable, DocString |
| `ingest/scenario.ts` `parseNaturalLanguage` | Bỏ | Claude chuẩn hóa; cần schema `scenarios.json` và lệnh validate |
| `ingest/ui-snapshot.ts` `startPlan`, `withApp`, `captureSnapshots` | Dùng lại, sửa | Bỏ `root = cwd`; hỗ trợ app đang chạy sẵn, `apiBase`, auth, nhiều trang |
| `run/compile.ts` | Dùng lại, **phải sửa** | Mục 7 |
| `run/playwright.ts` | Dùng lại, sửa | Xử lý `report.errors`, exit status, report cũ |
| `run/helpers.ts` | Dùng lại | Phải đóng gói theo thư mục phiên (mục 5.3) |
| `repair/classify.ts` | Dùng lại, sửa | Thêm lớp lỗi locator, lỗi setup |
| `repair/loop.ts` | **Không dùng được nguyên trạng** (phụ thuộc `LlmProvider`, `:3, :31, :82`) | Tách phần "compile + run + gom problems" (`:50-75`) thành lệnh `run`; trần vòng do CLI đếm trong manifest |
| `generate/api-llm.ts` `guard` | Dùng lại, **viết lại bằng AST** | Tách sang `src/guard/`; `parseFiles`, `generateApiTestsLlm` bỏ |
| `generate/api-llm.ts` `groupOperations` | Dùng lại | Đưa vào output `ingest` |
| `generate/prompts/*` | Không chạy; nội dung là nguồn cho `SKILL.md` | `rules23`, quy tắc 4-8, quy tắc UI 1-7, quy tắc sửa |
| `generate/ui-llm.ts` `harness`, `ensureHarness`, `uiFileName` | Dùng lại | Cần lệnh áp dụng, hoặc fixture reset tự động |
| `generate/ui-llm.ts` `generateUiTests` | Bỏ | |
| `generate/api-deterministic.ts`, `schema-values.ts` | Dùng lại (baseline) | Import helper `test`; xử lý PATCH, path param khác `id` |
| `llm/*` | Không dùng | |
| `eval/evaluate.ts`, `report.ts`, `dedupe.ts` | Dùng lại, sửa | Đường dẫn ground truth, A7/A8, thời gian |
| `eval/mutate.ts`, `mutation-runner.ts` | Dùng lại, sửa | CRLF, đặc thù Bookshelf, an toàn khi sửa tại chỗ |
| `eval/external.ts` | Dùng lại, sửa | Đường dẫn Windows cứng, `<no report>` |
| `scripts/exp.sh` | Không thuộc luồng plugin (thuần Gemini) | Thay bằng runner phiên (`session`) |
| `cli.ts` lệnh `gen-api --mode llm/hybrid`, `gen-ui`, `models` | Không dùng | Tách entrypoint để CLI plugin không import `llm/*` |

---

## 3. Chỗ phụ thuộc và giả định cần gỡ

### 3.1 Gắn với Gemini / provider
- `cli.ts:8-9` import provider và `listGeminiModels`; `:19` tự nạp `.env`; `:33` mặc định `--provider gemini`; `:68-121`, `:162`, `:171`, `:186`, `:257-261`.
- `llm/index.ts:15-20` đòi `GEMINI_API_KEY`, `GEMINI_MODEL`.
- `ingest/scenario.ts:5, 83-97, 117`: ingest **không** thuần xác định.
- `repair/loop.ts` toàn bộ vòng lặp.
- `report.ts:44, 56, 70`: cột "LLM tokens", `repair` theo `IterationStat`.
- `exp.sh:23, 32-35`: `incomplete` theo quota.
- `package.json:15-18`: các script `eval:llm|hybrid|ui*` cần key.

### 3.2 Hardcode bookshelf
- `cli.ts:62, 109-110`: app mặc định `bookshelf`. Với `--spec shop` mà quên `--app`, vòng sửa **chạy server Bookshelf**. [ĐỌC]
- `playwright.config.ts:19`: server mặc định là Bookshelf.
- `mutate.ts:72`: `STMT-DEL` chỉ khớp `books\.(push|splice)`, nên `products.push`, `orders.push`, `products.splice` của Shop không bị đột biến. [ĐỌC]
- `mutate.ts:87-89`: cần marker `// ---- API ----` và `const isMain`.
- `mutate.ts:24, 60`: đổi status theo kiểu Express; `:144-151` theo `HttpException`; `listTs` chỉ `.ts` (`:158`). App JS, Java, Python không có mutant.
- `mock.ts`: spec viết tay cho Bookshelf.
- `exp.sh:14-15, 98-103`; `package.json:9, 13`.

### 3.3 Giả định công cụ nằm trong repo
| Vị trí | Giả định |
|---|---|
| `compile.ts:4, 9-10` | `cwd/node_modules/typescript`, `cwd/tsconfig.json` |
| `playwright.ts:29, 62, 76-77` | `cwd/node_modules/@playwright/test`, config ở cwd |
| `ui-snapshot.ts:71, 93-96` | `cwd/node_modules/tsx`; profile ở `cwd/benchmarks/<app>/app.json` |
| `evaluate.ts:10, 44, 47` | `reports/`, `benchmarks/<app>/bugs.json` |
| `external.ts:49, 82` | `tools/venv-schemathesis/Scripts/st.exe`, spec ở `benchmarks/<app>/openapi.yaml` |
| `mutation-runner.ts:63` | ghi `benchmarks/<app>/.mutants` |
| `report.ts:4`, `cache.ts:24` | `cwd/reports`, `cwd/.cache` |
| `api-deterministic.ts:41-44` | helper ở `cwd/src/run/helpers.ts` |
| `tsconfig.json:14` | chỉ kiểm `src, benchmarks, tests, generated` |
| `package.json` | không có `bin`; `tsx`, `@playwright/test`, `typescript` nằm ở devDependencies dù cần lúc chạy; `esbuild` (`mutate.ts:142`) chỉ là phụ thuộc bắc cầu |

### 3.4 Khi cài vào repo dự án khác
- Gọi từ repo người dùng: `root` trỏ vào repo họ, không tìm thấy tsc, Playwright, profile. Gọi từ thư mục plugin (`cd`): đọc/ghi vào cache plugin, mất khi cập nhật. [ĐỌC]
- `path.relative` giữa hai ổ đĩa trên Windows trả đường dẫn tuyệt đối `D:/...`; `api-deterministic.ts:43` thành `'./D:/...'`, **import hỏng**. [ĐỌC]
- Test ở repo người dùng import `@playwright/test` từ node_modules của họ, helper trong plugin import bản của plugin: Playwright thường báo "requiring @playwright/test second time", hoặc không resolve được. [CHƯA]
- `cli.ts:19` nạp `.env` của repo người dùng và `playwright.ts:79` truyền toàn bộ env (kể cả secret) cho test sinh ra. [ĐỌC]
- Plugin cần bước cài phụ thuộc (ví dụ hook SessionStart cài vào `${CLAUDE_PLUGIN_DATA}`), gọi qua `${CLAUDE_PLUGIN_ROOT}`. Cần đối chiếu tài liệu Claude Code. [CHƯA]
- Nếu đóng gói cả repo làm plugin thì `bugs.json`, mã server, `.schemathesis/`, `EXPERIMENTS.md` đi theo vào máy người dùng. Cần tách `plugin/` khỏi `benchmarks/`.

---

## 4. Tương thích Windows

| # | Vấn đề | Mức | Nhãn |
|---|---|---|---|
| W1 | `STMT-DEL` no-op với CRLF: `mutate.ts:72` dùng `l.replace(/\S.*$/, ...)`, `.` không khớp `\r`, `generateMutants` tách bằng `'\n'` (`:86`). Mutant bằng bản gốc, luôn "sống". Đã chạy bản sao bộ sinh: CRLF cho 11/67 (Bookshelf), 14/80 (Shop) mutant trùng gốc; LF cho 0. Số 91,3% (73/80) của Shop hybrid không thể đạt với CRLF (tối đa 66/80), nên kết quả cũ chạy trên bản LF và **không tái lập được trên máy này** | Rất cao | [CHẠY] |
| W2 | Không có `.gitattributes`, `core.autocrlf=true`, mọi file làm việc là CRLF | Cao | [CHẠY] |
| W3 | Node cài là v22.12.0, nhưng `@apidevtools/swagger-parser` 13.1.0 và `json-schema-ref-parser` yêu cầu `>=22.19.0` (package-lock). README chỉ nói cần `loadEnvFile` | Cao (M0) | [CHẠY] phiên bản; hỏng lúc chạy hay chỉ cảnh báo: [CHƯA] |
| W4 | `compile.ts:13-15` tách `'\n'`, regex kết thúc `(.*)$`. Nếu tsc 7 in CRLF thì không dòng nào khớp, compile rate luôn 100% | Cao nếu đúng | [CHƯA] (cần chạy thử với file lỗi) |
| W5 | `compile.ts:15` so tiền tố đường dẫn phân biệt hoa thường; `--tests Generated\x` cho 100% giả | Trung bình | [ĐỌC] |
| W6 | `external.ts:49` cứng `Scripts/st.exe`; không chạy trên Linux/macOS | Trung bình | [ĐỌC] |
| W7 | `child.kill()` (`ui-snapshot.ts:133`) và timeout `spawnSync` (`playwright.ts:87`) chỉ giết tiến trình cha; Nitro dev có thể để lại tiến trình con giữ cổng. `withApp` không chờ tiến trình thoát và không kiểm tra cổng trống, nên có thể đo nhầm server cũ | Trung bình | [ĐỌC] phần thiếu kiểm tra; hành vi Nitro [CHƯA] |
| W8 | `exp.sh` cần Git Bash. `bash -n` qua trên Git Bash 5.2 dù CRLF; trên WSL/Linux nhiều khả năng lỗi `\r` | Thấp | [CHẠY] / [CHƯA] |
| W9 | `playwright.ts:68` tự bọc ngoặc kép, không escape; đường dẫn có `"`/`%` sẽ hỏng | Thấp | [ĐỌC] |

---

## 5. Khoảng cách và hợp đồng CLI đề xuất

### 5.1 Bảng khoảng cách
| Nhu cầu PRD | Hiện có | Thiếu |
|---|---|---|
| `ingest` | `loadOpenApi`, `parseGherkin`, `captureSnapshots` | Lệnh, JSON ổn định, che ground truth, chống vòng `$ref` |
| `guard` | regex 6 luật | AST; cấm `skip/fixme/only`; phát hiện làm yếu assertion (cần so với bản trước) |
| `run` | `tscErrors` + `runPlaywright` + `classify` | Lệnh, lỗi load, trần vòng, lịch sử |
| App đang chạy sẵn (PRD §2) | Không: `reuseExistingServer:false`, harness bắt buộc tự khởi động (`playwright.config.ts:23`, `ui-snapshot.ts:51-52`) | Chế độ `external` |
| App mới (A6) | Phải đặt trong `benchmarks/` | `qc init`, cấu hình ở repo người dùng |
| Phiên, manifest, A5 | Không | `session`, `audit` |
| Thời gian, số lượt | Chỉ `durationMs` từng test, không tổng hợp | Ghi trong manifest |
| A7 (Â12, Mann-Whitney), A8 (chất lượng assertion), từng giá trị (A4) | Không | `report` mở rộng, analyzer AST |
| Juice Shop "lỗi đã biết" | `evaluate` chỉ đếm bug bật/tắt được qua `BUGS` | Kiểu ground truth khác (ánh xạ thủ công test thất bại ↔ bug) |
| Skill chỉ ghi `generated/`, `reports/` | eval còn ghi `.mutants`, `test-results/`, sửa `external/` | Chuyển vào `reports/<id>/work/` hoặc ghi ngoại lệ |

### 5.2 Quy ước chung
- Gọi: `node "${CLAUDE_PLUGIN_ROOT}/dist/qc.mjs" <lệnh>` (biên dịch sẵn, không cần tsx).
- Hai gốc tách biệt: `--project <dir>` (mặc định cwd, dữ liệu người dùng) và gốc engine (từ `import.meta.url`, chỉ đọc).
- stdout: **đúng một object JSON**; log ra stderr. `--out <file>` ghi thêm ra file. Đường dẫn trong JSON dùng `/`, tương đối so với project.
- Phong bì: `{ "schema": "qc.<lệnh>/1", "ok": bool, "exitCode": n, "data": {...}, "errors": [{"code","message","file?","line?"}], "warnings": [] }`
- Không rmSync thư mục không có marker `.qc-session`; từ chối `--out` là gốc project, thư mục cha, hoặc ngoài `generated/`, `reports/`.

| Exit | Nghĩa |
|---|---|
| 0 | Hoàn tất, không có phát hiện xấu |
| 1 | Hoàn tất, có phát hiện (file bị guard loại, test fail, lỗi compile, audit vi phạm) |
| 2 | Sai tham số hoặc cấu hình, input không hợp lệ |
| 3 | Môi trường (thiếu deps/Chromium, app không lên, cổng bận, không đăng ký được user) |
| 4 | Lỗi nội bộ |
| 5 | Vượt giới hạn quy trình (hết số vòng sửa, phiên đã đóng, file bị sửa sau khi đóng băng) |

### 5.3 Bố cục thư mục (trong repo người dùng)
```
qc/qc.config.json                 # commit được
qc/apps/<app>.json                # profile, KHÔNG chứa ground truth
generated/<sessionId>/            # sessionId = <app>-<config>-<nnn>
  .qc-session
  manifest.json
  ingest.json
  plan.md
  tests/*.spec.ts                 # chỉ thư mục này được guard, run, eval
  _qc/helpers.ts, tsconfig.json, playwright.config.mjs   # engine sinh, agent không sửa
  history/iter-<n>/*.spec.ts      # bản chụp trước mỗi vòng
reports/<sessionId>/
  run-<n>/{run.json,pw.json,artifacts/}
  eval-<stamp>/{summary.json,...}
  session/{transcript.jsonl,audit.json}
reports/comparison.{md,csv}
<ground-truth-dir>/<app>/bugs.json   # NGOÀI project sinh test; chỉ truyền cho eval
```
`_qc/` giải quyết import helper: `import { test, expect, expectSchema } from '../_qc/helpers'`; `@playwright/test` resolve một bản duy nhất (đặt rõ chiến lược: project cài, `qc doctor` kiểm tra).

### 5.4 Profile app `qc/apps/<app>.json`
```json
{
  "schema": "qc.app/1", "name": "shop",
  "spec": "openapi.yaml", "scenarios": ["scenarios/"],
  "target": { "mode": "managed", "command": ["node","server.js"], "cwd": ".", "env": {"PORT":"{port}"}, "port": 3199, "health": "/healthz" },
  "apiBase": "", "startUrl": "/",
  "reset": {"method":"POST","path":"/__reset"}, "seed": [], "snapshotPages": ["/"],
  "auth": {"register":{"method":"POST","path":"/users","body":{}},"tokenPath":"user.token","header":"Authorization","prefix":"Token "}
}
```
`target.mode: "external"` dùng `{"baseUrl":"http://localhost:3000"}`: không khởi động, không mutant, không seeded bug; manifest ghi `cleanStateGuaranteed:false`. Chuyển đổi từ `app.json` cũ: `start.script` → `command`; `mutate` và biến thể bug chuyển sang file ground truth.

### 5.5 Các lệnh

**`qc doctor [--app a]`**: Node ≥ 22.19, deps, Chromium, cổng trống, spec parse được. Exit 0/3.

**`qc init --app <name> [--spec f] [--force]`**: tạo config và profile mẫu. Exit 0/2.

**`qc session start --app <a> --config <label> [--max-repair 2] [--model <id>] [--skill-version v]`**: tạo thư mục trống, trả `sessionId`; lỗi 2 nếu đã tồn tại.
**`qc session end --session <id> [--transcript f] [--status complete|incomplete --reason s]`**: đóng băng, băm file test, tính thời lượng và số lượt từ transcript.

**`qc ingest --app <a> [--spec f] [--scenarios p...] [--snapshot] [--session id]`**
```json
{ "schema":"qc.ingest/1","ok":true,"exitCode":0,"data":{
  "spec":{"path":"openapi.yaml","sha256":"..","title":"Shop API","openapi":"3.0.3","basePath":"","needsHarness":false},
  "operations":[{"operationId":"createOrder","method":"post","path":"/orders","group":"orders","summary":"..","description":"..","secured":false,
     "parameters":[{"name":"id","in":"path","required":true,"schema":{}}],
     "requestBody":{"required":true,"contentType":"application/json","schema":{}},
     "responses":{"201":{"description":"..","schema":{}}}}],
  "scenarios":[{"id":"..","title":"..","source":"gherkin","sourceFile":"..","tags":[],"steps":[{"keyword":"When","text":"..","table":null,"docString":null}]}],
  "unparsedScenarios":[{"sourceFile":"x.txt","text":".."}],
  "snapshots":[{"label":"empty","page":"/","yaml":".."}],
  "unsupported":[{"kind":"circular-ref|non-json-body","where":".."}]
},"errors":[],"warnings":[]}
```
Free text trả nguyên văn; Claude viết `scenarios.json` và chạy `qc ingest --validate-scenarios <file>`. Ingest không bao giờ in ground truth, mã nguồn, HTML thô. Exit 0; 2 spec lỗi; 3 app không lên khi `--snapshot`.

**`qc scaffold-det --session <id>`** (baseline det, thay `gen-api --mode det`): trả `{files:[{name,tests}]}`.

**`qc guard --session <id> | --tests <dir> [--against history/iter-<n>]`**
```json
{ "schema":"qc.guard/1","ok":false,"exitCode":1,"data":{
  "files":[{"file":"tests/orders.spec.ts","accepted":false,"tests":12,
    "violations":[{"rule":"no-dynamic-import","severity":"error","line":4,"message":".."}],
    "assertions":{"testsTotal":12,"testsWithValueAssertion":10,"statusOnly":["title.."],"noAssertion":[]}}],
  "accepted":0,"rejected":1,
  "diff":{"removedTests":[],"addedTests":[],"weakened":[{"file":"..","test":"..","before":"toBe(409)","after":"toBeLessThan(500)"}]}
}}
```
Luật (AST, danh sách cho phép): import tĩnh chỉ `@playwright/test` và `../_qc/helpers`; cấm `import()`, `require`, `export from`, `eval`, `Function`, `process`, `globalThis`, truy cập thuộc tính tính toán trên global; cấm `fetch`, URL tuyệt đối hoặc `//host`; cấm `page.evaluate`, `addInitScript`, `route`; cấm đường dẫn `/__*`, health, trừ reset do harness; cấm `test.skip/fixme/only/fail`, `describe.skip/only`; mỗi test ≥ 1 `expect`; tiêu đề duy nhất trong file; cấm `waitForTimeout`; app cần harness thì cấm import `test` từ `@playwright/test`.

**`qc run --session <id> [--phase generate|repair] [--repeats 1] [--timeout-ms n] [--keep-rejected]`**
Chạy guard trước (file bị loại không thực thi), tsc, chạy trên app sạch, tăng `iteration` trong manifest.
```json
{ "schema":"qc.run/1","ok":false,"exitCode":1,"data":{
  "sessionId":"shop-hybrid-001","iteration":1,"maxRepair":2,"repairsLeft":1,
  "infrastructure":{"appStarted":true,"port":3199,"playwrightExit":1,"loadErrors":[]},
  "files":{"total":3,"rejectedByGuard":0,"compileFailed":1,"loadFailed":0},
  "compileErrors":[{"file":"..","line":3,"code":"TS2322","message":".."}],
  "totals":{"declared":30,"reported":30,"passed":25,"assertionFailure":3,"locatorError":1,"scriptError":1,"setupError":0,"timedOut":0,"skipped":0},
  "rates":{"compile":0.67,"executable":0.93,"pass":0.83},
  "tests":[{"id":"orders.spec.ts::describe > title","file":"..","title":"..","line":12,"outcome":"assertion_failure","durationMs":120,"error":"..(cắt 14 dòng)","pageSnapshot":null}],
  "durationMs":8123
}}
```
Exit 0 tất cả pass; 1 có fail/compile; 3 hạ tầng (không được trả "0 test" như thành công); 5 quá số vòng.

**`qc eval --session <id> --ground-truth <dir> [--mutants N --seed S] [--repeats 2] [--confirm-kills 1]`**: chỉ chạy khi phiên đã đóng; kiểm tra hash. Output là `summary.json` hiện tại cộng `declaredTests`, `rejectedFiles`, `timing`, `assertionQuality`, `endpointCoverage`, `groundTruthSha256`, `engineVersion`, `os`, `lineEndings`. Exit 0/2/3/5.

**`qc eval-external --app a --tool schemathesis --tool-path <p> ...`**, **`qc report [--compare labelA labelB]`** (từng giá trị, mean±sd, Â12, Mann-Whitney).

**`qc audit --session <id> --transcript <jsonl> --deny <globs>`**: quét mọi tool call (Read, Grep, Glob, Bash, PowerShell, WebFetch, MCP, subagent) tìm đường dẫn/canary bị cấm trước `session end`. Output `{clean, violations:[{turn,tool,argument,rule}], canaryHits:[]}`. Exit 0/1.

### 5.6 `manifest.json` của phiên agent
```json
{
  "schema":"qc.session/1","sessionId":"shop-hybrid-001","app":"shop","config":"hybrid-repair2","mode":"agent",
  "status":"open|complete|incomplete","incompleteReason":null,
  "agent":{"model":"<id>","claudeCodeVersion":"<v>","pluginVersion":"<v>","pluginCommit":"<sha>","skills":[{"name":"qc-generate","sha256":".."}]},
  "inputs":{"spec":{"path":"..","sha256":".."},"scenarios":[],"snapshot":true,"deterministicBase":true},
  "isolation":{"workspace":"separate-dir|same-repo","enforcement":["hook","deny-rules","sandbox","none"],"auditResult":"clean|violation|not-run","canary":"<id>"},
  "timing":{"startedAt":"..","endedAt":"..","wallMs":0},
  "usage":{"userTurns":0,"assistantTurns":0,"toolCalls":0,"tokensIn":null,"tokensOut":null},
  "maxRepair":2,
  "iterations":[{"n":0,"runReport":"reports/../run-0/run.json","declared":0,"passed":0,"assertionFailure":0,"scriptError":0,"filesWithCompileErrors":0,"filesChanged":[],"testsRemoved":[],"assertionsWeakened":[]}],
  "files":[{"name":"..","origin":"det|agent","sha256":"..","guard":"accepted|rejected","reason":null}],
  "environment":{"os":"win32","node":"v..","playwright":".."}
}
```
CLI ghi mọi trường đo được. Agent chỉ khai `model`, phải đối chiếu với transcript. Để `report.ts` dùng được, ánh xạ `iterations` sang `generation.repair[{passed,llmTests}]` hoặc sửa `report.ts:45, 57`.

---

## 6. Rò rỉ ground truth

### 6.1 Đường rò
| # | Đường | Bằng chứng | Nhãn |
|---|---|---|---|
| L1 | `bugs.json` cùng thư mục với `openapi.yaml`, `app.json`, `scenarios/` mà skill buộc phải đọc | cây thư mục | [ĐỌC] |
| L2 | Mã server có `has('Sx')` kèm chú thích mô tả lỗi | `shop/src/server.ts:44, 68, 92, 100-107, 132, 135, 143, 153` | [ĐỌC] |
| L3 | **`GET /healthz` trả `{bugs:[...]}`**. Một test chỉ cần assert `bugs` rỗng là "phát hiện" mọi lỗi gieo sẵn | `bookshelf/server.ts:46`, `shop/server.ts:31` | [ĐỌC] |
| L4 | `GET /` nhúng `window.__BUGS__`; HTML chứa logic B6, B7 và chú thích. Khám phá app bằng curl/trình duyệt là thấy | `server.ts:35-38`, `index.html:25-26, 43-44, 63` | [ĐỌC] |
| L5 | Tiến trình test nhận `BUGS` trong env | `playwright.ts:82` | [ĐỌC] |
| L6 | **Guard bị vượt**: `await import('fs')` hoặc `'fs/promises'` (regex chỉ bắt `node:fs`, `from 'fs'`, `require(`); `import('node:'+'child_'+'process')`; `process['env']`; `globalThis['process']`; `export * from`; `page.goto('//host')`. Test đọc được `bugs.json` lúc chạy | `api-llm.ts:45-48, 64-66` | [ĐỌC] |
| L7 | **`.schemathesis/` đã commit** (150 file crash, không trong `.gitignore`), chứa request và response tái hiện hành vi của biến thể lỗi (ví dụ `POST /products` body rỗng trả 201) | `git ls-files`, crash `..._b5ed5a1c.json` | [CHẠY] nội dung; nguồn là mutant/bug run là suy luận |
| L8 | Tài liệu nêu lỗi bị sót: `EXPERIMENTS.md:33` (S1, S2, S9, S10, S11), RQ2 (B3); PRD, README nêu ID | | [ĐỌC] |
| L9 | Còn lại trên đĩa sau eval: `benchmarks/<app>/.mutants/` (bản sao server), `reports/**` (`perBug.description`), `test-results/` (snapshot khi chạy bản lỗi) | `mutation-runner.ts:63`, `evaluate.ts:75-85`, `playwright.config.ts:16` | [ĐỌC] |
| L10 | Lịch sử git: `git show HEAD:benchmarks/shop/bugs.json` vượt qua việc cấm đọc file | | [ĐỌC] |
| L11 | Phiên mới cùng thư mục dự án vẫn dùng chung CLAUDE.md và auto-memory; transcript cũ nằm trong `~/.claude/projects/` | | [CHƯA] |
| L12 | Chạy `qc-result` rồi `qc-generate` trong cùng phiên hoặc cho mẫu sau | PRD §5.3 | [ĐỌC] |

### 6.2 Ngăn bằng kỹ thuật (từ mạnh đến yếu)
1. **Tách vật lý:** `qc session start --isolated` tạo thư mục ngoài repo, chỉ chứa spec, scenarios, profile đã lọc. Ground truth và mã server ở nơi không có trong máy ảo/container sinh test; app chạy ngoài, agent chỉ biết `baseUrl`. Đây là cách duy nhất ngăn thật sự.
2. **Sandbox/quyền:** chạy `claude` (headless) trong thư mục cô lập, không auto-memory, giới hạn công cụ, deny rules và hook `PreToolUse` chặn đường dẫn cấm. Hạn chế: lọc chuỗi lệnh Bash/PowerShell vượt được nếu cùng user OS. [CHƯA, cần đối chiếu tài liệu]
3. **Sửa app benchmark:** bỏ `bugs` khỏi `/healthz`; chuyển B6/B7 sang phía server (không nhúng cờ và chú thích vào HTML); không đặt `BUGS` vào env của tiến trình test (chỉ trong `SERVER_ENV`). Đổi app làm số liệu cũ không so trực tiếp được, cần ghi lại.
4. **Guard AST** theo danh sách cho phép, chạy cả trong `run` lẫn `eval` (hiện `eval` không guard); kiểm hash file sau `session end`.
5. **Phát hiện:** canary trong `bugs.json`, mã server, `.mutants`; `qc audit` quét transcript và test.
6. Gỡ `.schemathesis/` khỏi repo (cả lịch sử trong bản dùng để sinh), thêm vào `.gitignore`.

PRD §5.1 và A5 chỉ cấm `bugs.json`, mã server, `reports/`: thiếu L3-L7, L10, L11.

---

## 7. Metric trong `src/eval` so với mô tả

| Metric | Mô tả | Mã thực tế | Kết luận |
|---|---|---|---|
| compile rate | file spec không lỗi tsc | `evaluate.ts:26-30`: tử số trừ **mọi** basename có lỗi, đếm file không đệ quy (file lồng thư mục hoặc `.ts` phụ làm sai, có thể âm). `compile.ts` bỏ qua `r.status`, `r.error`, lỗi không gắn file; tsc không chạy được → 100%. Thư mục ngoài `include` → 100%. `spawnSync` maxBuffer 1 MB có thể cắt output | **Sai ở nhiều đường** [ĐỌC] |
| compile rate (chéo mẫu) | | tsc kiểm cả `generated/`; một lỗi cú pháp ở suite khác có thể làm tsc không báo lỗi kiểu của suite đang đo | [CHƯA] |
| executable rate | "chạy tới assertion" | `classify.ts:14, 20`: mọi lỗi có dòng `expect(` hoặc `Expected:`/`Received:` là assertion. Lỗi web-first do **locator sai** (element not found, strict mode) cũng là "chạy được", trái chú thích `classify.ts:6` ("bad selector = script_error"). Lỗi seed/đăng ký user cũng là assertion | **Thổi phồng, nhất là UI** [ĐỌC regex; định dạng message Playwright CHƯA] |
| mẫu số các tỉ lệ | test sinh ra | `evaluate.ts:98` = test Playwright báo cáo. File bị guard loại, file không load, test bị `only` che đều biến mất; `skipped` thì vẫn tính | **Lệch** so với C2 [ĐỌC] |
| pass / stable / flaky | | pass chỉ lần 0; stable pass mọi lần; flaky = khác trạng thái | Khớp, nên ghi rõ |
| bugs found | test pass sạch bị fail khi bật bug | `killers` (`:35-39`) tính cả timeout, script error, crash; **không chạy lại để xác nhận**, flaky có thể thành "phát hiện". Run không ra test nào → "không phát hiện" im lặng. Chỉ lọc bug theo layer, không lọc test | Gần đúng, rủi ro dương tính giả [ĐỌC] |
| mutation score | killed / valid | Mutant no-op CRLF (W1); stillborn chỉ xét health; cùng cơ chế kill như trên. `sort(() => rnd()-0.5)` (`mutate.ts:107, 200`) lệch và phụ thuộc thuật toán sort của V8, "tái lập theo seed" chỉ đúng cùng engine và cùng ký tự xuống dòng | **Có lỗi** |
| báo cáo | mean ± sd | `report.ts:14, 54`: `cell(..., false)` dùng `toFixed(0)`, nên bugs 5, 6, 6 hiện "6 ± 1" thay vì 5,67 ± 0,58. `bugsTotal` lấy run đầu. Không in từng giá trị. Crash nếu một `summary.json` thiếu `perBug` hoặc hỏng | **Sai** [ĐỌC] |
| dedupe | gom lỗi trùng | Chỉ tính `failureClusters` để hiển thị, không ảnh hưởng số bug | Đúng mô tả file, PRD hiểu quá |
| chi phí, thời gian | PRD §6 | `evaluate.ts` không ghi thời gian, số lượt | **Thiếu** |
| Schemathesis | chữ ký không có ở lần sạch | `external.ts:58`: không có report (timeout 5 phút, crash) sinh chữ ký `<no report>`, được tính là **phát hiện**. `:93` đăng ký thất bại cũng thành chữ ký mới. `tests` là số testcase JUnit. `probeFalsePositives` (`:374-377`) không dùng apiBase/auth, sai với RealWorld | **Lỗi** [ĐỌC] |

---

## 8. Lỗi và điểm yếu khác trong mã

| # | Mức | Lỗi | Vị trí | Nhãn |
|---|---|---|---|---|
| B1 | Rất cao | `--out` bị `rmSync(recursive, force)` không kiểm tra. `--out .` xóa cả project; agent gõ nhầm là mất dữ liệu | `cli.ts:82, 123, 187` | [ĐỌC] |
| B2 | Cao | Mutant tại chỗ chạy `git checkout -- server` trước và sau: **xóa thay đổi chưa commit** của người dùng; không kiểm tra kết quả restore | `mutation-runner.ts:39-41, 58`; `realworld/app.json:22` | [ĐỌC] |
| B3 | Cao | Không xử lý SIGINT: bị ngắt thì `finally` không chạy, nguồn còn mutant đến lần chạy mutation sau | `mutation-runner.ts:45-59` | [ĐỌC] |
| B4 | Cao | Report cũ không bị xóa trước khi spawn; thư mục `reports/_repair/<tên>` dùng lại. Playwright lỗi/timeout thì **đọc kết quả của lần trước**. Exit status bị bỏ qua; không có report → ENOENT | `playwright.ts:76-89`, `cli.ts:91` | [ĐỌC] |
| B5 | Cao | `report.errors` bị bỏ qua: lỗi load (cú pháp, trùng tiêu đề) cho 0 test; vòng sửa thấy không có problem nếu tsc không bắt và dừng như đã xong | `playwright.ts:89-92`, `loop.ts:57-76` | [ĐỌC] (việc một file lỗi chặn cả suite: [CHƯA]) |
| B6 | Cao | Guard không cấm `test.skip/fixme/only`; config không có `forbidOnly`. Vòng sửa cho phép "correct or remove", không đếm test bị xóa hay assertion bị nới | `api-llm.ts:63-72`, `prompts/api-llm.ts:107`, `loop.ts:92-99` | [ĐỌC] |
| B7 | Trung bình | `walk` chỉ thêm tên describe khi `!suite.file`; JSON reporter thường gán `file` cho mọi suite, nên mất tên describe, `id` trùng giữa các describe và `find` lấy bản đầu, sai pool/killers | `playwright.ts:33, 38`; `evaluate.ts:37, 64` | [CHƯA] |
| B8 | Trung bình | Guard dương tính giả: chữ "process." hoặc "require(" trong chuỗi/chú thích loại cả file | `api-llm.ts:46` | [ĐỌC] |
| B9 | Trung bình | `$ref` vòng: `flatten` đệ quy không có tập đã thăm (tràn stack), `JSON.stringify` cũng lỗi | `openapi.ts:39-63` | [ĐỌC] |
| B10 | Trung bình | Gherkin: kịch bản trong `Rule:` bị bỏ im lặng; DataTable/DocString mất; placeholder chỉ ở tên hoặc bảng thì Outline không được mở rộng | `scenario.ts:35-45` | [ĐỌC] |
| B11 | Trung bình | Det: POST có path param và body gửi nguyên chuỗi `{id}`; PATCH trên resource không sinh test; import `test` từ `@playwright/test` nên mất auth/base path; `created[tên_param]` sai khi param không trùng field; echo check fail với field write-only | `api-deterministic.ts:59-65, 78-92, 127-215` | [ĐỌC] |
| B12 | Trung bình | Snapshot: seed không dùng `apiBase`/auth, không kiểm tra response; chỉ một trang `startUrl` | `ui-snapshot.ts:148-170` | [ĐỌC] |
| B13 | Thấp | `npm run eval:llm` thiếu `--repair 2` | `package.json:15` | [ĐỌC] |
| B14 | Thấp | `--tool` được nhận nhưng luôn chạy schemathesis; usage thiếu `eval-external`, `probe-external` | `cli.ts:240, 289-294` | [ĐỌC] |
| B15 | Thấp | `exp.sh`: gen thất bại sớm thì manifest cũ còn lại và suite cũ vẫn được eval | `exp.sh:20, 47-53` | [ĐỌC] |

---

## 9. Khẳng định sai hoặc lệch trong tài liệu

### PRD
| Dòng | Khẳng định | Thực tế |
|---|---|---|
| 22 | Đưa app đang chạy ở cổng 3000 rồi sinh và chạy test | Không hỗ trợ app chạy sẵn; cổng test mặc định 3100 |
| 31, 39 | CLI và `src/ingest` không gọi LLM | `cli.ts` import Gemini; `scenario.ts:83-97` gọi LLM; `repair/loop.ts` cũng phụ thuộc |
| 39-40 | Chỉ `llm/*` và phần provider trong gen-api/gen-ui không dùng | Còn `repair/loop.ts`, prompts, `parseNaturalLanguage`, `generateUiTests`, `models` |
| 44 so với 188 | "chưa kiểm tra" cấu trúc plugin | Dòng 188 nói đã đối chiếu: mâu thuẫn |
| 51 | `qc-result` đầu vào test + tên app | App mới còn cần `benchmarks/<app>/{app.json,bugs.json}` |
| 56, 60 | "bọc" hàm có sẵn; lịch sử "như vòng repair hiện có" | Vòng repair gắn provider; mặc định CLI là 0 vòng (`cli.ts:34`) |
| 61 | Skill chỉ ghi `generated/`, `reports/` | Engine ghi `.mutants`, `test-results/`, sửa `external/` |
| 67, 98, 194 | Cấm đọc `bugs.json`, server, `reports/` là đủ | Mục 6 |
| 82 | Chỉ số giữ như `evaluate.ts`, gồm "thời gian và số lượt" | Không có trong `evaluate.ts` |
| 92 | "ít nhất 2/3 app bên thứ ba" | Bảng chỉ nêu 2 (RealWorld và Juice Shop/app thứ ba) |
| 80 | Juice Shop với danh sách lỗi đã biết | `eval` không tính được nếu không bật/tắt qua `BUGS` |
| 96, 211 | A8 là tiêu chí; M5 chấm A1–A6 | A8 chưa có mã; A7–A9 bị bỏ khỏi M5; thứ tự đánh số lộn |
| 136 | Schemathesis "đã có trong repo" | Không có: `tools/` bị ignore, không có script cài; chỉ có mã gọi và cache `.schemathesis/` |
| 137-138 | Cùng auth qua `app.json`; chạy bằng `exp.sh` trong container | `exp.sh` không chạy det/Schemathesis; không có container; auth của Schemathesis là một user cố định, test sinh ra đăng ký user mỗi test |
| 140 | `dedupe.ts` để loại trùng lỗi | Không ảnh hưởng số bug |
| 144 | Script, cấu hình, kết quả thô nằm trong repo | `reports/*` bị ignore, repo chỉ có `.gitkeep`; số liệu trong `EXPERIMENTS.md` không có dữ liệu thô để kiểm |
| 184 | `guard` cấm skip/only (thiết kế) | Chưa có; cần ghi là việc phải làm |
| M0 | Cài, typecheck, `eval:det` trên Bookshelf và Shop | Không có script `eval:det` cho Shop; Node 22.12 thấp hơn yêu cầu; CRLF |

### README
| Dòng | Lỗi |
|---|---|
| 50 | Yêu cầu Node thiếu mức tối thiểu 22.19 |
| 78-80 | "LLM-only / hybrid kèm vòng sửa 2 lần": `eval:llm` không có repair |
| 86-88, 116-117 | Không nói `exp.sh daily` cần Gemini, RealWorld, bash |
| 39 | RealWorld chỉ nói clone; thiếu cài deps, Prisma, `rw-template.db` |
| 95 | `eval-external` cần Schemathesis ở `tools/venv-schemathesis` nhưng không hướng dẫn cài |
| 45 | "Mutant từ mã server, lấy mẫu theo seed": đúng một phần, xem W1 |

### EXPERIMENTS.md
- Dòng 58: "interrupted run cannot leave a mutated source behind" quá mức (B3).
- Dòng 58: danh sách toán tử RealWorld thiếu ROR, STATUS, STMT-DEL đang có trong `OPS_TS` (`mutate.ts:147-152`).
- Dòng 65: probe "0 chữ ký mới" không bao quát RealWorld.
- Cần kiểm tra lại: kết quả Schemathesis có bị ảnh hưởng bởi `<no report>` không (không có XML trong repo).

---

## 10. Đề xuất thứ tự làm
1. M0: nâng Node ≥ 22.19; thêm `.gitattributes` (`eol=lf`) và sửa regex CRLF; thử compile check bằng file lỗi cố ý.
2. Chặn an toàn: B1, B2, B3, B4, B5.
3. Chốt định nghĩa metric (mẫu số, locator error, xác nhận kill) **trước** khi đo.
4. Tách engine khỏi `benchmarks/` và `llm/`; thêm hai gốc project/engine.
5. `ingest`, `guard` (AST), `run`, `session`, `audit`; sau đó mới viết skill.
6. Bịt L3-L7 trước khi chạy bất kỳ phiên lấy số liệu nào.

## 11. Câu hỏi mở
1. Mẫu số executable rate: test khai báo (gồm file bị guard loại / không load) hay test được báo cáo?
2. Lỗi locator trong assertion web-first tính "chạy được" hay "lỗi script"?
3. Có được sửa app benchmark (healthz, `__BUGS__`) và chấp nhận không so trực tiếp với số cũ?
4. Mức cô lập bắt buộc: container/máy riêng, thư mục riêng + hook, hay chỉ audit?
5. Plugin có cần chạy với app đang chạy sẵn (không reset, không mutant) trong phạm vi bài không?
6. Repo người dùng không phải Node thì engine cài Playwright ở đâu?
7. Có OS nào ngoài Windows phải hỗ trợ (người chấm)?
8. Kết quả cũ (Gemini) có còn dữ liệu thô ở máy khác (đường dẫn `D:/project/...`) để đưa vào repo?
9. App thứ ba "lỗi thật": đếm bug bằng cách nào, ai xác nhận ánh xạ?
