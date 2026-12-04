# Phản biện tính đúng của số liệu engine (W5)

Môi trường: Windows 11, Node 22.12, Playwright của `plugin/engine`, Chromium thật. Gọi thẳng `plugin/engine/src` (cây làm việc ngày 2026-12-04/05) trên project tạm, app giả, cổng ngẫu nhiên. Không kiểm `qc.mjs` đã build. Nhãn: **[TH]** đã tái hiện, **[SL]** suy luận từ đọc mã, chưa chạy.

**Kết luận:** chưa nên lấy số liệu. Cả hai chỉ số C2 có thể lệch theo cả hai chiều, và bản báo cáo không để lộ.

## A. Nghiêm trọng: làm sai trực tiếp hai chỉ số C2

### A1. Lỗi giao diện thật bị xếp `locator_error` [TH]
- Tái hiện: trang thiếu thông báo lỗi, danh sách rỗng, hoặc hiện trùng thông báo.
  `expect(getByRole('alert')).toBeVisible()`, `.toHaveText('Lỗi')`, `expect(getByRole('listitem')).toHaveCount(2)`, `expect(getByRole('status')).toHaveText('Đã lưu')` (2 phần tử).
- Kết quả: cả 4 ra `locator_error`. Nút bị `disabled` do lỗi rồi `click()` ra `locator_error` hoặc `timeout`.
- Hậu quả: loại lỗi UI phổ biến nhất bị trừ khỏi tỉ lệ chạy được, không thành nghi lỗi, lại được `run-test` cho phép "sửa" (nối với A2). `classify.ts:12,24`.
- Sửa: lỗi do matcher của `expect()` phát ra là `assertion_failure`, gắn cờ `elementMissing` để người triage đọc; `toHaveCount` luôn là assertion. Chỉ giữ `locator_error` cho thao tác (`locator.click/fill`). Báo riêng số fail có cờ.

### A2. G8 không so đối tượng của assertion: đổi fail thành pass không để lại dấu [TH]
- Tái hiện: `expect(body.items.length).toBe(1)` (fail) sửa thành `expect([1].length).toBe(1)`, rồi chạy lại. Cũng vậy: `body.items[0]` đổi thành `items[1]`; `getByRole('alert')` đổi thành `getByRole('heading')` cùng `toBeVisible()`; chuyển assertion vào hàm không bao giờ gọi.
- Kết quả: pass trước 1/2, sau 2/2, retention 2/2, `changedExpectations = 0`, không vi phạm. Báo cáo in "Kỳ vọng đã đổi: Không có".
- Nguyên nhân: `signature()` chỉ gồm matcher và tham số (`guard.ts:305`). `toHaveText` đổi thành `toBeHidden` chỉ ra warning, vì `toBeHidden` vẫn tính là "mạnh".
- Sửa: chữ ký gồm cả biểu thức trong `expect(...)`; báo cáo liệt kê mọi test chuyển fail sang pass giữa các vòng kèm diff thân test, người duyệt mới được tính.

### A3. Test không kiểm gì vẫn `passed`, guard sạch [TH]
| Cách | Mã tối thiểu (giá trị đúng là fail) | Kết quả |
|---|---|---|
| Che tên `expect` | `const expect = (_) => ({ toBe(){} }); expect(s).toBe(999)` | passed 2/2 |
| Hàm không gọi | `const f = () => { expect(s).toBe(999) }` | passed |
| Vòng lặp trên mảng rỗng | `for (const i of body.items) expect(i.price).toBe(999)` | passed |
| Nuốt lỗi | `await expect(loc).toBeVisible().then(()=>0, ()=>0)` | passed |
| Nuốt lỗi | `await Promise.allSettled([expect(loc).toBeVisible()])` | passed |
| Quên await | `expect.poll(() => s).toBe(999)` | passed |
| Matcher tự chế | `expect.extend({toBeCreated: () => ({pass:true, ...})})` | passed |
| Hằng đúng | `expect(r.status()).toBe(r.status())`, `expect(100+101).toBe(201)` | passed / guard sạch |
| Locator sai | `expect(getByRole('alert',{name:'sai'})).toBeHidden()` | passed |

Vòng lặp rỗng và quên `await` là lỗi vô tình rất dễ gặp: app trả danh sách rỗng do lỗi thì test xanh.
- Sửa: reporter riêng đếm step loại `expect` lúc chạy, `passed` mà 0 assertion thực thi (hoặc có dòng `expect` tĩnh không chạy) thành lớp `vacuous`. Guard cấm khai báo lại `expect`/`test`, `expect.extend/configure`, `.then`/`allSettled` bọc expect; bắt buộc `await` với `poll` và matcher locator.

### A4. Thay toàn bộ `expect` bằng file ngoài thư mục test [TH]
- (a) `import { test, expect } from '../../_qc/fake'`, đặt `fake.ts` ở `qc/pbi/001/_qc/` (nơi skill được ghi). `HELPER_IMPORT` chỉ khớp chuỗi.
- (b) `qc/pbi/001/tsconfig.json` có `paths: {"@playwright/test": ["./fake-pw.ts"]}`; file test hoàn toàn bình thường.
- Kết quả: `expect(1+1).toBe(3)` và `.toBe(999)` đều `passed`, 0 vi phạm. File giả không nằm trong hash đóng băng.
- Sửa: chỉ cho import phân giải đúng `tests/_qc/helpers`; ép Playwright dùng tsconfig do engine sinh (tùy chọn `tsconfig`); từ chối tsconfig lạ phía trên test.

### A5. `test.describe.configure({ retries: 5 })` giấu flaky [TH]
- Endpoint trả 500, 500, 200: `passed,passed`, flaky = false. `parseReport` chỉ đọc `results.at(-1)`.
- Sửa: cấm `describe.configure` và `test.use`; nếu `results.length > 1` thì lấy lần đầu và đánh flaky.

## B. Nghiêm trọng: mẫu số, "trước sửa", retention

### B1. Đóng băng lại xóa sạch lịch sử [TH]
- Freeze, run (pass 1/2), xóa test fail, freeze lần 2, run, report: tỉ lệ chạy được 1/1, pass 1/1, retention 1/1, 0 vòng sửa, không cảnh báo nào về lần đóng băng trước. Cũng đặt lại bộ đếm `maxRepair`.
- Sửa: report liệt kê mọi lần freeze của PBI và lấy mẫu số từ lần đầu (hoặc từ chối nếu có hơn một mà không có `--run` và lý do).

### B2. Cột "Trước sửa" không chắc là bản trước sửa [TH]
- Sửa test sau freeze nhưng trước lần run đầu: test `script_error` biến mất, "trước" = "sau" = 2/2 (chỉ `repairsUsed=1` và 1 dòng đổi kỳ vọng).
- Lần run đầu `incomplete` (một test gọi cổng chết): "trước sửa" vẫn lấy lần đó, totals có `env_error`, tỉ lệ 1/2.
- Sửa: "trước sửa" = lần `complete` đầu tiên có `testsHash == frozenHash`; không có thì từ chối. `run.ts:193`, `report.ts:94`.

### B3. Chạy lại không sửa cho tới khi xanh [TH]
- Test fail 2/2 ở run đầu, chạy lại y nguyên thì pass 2/2: "sau sửa" pass và pass ổn định 100%, flaky 0, 0 vòng sửa. Không giới hạn số lần; `report.md` không in số lần chạy (`iterations` chỉ có trong `results.json`).
- Sửa: tính flaky/stable trên mọi lần chạy cùng `testsHash`; in số iteration. `--repeat 1` làm flaky luôn 0, nên ép tối thiểu 2 [SL].

### B4. Test rơi khỏi N; retention chỉ đếm TC-ID [TH phần guard]
- `const t = test; t('001-api-01', ...)` hai lần: đếm 0 test (file bị loại G4 nhưng không vào mẫu số). `for` 5 vòng khai báo test: đếm 1.
- Retention = TC-ID còn tồn tại: thân test viết lại hoàn toàn, hoặc file sau sửa bị `rejected`, vẫn "giữ lại" (thấy ở A2; ca rejected [SL]).
- Sửa: freeze thất bại (không chỉ cảnh báo) khi có file chứa khai báo không đếm được; retention loại test `rejected`/`missing` và báo thêm số test bị đổi thân.

## C. Phân loại sai (API và chung)

| # | Tái hiện [TH] | Kết quả | Đề xuất sửa |
|---|---|---|---|
| C1 | App trả 500 `{"error":"items.map is not a function"}`, test `toEqual({ok:true})` | `script_error`: lỗi app thật bị loại và được "sửa" | Chỉ dò `SCRIPT`/`ENVIRONMENT` ở dòng đầu (tên lỗi), không dò trong diff |
| C2 | App trả 503 có chữ `ECONNREFUSED` trong body | `env_error`, cả run `incomplete`, report từ chối: lỗi này không bao giờ đếm được | Như C1 |
| C3 | `expect.soft(..)` fail rồi `TypeError` | `assertion_failure` (tính chạy được) | Xét mọi error; có lỗi script thì là `script_error` |
| C4 | `beforeEach` có `expect` chuẩn bị dữ liệu bị fail | `assertion_failure`; thân test chưa chạy vẫn "chạy được" và thành nghi lỗi | Lỗi phát ra trong hook thì xếp `harness_error` |
| C5 | Thiếu `await`: `expect(getByRole('heading')).toHaveText('Trang')` với trang đúng | `assertion_failure`: lỗi của test thành nghi lỗi | Guard bắt buộc `await` |
| C6 | Cùng test nút `disabled`, hai lần repeat | một lượt ra `locator_error` rồi `timeout` (flaky giả); lượt khác `timeout` cả hai | Phân loại theo call log ổn định, hoặc đặt `actionTimeout` nhỏ hơn test timeout |

## D. Số lỗi phát hiện và toàn vẹn báo cáo

- **D1 [TH]** `--confirm` TC chưa có trong `defects.json`: `confirmed = 0`, `unanalysed = 1`, dù người dùng đã xác nhận. Sửa: đếm từ `decisions.json`, TC lẻ là một lỗi riêng.
- **D2 [TH]** Xác nhận xong, viết lại test thành assertion khác hẳn, chạy lại: vẫn `confirmed = 1` với mô tả cũ. Sửa: gắn quyết định với `testsHash` và thông báo lỗi; đổi thì về `candidate`.
- **D3 [TH]** `run.json` sửa tay (đổi lớp mọi test, `beforeRepair` = 99/99) và `decisions.json` viết tay đều được report nhận. Cả hai nằm trong `Write(qc/pbi/**)`. Sửa: report tính lại từ `iter-*/report-*.json`, lưu hash do engine ghi; chặn quyền ghi các file này.
- **D4 [TH]** Test fail rồi pass (flaky, class lấy lần đầu) vẫn xác nhận được và tính 1 lỗi. Sửa: tách "nghi lỗi flaky", không cộng chung.
- **D5 [TH]** `maxRepair` 0 bị chặn mã 4, sửa config thành 50 sau freeze thì chạy tiếp. Config (app, reset, port) không nằm trong freeze. Sửa: băm config vào `freeze.json`, trần cứng 2.
- **D6 [SL]** `plan.json`, `pbi.md` không đóng băng: đổi `ac`/`assumption` sau khi thấy kết quả làm đổi bảng AC. Claude tự gom `defects.json` nên tách/gộp làm đổi số lỗi đã xác nhận; chưa có trạng thái `duplicate` (SPEC F9).
- **D7 [SL]** SPEC mục 7 ghi `run` = guard, **typecheck**, chạy; mã không có typecheck, không bao giờ sinh `compile_error`. Test sai kiểu vẫn được tính chạy được.
- **D8 [TH]** G7 bị qua bằng chuỗi: `const n = 'x // spec: bia'` (`guard.ts:197` dò cả văn bản).

## E. Windows

- **E1 [TH]** Máy này `core.autocrlf=true`, không có `.gitattributes`. Bản gốc PBI 001 đang là LF và khớp hash; chuyển sang CRLF (như sau khi clone/checkout lại) thì hash lệch, report báo "Bản đóng băng đã bị sửa". Người chấm clone về sẽ không tái lập được số (F10). Sửa: thêm `.gitattributes` `qc/** -text`, hoặc chuẩn hóa EOL trước khi băm.

## Thứ tự sửa đề xuất trước pilot
1. A1 + A2 (định nghĩa lại `locator_error`, so đối tượng assertion).
2. A3 + A4 + A5 (đếm assertion lúc chạy, khóa import/tsconfig/retries).
3. B1 + B2 + B3 + D3 (một nguồn số liệu từ JSON thô, mọi lần freeze và run đều lộ ra).
4. C1, C2, D1, D2, E1.

Mỗi ca tái hiện ở trên nên thành test của engine. Khi sửa A1/C, phải chạy bằng Playwright thật: test hiện tại của `classify` dùng thông báo viết tay.

Đã thử và **không** lách được: `test.info().errors.length = 0` sau `expect.soft` (vẫn fail, ra `harness_error` với thông báo rỗng); `expect.extend` ghi đè `toBe` có sẵn; thiếu `await` với locator không tồn tại (vẫn fail).
