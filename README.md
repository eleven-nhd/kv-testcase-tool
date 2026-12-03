# kv-testcase-tool

Công cụ nghiên cứu (TypeScript) để **tự động sinh test API/UI** từ đặc tả OpenAPI hoặc kịch bản người dùng, rồi **đo xem test sinh ra tốt đến đâu**: có chạy được không, và có phát hiện được lỗi không.

Test sinh ra là file Playwright (`*.spec.ts`). Công cụ so sánh nhiều cách sinh (deterministic, LLM, hybrid) trên các ứng dụng benchmark có lỗi gieo sẵn, kèm đối chứng với Schemathesis.

## Tính năng chính

- **`gen-api`**: sinh test API từ file OpenAPI, có 3 chế độ:
  - `det`: sinh theo schema, không dùng LLM (ví dụ ca biên, kiểm tra status code).
  - `llm`: LLM sinh test theo từng nhóm operation.
  - `hybrid`: kết hợp `det` và `llm`.
- **`gen-ui`**: sinh test UI từ kịch bản Gherkin (`.feature`) hoặc văn bản tự do (`.txt`, `.md`). Test được "neo" vào accessibility snapshot của UI thật. Dùng `--no-snapshot` để tắt (bản đối chứng).
- **Vòng tự sửa (`--repair N`)**: biên dịch và chạy test trên app sạch, đưa lỗi compile và test fail về cho LLM sửa, lặp tối đa N lần.
- **`eval`**: đánh giá bộ test (xem phần Chỉ số).
- **`eval-external`**: chạy Schemathesis làm baseline bên ngoài, cùng ground truth.
- **`report`**: gom `reports/*/summary.json` thành `reports/comparison.md`.

## Cấu trúc thư mục

| Đường dẫn | Vai trò |
|---|---|
| `src/cli.ts` | Điểm vào CLI (`gen-api`, `gen-ui`, `eval`, `eval-external`, `probe-external`, `report`, `models`) |
| `src/ingest/` | Đọc OpenAPI, kịch bản, accessibility snapshot của UI |
| `src/generate/` | Bộ sinh test (deterministic, LLM) và prompt |
| `src/llm/` | Provider LLM (Gemini, mock), có cache trong `.cache/llm` |
| `src/run/` | Biên dịch (tsc), chạy Playwright, helper cho test |
| `src/repair/` | Vòng tự sửa và phân loại kết quả test |
| `src/eval/` | Đánh giá, mutation testing, Schemathesis, gom nhóm lỗi, báo cáo |
| `benchmarks/` | Ứng dụng benchmark: `bookshelf`, `shop`, `realworld` (mỗi app có `app.json`, `bugs.json`, `openapi.yaml`) |
| `scripts/exp.sh` | Chạy hàng loạt thí nghiệm, có thể tiếp tục khi bị ngắt |
| `tests/smoke/` | Smoke test cho app bookshelf |
| `EXPERIMENTS.md` | Kế hoạch thí nghiệm, giả thuyết, kết quả và hạn chế |

## Benchmark

- **bookshelf**: app Express nhỏ gồm API và UI, có 7 lỗi gieo sẵn (B1-B5 cho API, B6-B7 cho UI). Bật lỗi bằng biến môi trường `BUGS=B1,B2,...`.
- **shop**: API có quy tắc nghiệp vụ (đơn hàng, thanh toán, tồn kho), 11 lỗi gieo sẵn.
- **realworld**: app bên thứ ba (Nitro + Prisma). Không có lỗi gieo sẵn, dùng mutant sinh tự động. Cần clone về `external/realworld-nitro`; thư mục này bị git bỏ qua.

## Chỉ số đánh giá

- Tỉ lệ compile, tỉ lệ chạy được (pass hoặc fail assertion trên app sạch), tỉ lệ pass, tỉ lệ pass ổn định, số test flaky.
- **Bugs found**: số lỗi gieo sẵn bị bắt bởi test đã pass trên app sạch. Test fail trên app sạch tính là test sai, không tính là bắt được lỗi.
- **Mutation score**: số mutant bị diệt / số mutant hợp lệ (mutant sinh tự động từ mã nguồn server, lấy mẫu theo `--mutants` và `--seed`).
- Chi phí LLM (token, số lần gọi) và lịch sử vòng sửa, ghi trong `manifest.json` của mỗi lần sinh.

## Cài đặt

Yêu cầu Node.js (có `process.loadEnvFile`, tức bản mới) và npm.

```bash
npm install
npx playwright install chromium
```

Tạo file `.env` (đã nằm trong `.gitignore`) nếu dùng LLM:

```
GEMINI_API_KEY=...
GEMINI_MODEL=...
```

Chạy `npm run models` để xem các model id mà key của bạn dùng được. Dùng `--provider mock` để thử luồng chạy mà không gọi LLM (kết quả không có giá trị nghiên cứu).

## Cách dùng

```bash
# Kiểm tra kiểu
npm run typecheck

# Chạy app bookshelf để xem thử
npm run bench:start

# Sinh test API không dùng LLM, rồi đánh giá
npm run eval:det

# LLM-only / hybrid kèm vòng sửa 2 lần
npm run eval:llm
npm run eval:hybrid

# Test UI có snapshot / không snapshot
npm run eval:ui
npm run eval:ui:nosnap

# Tổng hợp báo cáo -> reports/comparison.md
npm run report
```

Gọi CLI trực tiếp:

```bash
npx tsx src/cli.ts gen-api --spec benchmarks/shop/openapi.yaml --app shop --out generated/shop-hybrid --mode hybrid --repair 2 [--salt s2] [--prompt naive]
npx tsx src/cli.ts eval --app shop --tests generated/shop-hybrid --label hybrid-repair2 --mutants 80 --seed 1
npx tsx src/cli.ts eval-external --app bookshelf --tool schemathesis --checks all --max-examples 100 --mutants 68 --seed 1
```

Các tham số chính:

| Tham số | Ý nghĩa |
|---|---|
| `--mode det\|llm\|hybrid` | Cách sinh test API (mặc định `det`) |
| `--provider gemini\|mock` | Nguồn LLM (mặc định `gemini`) |
| `--repair N` | Số vòng tự sửa |
| `--temperature` | Nhiệt độ LLM (mặc định 0.2) |
| `--salt s` | Tạo mẫu khác nhau cho cùng cấu hình |
| `--no-cache` | Không dùng cache LLM |
| `--prompt structured\|naive` | Prompt có cấu trúc hay prompt đơn giản (đối chứng) |
| `--layer api\|ui` | Tầng cần đánh giá |
| `--repeats` | Số lần chạy trên app sạch để phát hiện flaky (mặc định 2) |
| `--mutants N --seed S` | Số mutant lấy mẫu và seed |

## Chạy hàng loạt thí nghiệm

```bash
bash scripts/exp.sh daily    # chạy các mẫu còn thiếu, có thể tiếp tục
bash scripts/exp.sh status   # xem tiến độ
```

Script này dành cho gói LLM có hạn mức theo ngày. Mẫu đã đánh giá xong sẽ được bỏ qua, lời gọi LLM thành công được cache, và mỗi lần chạy đánh giá tối đa `MAX_PER_RUN` mẫu (mặc định 3).

## Kết quả đầu ra

- `generated/<tên>/`: test sinh ra và `manifest.json` (git bỏ qua).
- `reports/<thời gian>_<label>/`: kết quả từng lần chạy và `summary.json` (git bỏ qua, trừ `.gitkeep`).
- `reports/comparison.md`: bảng so sánh tổng hợp.

## Hạn chế cần lưu ý

- Vòng tự sửa coi app sạch là đúng, nên trên hệ thống có lỗi thật nó có thể "sửa mất" một lỗi thật.
- Baseline deterministic không hỗ trợ sub-resource kiểu action (`POST /orders/{id}/pay`) hoặc chuỗi cần dữ liệu từ resource khác.
- Hai app benchmark do tác giả tự viết nên loại lỗi có thể thiên về những gì công cụ nhắm tới.
- Mỗi cấu hình LLM chỉ chạy n = 3, chỉ nên coi là độ phân tán sơ bộ.

Chi tiết giả thuyết, ma trận cấu hình và các sự cố làm thay đổi kết quả nằm trong [EXPERIMENTS.md](EXPERIMENTS.md).

## Giấy phép

ISC (theo `package.json`).
