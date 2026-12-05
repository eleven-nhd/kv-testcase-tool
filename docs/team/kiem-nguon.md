# Kiểm nguồn kỳ vọng bằng máy: lệnh `wiki` và `trace`

Trả lời câu "QC kit có dựa theo wiki để sinh test cho đúng không?". Skill chỉ **dặn**; hai lệnh này **kiểm được phần truy nguồn**, không kiểm được nội dung. Chỉ áp dụng khi config có `inputs.wiki`; không có thì trả `applicable: false`, thoát 0, không ghi gì. Chưa commit.

Phạm vi đã thu hẹp theo Quản lý (nộp 2026-12-06): **không sửa skill, agent, `docs/SPEC.md`**. Skill chưa gọi hai lệnh này; người dùng tự chạy.

## Cách dùng (chạy từ repo, project có thể nằm ngoài repo)

```
node plugin/engine/qc.mjs wiki  --project <thư mục project>
node plugin/engine/qc.mjs trace --project <thư mục project> --pbi 001 [--run <runId>]
```

Mã thoát: 0 sạch, 1 có phát hiện, 2 sai đầu vào. `trace` ghi đè `qc/pbi/<mã>/trace.md`. Cả hai **chỉ báo cáo**: không loại test, không đổi số đo nào.

## `wiki` kiểm gì

Mục dạng `- **XXX-Rnn** [Nhãn] ...` trong mọi `.md` của wiki (bỏ `raw/`, `graphify-out/` và khối ```` ``` ````): mã trùng; mục [Tài liệu] có link vào `raw/`, file có thật, có câu trích «...» và câu trích có trong file đó (chỉ gộp khoảng trắng); link nội bộ gãy.

Kết quả thật trên `bench/vikunja` (2026-12-05, chỉ đọc): thoát 0; 12 trang, 210 mã, 101 mục [Tài liệu], 101/101 câu trích khớp, 0 phát hiện.

## `trace` kiểm gì

- Nguồn kiểm: mỗi `then[].source` của `plan.json`; chú thích `// spec:` ngay trước hoặc cùng dòng của **từng** assertion trong thân test (`tests/`, hoặc `runs/<runId>/original` khi có `--run`).
- Dạng chuẩn: `// spec: PRJ-R05; AC2; projects-create`. Cũng nhận `METHOD /đường-dẫn` và `schema Tên`.
- Đối chiếu: mã trong wiki và nhãn của nó, AC trong `pbi.md`, operationId, đường dẫn, schema trong `inputs.openapi`.

| Phân loại | Nghĩa |
|---|---|
| hợp lệ (truy được) | Mọi tham chiếu tồn tại, có ít nhất một nguồn được phép: mục [Tài liệu], AC hoặc đặc tả |
| thiếu chú thích nguồn | Không có chú thích hoặc `source` rỗng |
| mã không tồn tại | Có ít nhất một mã, AC, operation, đường dẫn hay schema không có |
| chỉ dựa mục không được làm kỳ vọng | Chỉ có [Quan sát], [Chưa rõ] hoặc mục không nhãn |
| chỉ dẫn mã kịch bản / không có mã nào | Chỉ có mã kịch bản, hoặc chỉ có chữ |

Quy tắc [Tài liệu] không nêu trong AC nào của PBI chỉ được liệt kê, chưa tính sai.

`trace.md` có: tổng hợp; AC và quy tắc trong phạm vi chưa được dẫn (bởi plan, bởi assertion, và bởi **test chạy được** nếu đã có lần chạy: `passed` hoặc `assertion_failure` ở lần đầy đủ đầu tiên trên bản đóng băng gốc, lấy chú thích của chính bản đó); bảng từng dòng gồm TC-ID, vị trí, assertion hoặc kỳ vọng, mã đã dẫn, câu quy tắc và câu trích, phân loại, cột "Chấm tay" để trống.

## Không bắt được gì

- **Đúng nội dung.** Dẫn mã có thật nhưng không liên quan, kỳ vọng trái hoặc lỏng hơn nguồn, giá trị chép từ app: vẫn "hợp lệ". Người phải đọc cột câu trích.
- Wiki diễn giải sai câu trích; câu trích đúng chữ nhưng không đủ ý; quy tắc wiki bỏ sót.
- Assertion yếu, hoặc nằm trong hook, hàm phụ ngoài thân test (không được liệt kê). Dòng `expect` không chạy trong test pass vẫn được tính là dẫn tới.
- Mã trạng thái trong `POST /x 400` không được kiểm. YAML chỉ đọc được dạng khối thông thường.
- Một chú thích đặt trên nhiều assertion liên tiếp chỉ tính cho assertion ngay dưới nó.
- Mã quy tắc viết khoảng (`R01..R05`) chỉ đọc mã viết đủ. Anchor trong link không được kiểm.
- "Phủ" chỉ là đã dẫn tới, không chứng minh kiểm đủ các vế của quy tắc.

## Lưu ý khi dùng trong workspace đo

`bench/vikunja/make-workspace.mjs` mặc định bỏ `raw/` (trừ file PBI trỏ tới) và `log.md`, nên chạy `wiki` **trong workspace** sẽ báo thiếu file nguồn và link gãy (suy từ mã script, chưa chạy thử). Chạy `wiki` trên `bench/vikunja` trong repo; `trace` chạy được trên workspace vì câu trích lấy từ trang wiki.

## Kiểm thử

`npm run typecheck` đạt. `npm test` trọn bộ: 127/128, lỗi duy nhất là biểu thức sai trong test mới; sửa xong chỉ chạy lại `test/trace.test.ts` (6/6) sau khi build lại `qc.mjs`. Test mới ở `plugin/engine/test/trace.test.ts`. Chạy thử trên bản chép tạm trong scratchpad với plan và test cố ý sai nguồn: mã bịa, mã [Quan sát], [Chưa rõ], mã kịch bản, operationId sai, thiếu chú thích đều bị phân đúng loại. Số quy tắc trong phạm vi đọc được: PBI 001: 12 AC, 28 quy tắc; 002: 11, 28; 003: 11, 25 (khớp [rq-do-luong.md](rq-do-luong.md)). Chưa chạy trên test do Claude sinh thật.
