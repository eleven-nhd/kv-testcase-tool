```
status: approved
pbi: 004
layer: all
```

# Plan test PBI 004

Chi tiết given, when, then, data của từng ca ở `plan.json`. Cột "GĐ" đánh dấu ca có giả định (`assumption: true`).

## Bảng ca

| TC-ID | Lớp | Loại | Tiêu đề | Ưu tiên | Nguồn | GĐ |
|---|---|---|---|---|---|---|
| 004-api-01 | api | negative | Reader không gắn, thay, gỡ nhãn, không đóng issue người khác | P1 | AC1; GIT-R03, R04; KB-G06 | |
| 004-api-02 | api | happy | Reader xem, tạo issue, bình luận | P2 | AC1; GIT-R03, R05, R13; KB-G05 | |
| 004-api-03 | api | business-rule | Reader không gán người, không gắn nhãn khi tạo issue | P1 | AC1, AC2; GIT-R01, R03, R04, R10, R13; Q-06 | |
| 004-api-04 | api | happy | Writer gắn nhãn, gán người, đóng issue | P1 | AC2; GIT-R04, R10, R28; KB-G07 | |
| 004-api-05 | api | state | assignees đổi theo mức quyền | P1 | AC2; GIT-R01, R07, R09, R10; KB-G04 | |
| 004-api-06 | api | negative | Không gán được người quyền Read | P2 | AC2; GIT-R10 | có |
| 004-api-07 | api | happy | Kiểm cộng tác viên và mức quyền | P2 | AC3; GIT-R08; KB-G01 | |
| 004-api-08 | api | state | Nâng, hạ, gỡ cộng tác viên | P1 | AC3; GIT-R03, R04, R07, R08, R09; KB-G02 | |
| 004-api-09 | api | business-rule | Admin sửa cài đặt; không phải owner không xóa repository | P1 | AC3; GIT-R01, R06; KB-G03 | |
| 004-api-10 | api | negative | Người không phải owner không chuyển được repository | P1 | AC3; GIT-R06; repoTransfer | |
| 004-api-11 | api | negative | Thiếu title bị từ chối | P2 | AC4; GIT-R13; KB-G08 | |
| 004-api-12 | api | state | content_version không khớp trả 409 | P1 | AC4; GIT-R14; KB-G09 | có |
| 004-api-13 | api | boundary | Hạn chỉ tính ngày, xóa bằng null | P1 | AC4; GIT-R15; KB-G10 | có |
| 004-api-14 | api | happy | Lọc state và type | P1 | AC5; GIT-R16; KB-G11 | |
| 004-api-15 | api | boundary | Phân trang, x-total-count, Link | P1 | AC5; GIT-R19; KB-G11 | có |
| 004-api-16 | api | business-rule | labels: bất kỳ nhãn, bỏ qua nhãn lạ | P1 | AC5; GIT-R17; KB-G12 | |
| 004-api-17 | api | business-rule | milestones: tên hoặc id, bất kỳ, bỏ qua giá trị lạ | P1 | AC5; GIT-R18; KB-G13 | |
| 004-api-18 | api | boundary | milestones thử tên trước id | P2 | AC5; GIT-R18 | |
| 004-api-19 | api | negative | Nhãn bắt buộc name và color | P2 | AC6; GIT-R26; KB-G14 | |
| 004-api-20 | api | state | Thêm, thay, gỡ một, gỡ hết nhãn | P1 | AC6; GIT-R27, R28; KB-G15 | |
| 004-api-21 | api | business-rule | Một nhãn exclusive mỗi phạm vi (thêm lần lượt) | P1 | AC7; GIT-R29, R30; KB-G16 | |
| 004-api-22 | api | negative | Hai nhãn cùng phạm vi qua một request, PUT, lúc tạo, theo tên | P1 | AC7; GIT-R29 | |
| 004-api-23 | api | boundary | Nhãn không phải phạm vi thì cùng tồn tại | P3 | AC7; GIT-R29, R30 | có |
| 004-api-24 | api | state | Số đếm issue mở, đóng của milestone | P1 | AC8; GIT-R34; KB-G17 | |
| 004-api-25 | api | state | Danh sách milestone mặc định chỉ gồm mở | P1 | AC8; GIT-R33; KB-G17 | |
| 004-api-26 | api | happy | Đọc milestone theo id rồi tên | P2 | AC8; GIT-R35; KB-G17 | |
| 004-api-27 | api | state | Xóa milestone theo tên và id, id tìm trước | P2 | AC8; GIT-R35 | |
| 004-api-28 | api | business-rule | 9 từ khóa đóng issue qua commit | P1 | AC9; GIT-R20; KB-G18 | có |
| 004-api-29 | api | state | 3 từ khóa mở lại issue | P1 | AC9; GIT-R20; KB-G18 | có |
| 004-api-30 | api | negative | Nhánh khác mặc định, hoặc không có từ khóa, không đóng | P1 | AC9; GIT-R20, R21; KB-G19 | có |
| 004-api-31 | api | business-rule | Tham chiếu để lại ghi chú (timeline) | P2 | AC9; GIT-R22 | có |
| 004-api-32 | api | negative | Chặn: gỡ cộng tác viên, không tạo issue, không bình luận | P1 | AC10; GIT-R11, R12; KB-G20 | |
| 004-api-33 | api | business-rule | Chặn trên repository công khai | P1 | AC10; GIT-R11 | |
| 004-api-34 | api | boundary | Ghim tối đa 3 issue mỗi repository | P1 | AC10; GIT-R24; KB-G21 | có |
| 004-api-35 | api | happy | Owner thêm cộng tác viên mới: read, write, admin | P1 | AC3; GIT-R02, R07, R08 | |
| 004-ui-01 | ui | business-rule | Reader tạo issue, bình luận; không đóng, không gắn hay gỡ nhãn | P1 | AC1; GIT-R03, R04, R05; KB-G27 | |
| 004-ui-02 | ui | happy | Writer gắn nhãn, gán người, đóng issue | P1 | AC2; GIT-R04, R10; KB-G28 | |
| 004-ui-03 | ui | happy | New Issue điền sẵn từ URL | P2 | AC4; GIT-R23; KB-G26 | |
| 004-ui-04 | ui | negative | Thiếu title không tạo issue | P3 | AC4; GIT-R13 | có |
| 004-ui-05 | ui | happy | Tạo nhãn, gồm exclusive | P2 | AC6; GIT-R25; KB-G22 | |
| 004-ui-06 | ui | negative | Thiếu tên hoặc màu không tạo nhãn | P2 | AC6; GIT-R25; KB-G23 | |
| 004-ui-07 | ui | business-rule | Lọc nhiều nhãn lấy issue có đủ mọi nhãn | P1 | AC7; GIT-R31; KB-G24 | |
| 004-ui-08 | ui | business-rule | Alt bấm nhãn để loại | P1 | AC7; GIT-R32; KB-G25 | |
| 004-ui-09 | ui | happy | #số thành link và có ghi chú | P2 | AC9; GIT-R22; KB-G29 | |
| 004-ui-10 | ui | business-rule | Không mang hai nhãn exclusive cùng phạm vi trên giao diện | P2 | AC7; GIT-R29 | |

Tổng 45 ca: 35 api, 10 ui.

## Dữ liệu và môi trường

- App Gitea 1.27.0 do engine khởi động qua `wrapper.mjs`; reset và seed theo `qc/qc.config.json`. Mỗi ca bắt đầu từ reset và seed.
- Người dùng: `owner`, `writer`, `reader` (`auth.users`). Đăng nhập theo `auth.login` và `auth.ui`.
- Giá trị đã lưu: `labelId`, `milestoneId`, `issueOpenNumber`, `issueClosedNumber`, `defaultBranch`. Không ghi id cố định.
- Dữ liệu tạo thêm (tiền tố `KB`, hoặc tên nhãn theo ca) do test tạo qua API, gồm repository `kb-repo2` ở 004-api-32 và 34, `kb-add` và `kb-add2` ở 004-api-35.
- Phụ thuộc cấu hình app: múi giờ của server (004-api-13; config chỉ đặt múi giờ trình duyệt), `DEFAULT_CLOSE_ISSUES_VIA_COMMITS_IN_ANY_BRANCH` mặc định `false` (004-api-30), `MAX_PINNED` mặc định 3 (004-api-34).
- Ca commit (004-api-28 đến 30): `content` base64, dò trạng thái có giới hạn thời gian; không đặt kỳ vọng về độ trễ.
- Ca ui: kiểm kết quả bằng GET API. Locator lấy từ snapshot lúc viết test. Bản chụp hiện có chỉ là góc nhìn owner và chưa mở form nhãn hay các dropdown. 004-ui-08 cần bấm kèm phím Alt.
- Trình duyệt: locale `en-US`, múi giờ `Asia/Ho_Chi_Minh`.

## Ca không làm và lý do

| Nội dung | Lý do |
|---|---|
| Ngoại lệ "người bị chặn có quyền admin" (GIT-R12) | Chưa rõ là cộng tác viên Admin hay quản trị site; mâu thuẫn với việc bị gỡ cộng tác viên |
| Giao diện: thay, gỡ một, gỡ hết nhãn trên issue (AC6) | GIT-R27, R28 chỉ nói về API |
| Reader sửa, đóng issue của chính mình | Q-04 |
| Truy cập của người ngoài hoặc đã bị gỡ | Q-07 |
| Mã 403 hay 404 khi thiếu quyền; mã lỗi khi bị chặn, vượt giới hạn ghim | Q-09, Q-11, Q-20 |
| Title rỗng, chỉ khoảng trắng, độ dài tối đa | Q-12 |
| Màu nhãn sai định dạng, nhãn trùng tên | Q-15 |
| Nhãn exclusive nào được giữ | Q-16 |
| Title milestone, `due_on`, ảnh hưởng của xóa hay đóng milestone tới issue | Q-17 |
| Ai được tạo, sửa, xóa nhãn và milestone | Q-05 |
| Giao diện ẩn hay vô hiệu nút, câu chữ thông báo | Q-22 |
| Tham chiếu bởi người không có quyền đọc (GIT-R22) | Chưa dựng được trong một repository |
| Pull request, tổ chức, team, khóa issue, đính kèm, thông báo | Ngoài phạm vi PBI |
