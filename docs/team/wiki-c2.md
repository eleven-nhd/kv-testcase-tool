# Wiki của dự án được test trong đề tài C2

C2: "Sinh test API và test giao diện từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright); đo tỉ lệ chạy được và số lỗi phát hiện."

Trạng thái: **đề xuất thiết kế**. Wiki Vikunja đã viết xong, kịch bản chờ người dùng duyệt (W12). Skill chưa đọc wiki, chưa có lệnh kiểm wiki (W13–W15).

## 1. Vai trò của wiki

| Đầu vào của C2 | Với Vikunja lấy từ | Dùng cho |
|---|---|---|
| Đặc tả OpenAPI | Đặc tả do app 2.7.0 cung cấp (Swagger 2.0) | Test API: đường dẫn, tham số, kiểu dữ liệu |
| Kịch bản người dùng | `bench/vikunja/wiki/kich-ban.md`, viết từ trang tài liệu chính thức | Test giao diện và luồng nghiệp vụ qua API |
| Quy tắc nghiệp vụ | Các trang module trong wiki | Kỳ vọng (assertion) |
| Cách chạy, tài khoản, dữ liệu, màn hình | Wiki | Thao tác và locator |

Kịch bản do Claude viết lại từ tài liệu, nên **người dùng cần duyệt** trước khi dùng làm đầu vào đo.

## 2. Cấu trúc

```
bench/vikunja/wiki/
  index.md       mục lục ngắn: module -> trang
  raw/           trang tài liệu tải nguyên bản, ghi URL và ngày tải
  <trang module> quy tắc có mã (PRJ-R01, TSK-R01), file raw, câu trích nguyên văn
  kich-ban.md    Given/When/Then kèm dữ liệu, dẫn mã quy tắc
  chua-ro.md     điều tài liệu không đề cập
  log.md         chỉ ghi thêm
```

Nhãn nguồn: **[Tài liệu]** được làm kỳ vọng. **[Quan sát]** chỉ để thao tác và đặt locator. **[Chưa rõ]** không được làm kỳ vọng.

## 3. Luồng

```
tài liệu + OpenAPI -> wiki -> /qc:analyze -> plan (người dùng duyệt)
  -> /qc:generate (test API và giao diện) -> /qc:run-test -> /qc:update-result
```

Chuỗi truy vết: **câu trích trong tài liệu -> mã quy tắc -> ca test trong plan -> kết quả chạy -> nghi lỗi**.

## 4. Đo

| Chỉ số | Nguồn | Ghi chú |
|---|---|---|
| Tỉ lệ chạy được | Engine, đã có | Định nghĩa trong SPEC |
| Số lỗi phát hiện | Engine đưa ra nghi lỗi, người dùng xác nhận | Mỗi nghi lỗi kèm mã quy tắc để đối chiếu |
| Độ phủ quy tắc | Đề xuất: số quy tắc [Tài liệu] có ít nhất một test chạy được / số quy tắc trong phạm vi PBI | Cần thêm vào engine. Chỉ cho biết đã chạm tới, không chứng minh kiểm đủ |

## 5. Kiểm tự động (đề xuất, engine, không dùng AI)

- Câu trích của mỗi quy tắc [Tài liệu] có thật trong file `raw/` đã dẫn.
- Mỗi ca trong plan có kỳ vọng dẫn tới mã quy tắc hoặc đặc tả OpenAPI.
- Không link gãy, không trang mồ côi.
- `analyze` dừng nếu wiki thiếu module của PBI.

Kiểm câu trích chỉ chứng minh câu đó tồn tại, không chứng minh quy tắc diễn giải đúng. Phần diễn giải cần người đọc.

## 6. Nguy cơ ảnh hưởng số liệu

| Nguy cơ | Hậu quả | Cách giảm |
|---|---|---|
| Trang tài liệu trên mạng là bản hiện tại, có thể mô tả hành vi mới hơn 2.7.0 | Test fail ở 2.7.0, pass ở 2.8.0 có thể do tính năng mới, không phải lỗi | Tìm bản tài liệu cùng thời với 2.7.0; nếu không có, người dùng đối chiếu từng ứng viên và loại ca do tính năng mới |
| Wiki lấy hành vi quan sát làm chuẩn | Lỗi sẵn có thành "đúng" | Nhãn [Quan sát] không được làm kỳ vọng |
| Người viết wiki đọc changelog hay bản mới | Kỳ vọng được nhắm vào lỗi đã biết | Cấm các nguồn đó khi viết wiki và sinh test |
| Cấu hình có dùng kit và không dùng kit nhận tài liệu khác nhau | Không biết khác biệt đến từ kit hay từ tài liệu | Cả hai nhận cùng đặc tả và cùng `raw/` |

## 7. Chờ người dùng quyết

Có đo thêm cấu hình "kit không có wiki" để biết wiki đóng góp bao nhiêu hay không. Theo ước lượng hiện có (3 PBI × 2 cấu hình × 3 lần, khoảng 18 phiên, cần pilot kiểm lại), thêm một cấu hình là thêm khoảng 9 phiên.
