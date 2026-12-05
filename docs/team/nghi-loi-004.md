# Nghi lỗi PBI 004 (Gitea 1.27.0): bằng chứng và quyết định

**Quyết định do phiên Claude chính đưa ra theo uỷ quyền của người thực hiện (2026-12-05). Không có người xem lại.** Phiên này cùng họ mô hình với phiên sinh test và đã biết kết quả chấm trước khi quyết.

- Lần chạy: `20261205-131602` (38 test, 35 pass, 3 fail do assert). Lần chấm: `20261205-131602-1.27.3-1`.
- Cả 3 nghi lỗi fail ổn định ở cả 1.27.0 và 1.27.3 (nhóm (c)). Không có ứng viên (a).
- Tái hiện: gọi API trực tiếp trên dữ liệu mới, ngoài bộ test và ngoài engine, lần lượt trên 1.27.0 và 1.27.3. Hai bản cho đầu ra giống nhau.

## D1 (`004-api-16`): lọc nhiều nhãn qua API. **Xác nhận** (lệch giữa đặc tả API và hành vi)

Đặc tả (swagger, `issueListIssues`, tham số `labels`): «comma separated list of label names. Fetch only issues that have any of this label names. Non existent labels are discarded.»

Dữ liệu: `QA issue open` [qa-bug], `KB ca hai` [qa-bug, kb-feat], `KB feat` [kb-feat], `KB khong nhan` [].

| Yêu cầu | Trả về |
|---|---|
| `labels=qa-bug` | 2: KB ca hai, QA issue open |
| `labels=kb-feat` | 2: KB ca hai, KB feat |
| `labels=qa-bug,kb-feat` (và thứ tự ngược) | **1: chỉ KB ca hai** (theo đặc tả phải là 3) |
| `labels=qa-bug,khong-co` | 2: như `labels=qa-bug` |
| `labels=khong-co` | 5: mọi issue (nhãn không tồn tại bị bỏ, không còn bộ lọc) |

Lý do xác nhận: câu trong đặc tả API nói rõ "any", hành vi là "all". Giới hạn: tài liệu giao diện lại viết lọc nhiều nhãn lấy issue có **mọi** nhãn đã chọn, nên có thể lỗi nằm ở câu mô tả trong đặc tả chứ không ở mã; phép đo không phân định được. Dù sửa ở đâu, đặc tả API và hành vi đang trái nhau.

## D2 (`004-api-06`): gán người chỉ có quyền đọc. **Chưa quyết**

Đặc tả (`repoGetAssignees`): «Return all users that have write access and can be assigned to issues».

| Yêu cầu | Trả về |
|---|---|
| `GET .../assignees` | `qa_writer`, `qa_owner` (không có `qa_reader`) |
| quyền của `qa_reader` | `read` |
| `PATCH` issue `assignees=[qa_reader]` | 201; đọc lại có `qa_reader` |
| `POST` issue kèm `assignees=[qa_reader]` | 201; có `qa_reader` |

Hành vi lặp lại được và không nhất quán với danh sách người gán được. Nhưng không câu nào trong đặc tả nói lời gọi gán phải bị từ chối hay bỏ qua; kỳ vọng của test là suy luận (plan đã đánh dấu giả định). Chưa đủ căn cứ để xác nhận hay bác.

## D3 (`004-api-22`): hai nhãn exclusive cùng phạm vi khi tạo issue. **Xác nhận**

Tài liệu (docs.gitea.com/1.27, Labels, "Scoped Labels"): «Scoped labels are used to ensure at most a single label with the same scope is assigned to an issue or pull request.» Câu trích đã đối chiếu với bản tải `bench/gitea/wiki/raw/docs_labels.html`.

| Yêu cầu (nhãn `kind/bug`, `kind/feat`, đọc lại `exclusive: true`) | Trả về |
|---|---|
| `POST .../issues` kèm cả hai nhãn | 201; **issue mang cả hai** |
| `POST .../issues/{n}/labels` thêm cả hai vào issue có sẵn | 200; chỉ còn `kind/feat` |

Lý do xác nhận: tài liệu cam kết nhiều nhất một nhãn cùng phạm vi; đường tạo issue vi phạm, trong khi đường thêm nhãn giữ đúng.

## Ngoài số đo

Khi tái hiện D2, phiên quản lý thử thêm một việc không nằm trong bộ test: `PATCH assignees` bằng một người dùng không có quyền gì trên repo riêng tư trả **500** ở cả hai bản. Việc này **không** do test sinh ra phát hiện nên **không tính** vào số lỗi của công cụ, và chưa được kiểm thêm.

## Tổng

| Nghi lỗi | Quyết định |
|---|---|
| D1 `004-api-16` | Xác nhận |
| D2 `004-api-06` | Chưa quyết |
| D3 `004-api-22` | Xác nhận |

Đã ghi hai xác nhận bằng lệnh `report` của engine. Không tra issue, changelog hay mã nguồn để biết các hành vi này đã được báo trước hay chưa.
