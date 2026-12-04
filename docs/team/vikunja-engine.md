# Engine chạy Vikunja, tách số liệu, `score`, workspace đo, skill đọc wiki

Việc W6, W7 (phần config), W13, W15, W16 trên [bảng](board.md). Kiểm trên Windows 11, Node 22.12, Chromium thật. Chưa commit.

## Đã làm

| Phần | Nội dung | File chính |
|---|---|---|
| Config chung | `target.host`, `{dataDir}`, `{root}`, `healthExpect`, `reset.headers`, seed nhiều bước có `save`, `auth` (API, UI), `browser`, `guard.adminPaths`, `variants` | `plugin/engine/src/common.ts`, `server.ts`, `runtime.ts`, `variant.ts` |
| Helper | `seedApp()`, `apiAs()`, `loginApi()`, `loginUi()`, `userOf()`; guard chặn đường dẫn reset, `/test/`, token reset | `playwright.ts`, `guard.ts` |
| Lệnh | `doctor` kiểm seed và đăng nhập; `doctor --variant`; `snapshot --as`, đường dẫn có `{{tên}}` | `doctor.ts`, `snapshot.ts` |
| Tách số liệu | `layers.api`, `layers.ui` (trước và sau sửa), `bugsByLayer`, bảng trong `report.md`; số gộp giữ nguyên | `evaluate.ts`, `report.ts` |
| `score` | Chạy bản gốc và bản cuối trên biến thể, phân loại (a), (c), pass cả hai, pass gốc fail biến thể, flaky, không chạy được | `score.ts` |
| Vikunja | `bench/vikunja/qc/qc.config.json` (seed D1, D2, DP1, DP2, DT1–DT3, DL1; seed qua API v1), `openapi.v2.json` (bản in nhiều dòng của file trong `raw/`) | `bench/vikunja/` |
| Workspace | `node bench/vikunja/make-workspace.mjs <thư mục ngoài repo> --pbi 001` | `bench/vikunja/make-workspace.mjs` |
| Skill | `analyze` đọc wiki theo `index.md`, kỳ vọng chỉ từ [Tài liệu] hoặc đặc tả, dừng khi wiki thiếu module, plan ghi Given/When/Then; `generate` làm từ plan, dùng helper; không đọc `scores/`. Không có wiki thì như cũ | `plugin/skills/**` |

## Đã kiểm

- `npm test`, `npm run typecheck` trong `plugin/engine`; test mới ở `test/project.test.ts` (app giả có đăng nhập và một biến thể sửa lỗi).
- Vikunja 2.7.0, trong workspace tạm ở scratchpad, 3 test API và 3 test giao diện viết tay (không đưa vào `bench/`): `doctor`, `snapshot --as owner`, `freeze`, `run`, sửa, `run`, `report`, `score`. Test cố ý sai ra đúng `assertion_failure`, `element_mismatch`; test gọi thẳng reset bị `rejected`.
- `score` trên Vikunja thật chỉ thử với "biến thể" là chính binary 2.7.0 (`2.7.0-lap`): 0 ứng viên, test sai nằm ở (c).
- Vikunja 2.8.0: chỉ chạy `doctor --variant 2.8.0`: khởi động (health báo đúng phiên bản), reset, 13 bước seed đạt. Không chạy test nào trên 2.8.0.

## Cách dùng

```
node plugin/engine/qc.mjs doctor --project bench/vikunja
node bench/vikunja/make-workspace.mjs D:/qc-ws/s1 --pbi 001
# mở phiên Claude tại workspace: claude --plugin-dir ./plugin
# sau /qc:run-test, từ repo:
node plugin/engine/qc.mjs score --project D:/qc-ws/s1 --pbi 001 --variant 2.8.0 --variant-config bench/vikunja/qc/qc.config.json
```

## Giới hạn, việc cần Quản lý quyết

- Workspace không phải sandbox: phiên có quyền thì vẫn đọc được cả máy. Phải kiểm transcript.
- Bản chép wiki vẫn nhắc "2.8.0" ở `README.md` và `chua-ro.md` (Q-14 còn nêu vài mục tài liệu ghi "from 2.8.0"): phiên sinh test biết có bản đó và vài mục thuộc về nó. Script chỉ liệt kê (`mentions`), không sửa wiki.
- Workspace bỏ `wiki/log.md` và `wiki/raw/` (trừ file PBI trỏ tới); link tới chúng trong wiki sẽ gãy. `--with-raw` để chép cả.
- Config trong workspace chứa mật khẩu và token reset cục bộ; guard chỉ chặn tĩnh (ghép chuỗi lúc chạy vẫn lọt).
- Engine không chặn mạng ngoài khi chạy test (chỉ `snapshot` chặn).
- `score` so theo loại kết quả, không so thông báo lỗi: fail ở bản gốc vì lý do khác với điều biến thể sửa vẫn thành ứng viên. Người dùng phải đọc từng ca, nhất là `element_mismatch` và test đổi thân.
- Hai lượt lặp không loại hết flaky; nên dùng `--repeat 3` trở lên khi lấy số.
- Chạy trên biến thể chỉ chống sửa tay vô ý (hash trong `score.json`); không có lệnh tính lại điểm từ dữ liệu cũ.
- Seed dùng API v1; test sinh từ đặc tả v2. Dữ liệu giống nhau.
- Chưa chạy skill trong phiên Claude thật (không được gọi `claude`). `plugin/agents/*` nằm ngoài phạm vi ghi: `analyze` chép quy tắc wiki vào lời gọi agent, nhưng nên thêm vào chính file agent.
- `.gitattributes` mới đặt `-text` cho `qc/**` ở gốc, chưa cho `bench/vikunja/qc/**` (hash vẫn chuẩn hóa CRLF).
