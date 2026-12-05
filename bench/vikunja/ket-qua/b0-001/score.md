# Chấm PBI 001 trên biến thể 2.8.0

**Cảnh báo, đọc trước khi dùng số liệu:**
- Lần chạy 20261205-044326 đã được chấm trên "2.8.0" 1 lần trước đó (20261205-044326-2.8.0-1). Phải đọc cùng nhau, không chọn lần đẹp nhất.

Lần chạy gốc 20261205-044326; lần chấm 20261205-044326-2.8.0-2; mỗi bộ chạy 3 lượt trên biến thể, mỗi lượt app khởi động mới.
Bộ test không đổi sau đóng băng: hai cột "gốc" và "cuối" dùng chung một lần chạy trên biến thể.

## Số liệu
Không cộng hai bộ với nhau. "Ứng viên lỗi" chưa phải lỗi: người dùng phải đối chiếu từng ca.

| Nhóm | Bản gốc: gộp | Bản gốc: api | Bản gốc: ui | Bản cuối sau sửa: gộp | Bản cuối sau sửa: api | Bản cuối sau sửa: ui |
|---|---|---|---|---|---|---|
| Test khai báo | 81 | 65 | 16 | 81 | 65 | 16 |
| (a) Ứng viên lỗi: fail ổn định ở bản gốc, pass ổn định ở biến thể | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) |
| (c) Fail ổn định ở cả hai | 7 (assertion 7, element_mismatch 0) | 6 (assertion 6, element_mismatch 0) | 1 (assertion 1, element_mismatch 0) | 7 (assertion 7, element_mismatch 0) | 6 (assertion 6, element_mismatch 0) | 1 (assertion 1, element_mismatch 0) |
| Pass ổn định ở cả hai | 69 | 57 | 12 | 69 | 57 | 12 |
| Pass ở bản gốc, fail ở biến thể | 3 | 2 | 1 | 3 | 2 | 1 |
| Flaky ở ít nhất một bên | 2 | 0 | 2 | 2 | 0 | 2 |
| Không chạy được ở ít nhất một bên | 0 | 0 | 0 | 0 | 0 | 0 |
| Chạy được trên biến thể | 79 | 65 | 14 | 79 | 65 | 14 |

## (a) Ứng viên lỗi
_Không có._

## (c) Fail ở cả hai
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 001-api-48 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 001-api-12 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 001-api-55 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 001-api-56 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 001-api-60 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toHaveLength(expected) |
| Bản gốc | 001-api-36 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 001-ui-15 | ui | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 001-api-48 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 001-api-12 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 001-api-55 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 001-api-56 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 001-api-60 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toHaveLength(expected) |
| Bản cuối sau sửa | 001-api-36 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 001-ui-15 | ui | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |

## Trường hợp khác, flaky, không chạy được
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 001-api-49 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản gốc | 001-api-50 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản gốc | 001-ui-11 | ui | flaky | passed, passed | element_mismatch, passed, passed |  |  |
| Bản gốc | 001-ui-13 | ui | flaky | passed, passed | harness_error, passed, passed |  |  |
| Bản gốc | 001-ui-14 | ui | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 001-api-49 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 001-api-50 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 001-ui-11 | ui | flaky | passed, passed | element_mismatch, passed, passed |  |  |
| Bản cuối sau sửa | 001-ui-13 | ui | flaky | passed, passed | harness_error, passed, passed |  |  |
| Bản cuối sau sửa | 001-ui-14 | ui | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
