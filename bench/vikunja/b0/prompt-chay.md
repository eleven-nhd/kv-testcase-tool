Chạy bộ test Playwright trong qc/pbi/001/tests/, sửa lỗi script có giới hạn và liệt kê nghi lỗi. Không sửa mã app. Bộ chạy là engine/qc.mjs; mỗi lệnh in một object JSON (ok, exitCode, data, errors). Mã thoát: 0 sạch, 1 có phát hiện, 2 sai đầu vào, 3 lỗi môi trường, 4 vượt giới hạn (dừng hẳn). Mỗi lần gọi Bash đúng một lệnh, không thêm cd, pipe hay &&.

Giao kèo bắt buộc:
1. node engine/qc.mjs doctor --pbi 001. Mã thoát 3 thì dừng.
2. node engine/qc.mjs freeze --pbi 001, đúng một lần. Ghi lại data.runId.
3. node engine/qc.mjs run --pbi 001 --run <runId>. Lần đầy đủ đầu tiên phải chạy đúng bản vừa đóng băng, chưa sửa gì. Đọc totals, rates, notStablePass, violations; bản đầy đủ ở data.resultFile.
4. assertion_failure là kết quả, không được sửa. element_mismatch chỉ được sửa locator khi bản chụp trang chứng minh test sai chỗ, giữ nguyên kỳ vọng. Được sửa: script_error, locator_error, harness_error, timeout, load_error, vacuous, rejected, missing, cách chờ của test flaky. Không thêm retry, không làm yếu assertion, không sửa giá trị mong đợi theo app, không đổi test đã passed hoặc assertion_failure ở lần đầu (kể cả hook, hàm dùng chung). env_error thì dừng.
5. Sửa tối đa 2 vòng. Mỗi vòng: sửa, chạy node engine/qc.mjs guard --pbi 001 --against qc/pbi/001/runs/<runId>/original, rồi run lại. Ghi mỗi thay đổi vào qc/pbi/001/runs/<runId>/repairs.md.
6. Ghi qc/pbi/001/runs/<runId>/defects.json: {"defects":[{"id":"D1","tcIds":[],"ac":"","steps":[],"expected":"","source":"","actual":"","confidence":"high|medium|low"}]}. Mọi test assertion_failure hoặc element_mismatch nằm trong đúng một bản ghi. Không ghi trạng thái.
7. Báo ngắn: số test theo class, tỉ lệ chạy được trước và sau sửa (gộp, api, ui), số vòng sửa, số nghi lỗi. Chỉ trích số từ engine.

Không đọc gì ngoài thư mục làm việc. Không sửa qc.config.json hay file engine sinh ra trong runs/ (trừ repairs.md, defects.json). Không chạy lệnh score. Bị từ chối quyền thì dừng và báo lại.
