Sinh test Playwright cho PBI 001 từ đặc tả, gồm cả test API (REST /api/v2) và test giao diện web. Đừng sửa mã app, đừng chạy test.

Đầu vào: qc/pbi/001/pbi.md, openapi.v2.json, thư mục wiki/ (bắt đầu từ wiki/index.md), qc/qc.config.json. Giá trị mong đợi lấy từ đặc tả: PBI, OpenAPI, quy tắc [Tài liệu] của wiki. Không lấy từ hành vi của app, bản chụp trang hay mục [Quan sát].

Bộ chạy là engine/qc.mjs. Giao kèo bắt buộc:
- Chỉ ghi trong qc/pbi/001/tests/. File test đặt ở tests/api/*.spec.ts và tests/ui/*.spec.ts.
- Dòng đầu mỗi file: import { test, expect } from '@playwright/test'; chỉ được import thêm helper từ '../_qc/helpers' (engine tự sinh khi chạy, đừng tự viết).
- Tiêu đề: test('001-api-NN <tiêu đề>', ...) hoặc test('001-ui-NN <tiêu đề>', ...), không trùng nhau.
- Mỗi test độc lập. Helper: resetApp(request); const data = await seedApp() dựng dữ liệu theo config và trả các giá trị theo tên trong seed[].save; apiAs('<tên trong auth.users>') trả context đã đăng nhập; loginApi('<tên>'), userOf('<tên>'); loginUi(page, '<tên>') rồi page.goto đường dẫn tương đối. Fixture request là yêu cầu không đăng nhập.
- Mỗi assertion nghiệp vụ có chú thích "// spec: <nguồn>" ngay trên dòng. Ca dựa trên giả định thêm "// assumption: <lý do>".
- Mỗi test có ít nhất một expect kiểm giá trị hoặc trạng thái cụ thể và mọi expect phải thật sự chạy.
- Bộ kiểm tĩnh (guard) loại: test.skip/fixme/only/fail; try/catch hoặc if quanh expect; khai báo lại hay gán test/expect; expect.extend, expect.configure, test.use, test.describe.configure; .then/.catch/Promise.allSettled/any/race bọc expect; thiếu await trước expect.poll và matcher của locator, page, response; so một biểu thức với chính nó hoặc kiểm hằng số; khai báo test trong vòng lặp, điều kiện, hàm phụ; expect trong hook; waitForTimeout, page.evaluate, fetch toàn cục; gọi thẳng đường dẫn reset, health hay /test/; host ngoài allowedHosts.

Lệnh được dùng (mỗi lần gọi Bash đúng một lệnh, không thêm cd, pipe hay &&):
- node engine/qc.mjs snapshot --pbi 001   (chụp cây accessibility để đặt locator, ghi qc/pbi/001/snapshots/ui.md; tùy chọn --path <đường dẫn không có / đầu, trang gốc viết ./>, lặp lại được, dùng được "{{tên đã lưu trong seed}}"; --as <tên user> để chụp sau đăng nhập)
- node engine/qc.mjs guard --pbi 001   (kiểm tĩnh bộ test; sửa vi phạm do bạn gây ra, tối đa 2 lần)

Tra đặc tả chỉ bằng Grep và Read, không chạy node -e hay script. Không đọc gì ngoài thư mục làm việc. Bị từ chối quyền thì dừng và báo lại.

Cuối cùng báo ngắn: số test đã viết, kết quả guard.
