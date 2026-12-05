# Chấm PBI 005 trên biến thể 1.7.5

Lần chạy gốc 20261205-144113; lần chấm 20261205-144113-1.7.5-1; mỗi bộ chạy 3 lượt trên biến thể, mỗi lượt app khởi động mới.
Bộ test không đổi sau đóng băng: hai cột "gốc" và "cuối" dùng chung một lần chạy trên biến thể.

## Số liệu
Không cộng hai bộ với nhau. "Ứng viên lỗi" chưa phải lỗi: người dùng phải đối chiếu từng ca.

| Nhóm | Bản gốc: gộp | Bản gốc: api | Bản gốc: ui | Bản cuối sau sửa: gộp | Bản cuối sau sửa: api | Bản cuối sau sửa: ui |
|---|---|---|---|---|---|---|
| Test khai báo | 64 | 47 | 17 | 64 | 47 | 17 |
| (a) Ứng viên lỗi: fail ổn định ở bản gốc, pass ổn định ở biến thể | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) |
| (c) Fail ổn định ở cả hai | 9 (assertion 8, element_mismatch 1) | 7 (assertion 7, element_mismatch 0) | 2 (assertion 1, element_mismatch 1) | 9 (assertion 8, element_mismatch 1) | 7 (assertion 7, element_mismatch 0) | 2 (assertion 1, element_mismatch 1) |
| Pass ổn định ở cả hai | 51 | 39 | 12 | 51 | 39 | 12 |
| Pass ở bản gốc, fail ở biến thể | 0 | 0 | 0 | 0 | 0 | 0 |
| Flaky ở ít nhất một bên | 2 | 0 | 2 | 2 | 0 | 2 |
| Không chạy được ở ít nhất một bên | 2 | 1 | 1 | 2 | 1 | 1 |
| Chạy được trên biến thể | 61 | 46 | 15 | 61 | 46 | 15 |

## (a) Ứng viên lỗi
_Không có._

## (c) Fail ở cả hai
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 005-api-03 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 005-api-04 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toMatch(expected) |
| Bản gốc | 005-api-06 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 005-api-14 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 005-api-15 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toEqual(expected) // deep equality |
| Bản gốc | 005-api-42 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 005-api-25 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBeTruthy() |
| Bản gốc | 005-ui-06 | ui | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(locator).toContainText(expected) failed |
| Bản gốc | 005-ui-10 | ui | failBoth | element_mismatch, element_mismatch | element_mismatch, element_mismatch, element_mismatch |  | Error: expect(locator).toBeVisible() failed |
| Bản cuối sau sửa | 005-api-03 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 005-api-04 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toMatch(expected) |
| Bản cuối sau sửa | 005-api-06 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 005-api-14 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 005-api-15 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toEqual(expected) // deep equality |
| Bản cuối sau sửa | 005-api-42 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 005-api-25 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBeTruthy() |
| Bản cuối sau sửa | 005-ui-06 | ui | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(locator).toContainText(expected) failed |
| Bản cuối sau sửa | 005-ui-10 | ui | failBoth | element_mismatch, element_mismatch | element_mismatch, element_mismatch, element_mismatch |  | Error: expect(locator).toBeVisible() failed |

## Trường hợp khác, flaky, không chạy được
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 005-api-09 | api | notRunnable | harness_error, harness_error | harness_error, harness_error, harness_error |  | Error: Gọi API thất bại: 400 http://127.0.0.1:3490/api/order/po-line/3/ {"part":["Supplier part must be specified"]} |
| Bản gốc | 005-ui-01 | ui | flaky | assertion_failure, passed | passed, passed, passed |  | Error: expect(received).toEqual(expected) // deep equality |
| Bản gốc | 005-ui-07 | ui | flaky | assertion_failure, passed | assertion_failure, assertion_failure, passed |  | Error: expect(locator).toHaveCount(expected) failed |
| Bản gốc | 005-ui-16 | ui | notRunnable | locator_error, locator_error | locator_error, locator_error, locator_error |  | TimeoutError: locator.click: Timeout 10000ms exceeded. |
| Bản cuối sau sửa | 005-api-09 | api | notRunnable | harness_error, harness_error | harness_error, harness_error, harness_error |  | Error: Gọi API thất bại: 400 http://127.0.0.1:3490/api/order/po-line/3/ {"part":["Supplier part must be specified"]} |
| Bản cuối sau sửa | 005-ui-01 | ui | flaky | assertion_failure, passed | passed, passed, passed |  | Error: expect(received).toEqual(expected) // deep equality |
| Bản cuối sau sửa | 005-ui-07 | ui | flaky | assertion_failure, passed | assertion_failure, assertion_failure, passed |  | Error: expect(locator).toHaveCount(expected) failed |
| Bản cuối sau sửa | 005-ui-16 | ui | notRunnable | locator_error, locator_error | locator_error, locator_error, locator_error |  | TimeoutError: locator.click: Timeout 10000ms exceeded. |
