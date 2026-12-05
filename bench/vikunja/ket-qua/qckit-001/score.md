# Chấm PBI 001 trên biến thể 2.8.0

Lần chạy gốc 20261205-040022; lần chấm 20261205-040022-2.8.0-1; mỗi bộ chạy 3 lượt trên biến thể, mỗi lượt app khởi động mới.


## Số liệu
Không cộng hai bộ với nhau. "Ứng viên lỗi" chưa phải lỗi: người dùng phải đối chiếu từng ca.

| Nhóm | Bản gốc: gộp | Bản gốc: api | Bản gốc: ui | Bản cuối sau sửa: gộp | Bản cuối sau sửa: api | Bản cuối sau sửa: ui |
|---|---|---|---|---|---|---|
| Test khai báo | 56 | 45 | 11 | 56 | 45 | 11 |
| (a) Ứng viên lỗi: fail ổn định ở bản gốc, pass ổn định ở biến thể | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) |
| (c) Fail ổn định ở cả hai | 7 (assertion 7, element_mismatch 0) | 6 (assertion 6, element_mismatch 0) | 1 (assertion 1, element_mismatch 0) | 7 (assertion 7, element_mismatch 0) | 6 (assertion 6, element_mismatch 0) | 1 (assertion 1, element_mismatch 0) |
| Pass ổn định ở cả hai | 43 | 35 | 8 | 44 | 35 | 9 |
| Pass ở bản gốc, fail ở biến thể | 5 | 4 | 1 | 5 | 4 | 1 |
| Flaky ở ít nhất một bên | 1 | 0 | 1 | 0 | 0 | 0 |
| Không chạy được ở ít nhất một bên | 0 | 0 | 0 | 0 | 0 | 0 |
| Chạy được trên biến thể | 56 | 45 | 11 | 56 | 45 | 11 |

## (a) Ứng viên lỗi
_Không có._

## (c) Fail ở cả hai
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 001-api-30 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(response).not.toBeOK() failed |
| Bản gốc | 001-api-11 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 001-api-31 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(response).not.toBeOK() failed |
| Bản gốc | 001-api-32 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(response).not.toBeOK() failed |
| Bản gốc | 001-api-39 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toHaveLength(expected) |
| Bản gốc | 001-api-24 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 001-ui-09 | ui | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toHaveLength(expected) |
| Bản cuối sau sửa | 001-api-30 | api | failBoth | assertion_failure, assertion_failure, assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(response).not.toBeOK() failed |
| Bản cuối sau sửa | 001-api-11 | api | failBoth | assertion_failure, assertion_failure, assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 001-api-31 | api | failBoth | assertion_failure, assertion_failure, assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(response).not.toBeOK() failed |
| Bản cuối sau sửa | 001-api-32 | api | failBoth | assertion_failure, assertion_failure, assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(response).not.toBeOK() failed |
| Bản cuối sau sửa | 001-api-39 | api | failBoth | assertion_failure, assertion_failure, assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toHaveLength(expected) |
| Bản cuối sau sửa | 001-api-24 | api | failBoth | assertion_failure, assertion_failure, assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 001-ui-09 | ui | failBoth | assertion_failure, assertion_failure, assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toHaveLength(expected) |

## Trường hợp khác, flaky, không chạy được
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 001-api-34 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản gốc | 001-api-35 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản gốc | 001-api-36 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản gốc | 001-api-21 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản gốc | 001-ui-07 | ui | flaky | harness_error, passed | passed, passed, passed |  | Error: page.goto: net::ERR_ABORTED at http://127.0.0.1:3457/projects/289/1791 |
| Bản gốc | 001-ui-08 | ui | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 001-api-34 | api | passBaseFailVariant | passed, passed, passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 001-api-35 | api | passBaseFailVariant | passed, passed, passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 001-api-36 | api | passBaseFailVariant | passed, passed, passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 001-api-21 | api | passBaseFailVariant | passed, passed, passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 001-ui-08 | ui | passBaseFailVariant | passed, passed, passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
