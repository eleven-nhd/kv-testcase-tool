# Sửa engine theo phản biện (review-engine.md)

Kiểm trên Windows 11, Node 22.12, Playwright 1.65.2, Chromium thật. `npm test` 113/113 đạt, `npm run typecheck` đạt, `qc.mjs` đã build lại. Chưa commit.

File test: G = `test/guard.test.ts`, P = `test/playwright.test.ts` (Playwright thật), R = `test/report.test.ts` (dữ liệu thô dựng sẵn), E = `test/run.test.ts` (trọn vòng qua `qc.mjs`).

## Từng mục

| Mục | Trạng thái | Cách sửa | Test chứng minh (rút gọn tên) |
|---|---|---|---|
| A1 | Đã sửa | Lớp `element_mismatch`: không tính "chạy được" chặt, là ứng viên nghi lỗi; in cả hai tỉ lệ. `toHaveCount` là assertion; `locator_error` chỉ cho thao tác | P "A1: lỗi của matcher…"; R "số liệu và trạng thái theo AC", "…element_mismatch xác nhận được" |
| A2 | Sửa một phần | Test pass/assertion fail ở lần đầu đổi thân, hook, hàm hoặc hằng dùng chung thì `rejected`. Chữ ký gồm đối tượng assertion; báo cáo liệt kê test không pass → pass | G "A2: …" (4 test); R "A2: test đã fail ở lần đầu…", "A2: test flaky…"; E "A2: sửa test đã pass…" |
| A3 | Sửa một phần | Reporter đếm bước `expect`; 0 expect trong thân hoặc expect fail bị nuốt → `vacuous`. Dòng expect không chạy được liệt kê. Guard chặn khai báo lại, extend/configure, then/catch/allSettled, thiếu await, so với chính nó, hằng | G "A3 …", "quên await…"; P "A3: pass mà không expect nào chạy…", "A3: dòng expect guard đọc được…"; R "A3: …dòng expect không chạy" |
| A4 | Đã sửa | Helper chỉ đúng `tests/_qc/helpers` theo độ sâu; ép `--tsconfig` của engine; từ chối `node_modules`, `package.json`, `tsconfig*` trong `qc/`..`qc/pbi/<mã>/` | G "A4a"; P "A4b" (bỏ cờ thì file giả thay được Playwright); E "D5, B2, A4" |
| A5 | Đã sửa | Cấm `describe.configure`, `test.use`; nhiều result thì lấy lượt đầu, đánh flaky | G "A5 …"; P "A5: có thử lại…" |
| B1 | Đã sửa | Báo cáo liệt kê mọi lần đóng băng, hơn một thì cảnh báo ở đầu | R "B1" |
| B2 | Đã sửa | "Trước sửa" = lần đầy đủ trên đúng `frozenHash`, không có thì từ chối; `run` cũng từ chối bộ đã sửa khi chưa có lần đó | R "B2"; E "D5, B2, A4" |
| B3 | Đã sửa | Flaky/stable trên mọi lần đầy đủ; loại lấy lượt đầu; `--repeat` ≥ 2; in số lần chạy | R "B3, D4", "B3: sửa chú thích…"; E "xóa test khi sửa" |
| B4 | Đã sửa (theo quyết định: gắn cờ, không chặn freeze) | `countReliable=false` và cảnh báo; retention loại `rejected`, `missing`; thêm số test đổi thân | G "B4"; R "B4", "A2: test đã fail…" |
| C1, C2 | Đã sửa | Lỗi matcher nhận theo dòng đầu đề; env/script/action chỉ so dòng đầu; env chỉ khi kết nối bị từ chối, thiếu trình duyệt, `QC_RESET_FAILED` | P "C1, C2" |
| C3, C4 | Đã sửa | Có lỗi script ở bất kỳ error nào → `script_error`; fail trong hook → `harness_error` | P "C3, C4" |
| C5 | Đã sửa | Guard bắt buộc `await` | G "C5" |
| C6 | Đã sửa | `actionTimeout` 10 s < test 30 s | E "C6" |
| D1 | Đã sửa | TC xác nhận chưa gom là một lỗi riêng | R "D1" |
| D2 | Đã sửa | Quyết định gắn hash thân test và thông báo lỗi (bỏ call log) | R "D2" (2 test) |
| D3 | Sửa một phần | Tính lại từ `iter-*`; hash dữ liệu thô trong `run.json`. Không chặn được quyền ghi (xem dưới) | R "D3" |
| D4 | Đã sửa | Nghi lỗi flaky vào `flakySuspects`, không cộng chung | R "B3, D4", "D4: pass ở lượt đầu rồi fail" |
| D5 | Đã sửa | Băm config (đổi thì `run` từ chối), trần `maxRepair` 2; băm `plan.json`, `pbi.md`, đổi thì cảnh báo | R "D5" (2 test); E "D5, B2, A4" |
| D6 | Chưa | Theo quyết định; SPEC mục 7 ghi là chưa có | |
| D7 | Chưa | Theo quyết định; SPEC mục 7 ghi chưa có typecheck | |
| D8 | Đã sửa | G7 chỉ đọc chú thích thật | G "D8" |
| E1 | Đã sửa | Đổi CRLF → LF trước khi băm; `.gitattributes` `qc/** -text` | G "E1"; R "E1" |

## Chỗ chọn khác hoặc thêm so với quyết định

- B3: sau sửa, flaky tính theo **cùng thân test** (gồm hook, khai báo dùng chung) thay vì cùng `testsHash`. Rộng hơn: thêm một dòng trống không xóa được lịch sử.
- A2: so thân bỏ qua khoảng trắng, EOL, và cả chú thích, tiêu đề. G8 loại riêng test đó; các lỗi G8 cũ (xóa test, bớt assertion, nới matcher) vẫn loại cả file.
- `maxRepair` > 2 là lỗi config, không tự hạ. File test chỉ có dòng `expect` không chạy (còn expect khác chạy) vẫn `passed`, chỉ bị liệt kê.

## Lỗ hổng còn lại

1. Locator sai tên với `toBeHidden`/`not.toBeVisible` vẫn pass; matcher yếu (`toBeDefined`) vẫn được tính. Hằng hoặc so với chính nó qua biến trung gian (`const a = s; expect(a).toBe(s)`) không bị chặn.
2. Test `element_mismatch`, `locator_error`, `script_error`… vẫn viết lại được thành assertion khác rồi pass; chỉ có cảnh báo và bảng "không pass → pass". Người đọc bắt buộc phải kiểm bảng đó trước khi tính số.
3. Đổi thân một test **chưa đóng băng** làm mất lịch sử flaky của nó (tốn một vòng sửa). Nếu app bị sửa giữa hai lần chạy, test thành flaky và được mở khóa thân: đổi app thì phải freeze mới.
4. Dấu vân tay thân test không thấy trạng thái dùng chung bị một test khác trong cùng file thay đổi lúc chạy.
5. Toàn vẹn chỉ chống sửa tay vô ý: ai ghi được `qc/pbi/**` có thể tạo lại cả dữ liệu thô lẫn hash, viết `decisions.json` đúng hash, xóa cả thư mục một lần đóng băng, hoặc xóa lần chạy cuối cùng với mục của nó. Skill chỉ **dặn** không sửa. Muốn chắc hơn: commit sau mỗi lần chạy, hoặc chặn quyền ghi bằng cấu hình phiên.
6. Test cố gọi cổng chết cho `env_error`, nên bản đóng băng đó không bao giờ có lần chạy đầy đủ; phải sửa test rồi freeze lại (báo cáo sẽ nêu hai lần đóng băng).
7. Phân loại dựa trên định dạng lỗi của Playwright 1.65.2; chưa thử phiên bản khác. Bản không hiểu `--tsconfig` sẽ báo lỗi môi trường.
8. Guard vẫn chỉ là kiểm tĩnh, không phải sandbox.

## Hệ quả cần Quản lý biết

- Các lần đóng băng cũ trong `qc/pbi/001`, `002` **không lập lại được báo cáo** bằng engine mới (thoát mã 4, "engine cũ"): cần `freeze` và `run` lại. File báo cáo cũ không bị đụng tới, và số trong đó tính theo định nghĩa cũ.
- Guard mới chạy trên test hiện có của PBI 001, 002: không có vi phạm.
