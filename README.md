# QC Kit

Plugin Claude Code **sinh test API và test giao diện (Playwright) từ đặc tả OpenAPI hoặc kịch bản người dùng**, theo từng mã PBI, rồi đo tỉ lệ chạy được và liệt kê lỗi phát hiện.

Chạy bằng Claude Code đã đăng nhập trên máy, không cần API key. Claude viết và sửa test; mọi con số do một engine Node xác định (không gọi LLM) tính.

**Trạng thái:** luồng PBI đã chạy thử từ đầu đến cuối cho cả API và giao diện trên app demo. Chưa có lệnh chấm lỗi trên app có đáp án và chưa có số liệu đo chính thức. Việc còn lại: [docs/team/board.md](docs/team/board.md).

## Yêu cầu

- Claude Code (đã đăng nhập), Node 22 trở lên.
- Project được kiểm thử cài `@playwright/test`; test giao diện cần thêm `npx playwright install chromium`.

## Chạy thử trong repo này

```bash
npm install
npx playwright install chromium
claude --plugin-dir ./plugin
```

| Bước | Lệnh trong Claude Code | Việc | Kết quả trong `qc/pbi/<mã>/` |
|---|---|---|---|
| 0 | (bạn viết) | Mô tả và tiêu chí nghiệm thu đánh số `AC1`, `AC2`... | `pbi.md` |
| 1 | `/qc:analyze 001` | Đề xuất spec test và plan, nêu điểm mơ hồ | `spec.md`, `plan.md`, `plan.json` |
| 2 | (bạn duyệt) | Đọc plan, đổi dòng đầu `plan.md` thành `status: approved` | |
| 3 | `/qc:generate 001` | Sinh test theo plan; có thể kèm TC-ID để chỉ sinh vài ca | `tests/` |
| 4 | `/qc:run-test 001` | Đóng băng bộ test, chạy 2 lần, sửa lỗi script có giới hạn, ghi nghi lỗi | `runs/<runId>/` |
| 5 | `/qc:update-result 001` | Lập báo cáo theo từng tiêu chí | `report.md`, `results.json` |

Xác nhận hoặc bác một nghi lỗi:

```
/qc:update-result 001 --confirm 001-api-40
/qc:update-result 001 --reject 001-api-40 "lý do"
```

## Cấu hình project: `qc/qc.config.json`

| Trường | Ý nghĩa |
|---|---|
| `inputs.openapi`, `inputs.scenarios` | Đặc tả và kịch bản |
| `target.command`, `target.port`, `target.env`, `target.health` | Cách engine khởi động app; `{port}` được thay bằng cổng |
| `target.mode: "external"`, `target.baseUrl` | Dùng app đang chạy sẵn (không bảo đảm trạng thái sạch) |
| `reset` | Request đưa dữ liệu về trạng thái sạch |
| `startUrl`, `seed` | Trang cần chụp và dữ liệu mẫu cho lệnh `snapshot` |
| `allowedHosts` | Host duy nhất mà test được gọi |
| `maxRepair` | Số vòng sửa tối đa |

File [qc/qc.config.json](qc/qc.config.json) trong repo trỏ tới app demo Bookshelf.

## Engine

`node plugin/engine/qc.mjs <lệnh> [--pbi <mã>] [--project <thư mục>]`, mỗi lệnh in một object JSON.

| Lệnh | Việc |
|---|---|
| `doctor` | Kiểm Node, cấu hình, Playwright, khởi động và reset app |
| `snapshot` | Chụp cây accessibility của trang để đặt locator |
| `guard` | Kiểm tĩnh file test; `--against` so với bản trước |
| `freeze` | Đóng băng bộ test gốc, là mẫu số của mọi tỉ lệ |
| `run` | Chạy trên app sạch (mặc định 2 lần) và phân loại kết quả |
| `report` | Tính số liệu, áp xác nhận của người dùng |

Mã thoát: 0 sạch, 1 có phát hiện, 2 sai đầu vào, 3 lỗi môi trường, 4 vượt giới hạn quy trình.

Phát triển engine:

```bash
cd plugin/engine
npm install
npm test            # đóng gói qc.mjs rồi chạy test
npm run typecheck
```

## Cách đọc số liệu

- **Tỉ lệ chạy được** = (pass + fail do assertion) ở lần chạy sạch đầu, chia cho số test khai báo trong bản gốc. Test bị guard loại, lỗi nạp file, lỗi locator, lỗi script và test bị xóa vẫn nằm trong mẫu số.
- **Nghi lỗi** là assertion fail. Chỉ thành lỗi khi người dùng xác nhận.
- Test pass không chứng minh tính năng đúng.

## Giới hạn

- `guard` là kiểm tĩnh, không phải sandbox. Chỉ chạy trên môi trường test, vì test sinh ra có thể ghi và xóa dữ liệu.
- Claude được đọc mã của app khi sinh test, nên kỳ vọng có thể bị lệch theo hành vi hiện tại. Skill yêu cầu kỳ vọng lấy từ đặc tả, nhưng đây là quy tắc, không phải cơ chế cưỡng chế.
- App demo Bookshelf có lỗi cài sẵn và chú thích về chúng trong mã, chỉ dùng để thử.

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `plugin/` | Plugin: `skills/`, `agents/`, `engine/` |
| `qc/` | Cấu hình demo và các PBI thử |
| `docs/SPEC.md` | Thiết kế, định nghĩa chỉ số, kế hoạch đo |
| `docs/team/` | Bảng công việc và báo cáo của nhóm |
| `src/`, `benchmarks/`, `scripts/`, `EXPERIMENTS.md` | Bản cũ (sinh test qua Gemini), chỉ để tham khảo |

## Giấy phép

ISC (theo `package.json`).
