# Chấm PBI 004 trên biến thể 1.27.3

Lần chạy gốc 20261205-131602; lần chấm 20261205-131602-1.27.3-1; mỗi bộ chạy 3 lượt trên biến thể, mỗi lượt app khởi động mới.
Bộ test không đổi sau đóng băng: hai cột "gốc" và "cuối" dùng chung một lần chạy trên biến thể.

## Số liệu
Không cộng hai bộ với nhau. "Ứng viên lỗi" chưa phải lỗi: người dùng phải đối chiếu từng ca.

| Nhóm | Bản gốc: gộp | Bản gốc: api | Bản gốc: ui | Bản cuối sau sửa: gộp | Bản cuối sau sửa: api | Bản cuối sau sửa: ui |
|---|---|---|---|---|---|---|
| Test khai báo | 38 | 35 | 3 | 38 | 35 | 3 |
| (a) Ứng viên lỗi: fail ổn định ở bản gốc, pass ổn định ở biến thể | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) |
| (c) Fail ổn định ở cả hai | 3 (assertion 3, element_mismatch 0) | 3 (assertion 3, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 3 (assertion 3, element_mismatch 0) | 3 (assertion 3, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) |
| Pass ổn định ở cả hai | 35 | 32 | 3 | 35 | 32 | 3 |
| Pass ở bản gốc, fail ở biến thể | 0 | 0 | 0 | 0 | 0 | 0 |
| Flaky ở ít nhất một bên | 0 | 0 | 0 | 0 | 0 | 0 |
| Không chạy được ở ít nhất một bên | 0 | 0 | 0 | 0 | 0 | 0 |
| Chạy được trên biến thể | 38 | 35 | 3 | 38 | 35 | 3 |

## (a) Ứng viên lỗi
_Không có._

## (c) Fail ở cả hai
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 004-api-16 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toEqual(expected) // deep equality |
| Bản gốc | 004-api-06 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).not.toContain(expected) // indexOf |
| Bản gốc | 004-api-22 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: tạo issue với hai nhãn |
| Bản cuối sau sửa | 004-api-16 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toEqual(expected) // deep equality |
| Bản cuối sau sửa | 004-api-06 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).not.toContain(expected) // indexOf |
| Bản cuối sau sửa | 004-api-22 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: tạo issue với hai nhãn |

## Trường hợp khác, flaky, không chạy được
_Không có._
