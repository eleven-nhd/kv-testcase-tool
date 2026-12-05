status: approved
pbi: 001
layer: all

# Plan test PBI 001

56 ca: 45 api, 11 ui. Chi tiết given, when, then và dữ liệu nằm trong `plan.json`.

## Bảng ca

| TC-ID | Lớp | Loại | Tiêu đề | Ưu tiên | Nguồn |
|---|---|---|---|---|---|
| 001-api-01 | api | happy | Người tạo project là owner | P1 | AC1; PRJ-R02 |
| 001-api-02 | api | business-rule | Project mới có bốn view mặc định | P1 | AC1; PRJ-R04, GEN-R04 |
| 001-api-03 | api | business-rule | Project mới có bucket ở view kanban | P2 | AC1; PRJ-R04 |
| 001-api-04 | api | boundary | Title 1 và 250 ký tự được nhận | P2 | AC2; PRJ-R05 |
| 001-api-05 | api | boundary | Tạo với title rỗng hoặc 251 ký tự bị từ chối | P1 | AC2; PRJ-R05, PRJ-R06 |
| 001-api-06 | api | negative | Sửa title thành rỗng hoặc 251 ký tự bị từ chối | P1 | AC2; PRJ-R05, PRJ-R06 |
| 001-api-07 | api | boundary | Identifier rỗng, 10 được nhận; 11 bị từ chối | P2 | AC3; PRJ-R07 |
| 001-api-08 | api | business-rule | Mã task ghép từ identifier và index | P1 | AC3; PRJ-R07 |
| 001-api-09 | api | business-rule | Người khác tạo project trùng identifier: 3007 | P1 | AC3; PRJ-R08, PRJ-R09 |
| 001-api-10 | api | negative | Sửa identifier thành trùng: 3007 | P1 | AC3; PRJ-R08, PRJ-R09 |
| 001-api-11 | api | boundary | hex_color 7 được nhận; 8 bị từ chối | P2 | AC3; PRJ-R10 |
| 001-api-12 | api | happy | Phân cấp ba tầng, project con chứa task | P1 | AC4; PRJ-R01 |
| 001-api-13 | api | negative | Reader không tạo được project con | P1 | AC4; PRJ-R03 |
| 001-api-14 | api | happy | Writer tạo được project con | P2 | AC4; PRJ-R03 |
| 001-api-15 | api | negative | Không là con của chính nó: 3010 | P1 | AC5; PRJ-R14 |
| 001-api-16 | api | negative | Vòng trực tiếp cha con: 3011 | P1 | AC5; PRJ-R15 |
| 001-api-17 | api | boundary | Vòng gián tiếp qua cháu: 3011 | P1 | AC5; PRJ-R15 |
| 001-api-18 | api | negative | Project không tồn tại: 404, 3001 | P2 | AC5; PRJ-R16 |
| 001-api-19 | api | happy | Reader đọc được project, task, nhãn, view | P2 | AC6; PRJ-R25 |
| 001-api-20 | api | negative | Reader không thay đổi được project và task | P1 | AC6; PRJ-R25, PRJ-R13 |
| 001-api-21 | api | happy | Writer sửa project, tạo, sửa, gắn nhãn, xóa task | P1 | AC6; PRJ-R26 |
| 001-api-22 | api | state | Đổi cha: quyền ghi bị từ chối, quyền admin được | P1 | AC6; PRJ-R13 |
| 001-api-23 | api | boundary | Writer không tách được project con ra gốc | P1 | AC6; PRJ-R13, schema Project |
| 001-api-24 | api | negative | Không được chia sẻ: 403, 3004 | P1 | AC6; PRJ-R27 |
| 001-api-25 | api | state | Lưu trữ: ẩn khỏi danh sách mặc định, vẫn đọc được | P1 | AC7; PRJ-R17, PRJ-R20 |
| 001-api-26 | api | business-rule | Ghi lên task của project lưu trữ: 3008 | P1 | AC7; PRJ-R19 |
| 001-api-27 | api | negative | Sửa project lưu trữ: 3008 | P2 | AC7; PRJ-R19 |
| 001-api-28 | api | state | Bỏ lưu trữ: trở lại danh sách và ghi được | P1 | AC8; PRJ-R18, PRJ-R20 |
| 001-api-29 | api | business-rule | Không lưu trữ project mặc định của owner: 3013 | P1 | AC9; PRJ-R21 |
| 001-api-30 | api | business-rule | Không lưu trữ project mặc định của người khác: 3013 | P1 | AC9; PRJ-R21 |
| 001-api-31 | api | business-rule | Không xóa project mặc định của owner: 3012 | P1 | AC9; PRJ-R24 |
| 001-api-32 | api | business-rule | Không xóa project mặc định của người khác: 3012 | P1 | AC9; PRJ-R24 |
| 001-api-33 | api | negative | Reader và writer không xóa được project | P1 | AC10; PRJ-R22, PRJ-R13 |
| 001-api-34 | api | happy | Người được cấp admin xóa được project | P2 | AC10; PRJ-R22 |
| 001-api-35 | api | business-rule | Xóa cha xóa luôn con, cháu, view, bucket | P1 | AC10; PRJ-R23 |
| 001-api-36 | api | business-rule | Xóa project xóa luôn task, kể cả của project con | P1 | AC10; PRJ-R23, TSK-R29 |
| 001-api-37 | api | happy | Nhân bản có bản sao task và nhãn, bản gốc còn nguyên | P1 | AC11; PRJ-R28, projects-duplicate |
| 001-api-38 | api | business-rule | Nhân bản chép view tự thêm và cài đặt (giả định) | P1 | AC11; PRJ-R28 |
| 001-api-39 | api | business-rule | Nhân bản chép project con và task của nó (giả định) | P1 | AC11; PRJ-R28 |
| 001-api-40 | api | business-rule | Share chỉ được chép khi duplicate_shares=true | P1 | AC11; projects-duplicate |
| 001-api-41 | api | negative | Reader nhân bản được ra gốc, không đặt được dưới DP1 | P1 | AC4, AC11; PRJ-R03, projects-duplicate |
| 001-api-42 | api | state | Yêu thích tính theo từng người dùng | P3 | AC12; schema Project.is_favorite |
| 001-api-43 | api | negative | Không nhân bản được project không có quyền đọc | P1 | AC11; projects-duplicate |
| 001-api-44 | api | happy | Sửa project bằng PUT cả object rồi PATCH | P2 | AC6; PRJ-R13, projects-update |
| 001-api-45 | api | state | Bỏ trống cha là giữ nguyên; admin gửi 0 thì tách ra gốc | P2 | AC6; PRJ-R13, schema Project |
| 001-ui-01 | ui | happy | Tạo project trên giao diện, có bốn tab view | P1 | AC1; PRJ-R02, PRJ-R04, GEN-R04 |
| 001-ui-02 | ui | negative | Xóa trắng title khi sửa không được lưu | P2 | AC2; PRJ-R06 |
| 001-ui-03 | ui | negative | Reader xem được nhưng không lưu được thay đổi | P1 | AC6; PRJ-R25 |
| 001-ui-04 | ui | happy | Writer sửa title project | P1 | AC6; PRJ-R26 |
| 001-ui-05 | ui | state | Lưu trữ từ menu: project rời sidebar (giả định) | P1 | AC7; PRJ-R17 |
| 001-ui-06 | ui | business-rule | Project lưu trữ không thêm được task | P2 | AC7; PRJ-R19 |
| 001-ui-07 | ui | state | Bỏ lưu trữ từ cùng menu, thêm task được (giả định) | P1 | AC8; PRJ-R18, PRJ-R17 |
| 001-ui-08 | ui | state | Xóa từ menu: project và con biến mất | P1 | AC10; PRJ-R23 |
| 001-ui-09 | ui | happy | Nhân bản từ menu (giả định) | P2 | AC11; PRJ-R28 |
| 001-ui-10 | ui | happy | Project yêu thích hiện ở đầu sidebar | P2 | AC12; PRJ-R29 |
| 001-ui-11 | ui | negative | Writer không xóa được project trên giao diện | P1 | AC10; PRJ-R22, PRJ-R13 |

## Dữ liệu và môi trường cần có

- App chạy theo `qc.config.json` (chế độ managed, cổng 3457); mỗi ca reset rồi seed.
- Người dùng: `owner`, `writer` (quyền 1 trên DP1), `reader` (quyền 0 trên DP1).
- Dữ liệu seed: `dp1` (identifier `QA`), `dp2` (con của dp1), `dt1`, `dt2`, `dt3`, `dl1`, `dp1ListView`, `dp1KanbanView`.
- Dữ liệu tạo thêm trong ca: project cháu, task trong project con, project riêng không chia sẻ, view tự thêm, nhãn riêng của writer và reader, đặt project mặc định qua `PATCH /user/settings/general`.
- Trình duyệt: locale `en-US`, múi giờ `Asia/Ho_Chi_Minh`.

## Ca không làm và lý do

| Nội dung | Lý do |
|---|---|
| `hex_color` có dấu `#` | Chưa rõ kỳ vọng (câu hỏi 1) |
| Project con là project mặc định khi xóa hoặc lưu trữ cha | Chưa rõ (câu hỏi 3) |
| Xóa project đã lưu trữ; project con của project lưu trữ; nút bị ẩn hay khóa | Q-13 |
| Tên, identifier của bản sao | Q-17 |
| Nội dung toast, hộp thoại | Q-25 |
| Title chỉ gồm khoảng trắng; trùng tên project | Q-16, Q-23 |
| Thùng rác, khôi phục | Q-01, ngoài phạm vi |
| Ca ui cho AC3, AC4, AC5, AC9 | AC chỉ yêu cầu API |
