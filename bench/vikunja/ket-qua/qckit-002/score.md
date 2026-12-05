# Chấm PBI 002 trên biến thể 2.8.0

Lần chạy gốc 20261205-083534; lần chấm 20261205-083534-2.8.0-1; mỗi bộ chạy 3 lượt trên biến thể, mỗi lượt app khởi động mới.


## Số liệu
Không cộng hai bộ với nhau. "Ứng viên lỗi" chưa phải lỗi: người dùng phải đối chiếu từng ca.

| Nhóm | Bản gốc: gộp | Bản gốc: api | Bản gốc: ui | Bản cuối sau sửa: gộp | Bản cuối sau sửa: api | Bản cuối sau sửa: ui |
|---|---|---|---|---|---|---|
| Test khai báo | 43 | 33 | 10 | 43 | 33 | 10 |
| (a) Ứng viên lỗi: fail ổn định ở bản gốc, pass ổn định ở biến thể | 2 (assertion 2, element_mismatch 0) | 2 (assertion 2, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 2 (assertion 2, element_mismatch 0) | 2 (assertion 2, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) |
| (c) Fail ổn định ở cả hai | 2 (assertion 2, element_mismatch 0) | 2 (assertion 2, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) | 2 (assertion 2, element_mismatch 0) | 2 (assertion 2, element_mismatch 0) | 0 (assertion 0, element_mismatch 0) |
| Pass ổn định ở cả hai | 33 | 26 | 7 | 34 | 25 | 9 |
| Pass ở bản gốc, fail ở biến thể | 2 | 2 | 0 | 2 | 2 | 0 |
| Flaky ở ít nhất một bên | 1 | 1 | 0 | 2 | 2 | 0 |
| Không chạy được ở ít nhất một bên | 3 | 0 | 3 | 1 | 0 | 1 |
| Chạy được trên biến thể | 40 | 33 | 7 | 41 | 32 | 9 |

## (a) Ứng viên lỗi
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 002-api-23 | api | candidate | assertion_failure, assertion_failure | passed, passed, passed |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản gốc | 002-api-14 | api | candidate | assertion_failure, assertion_failure | passed, passed, passed |  | Error: expect(received).not.toContain(expected) // indexOf |
| Bản cuối sau sửa | 002-api-23 | api | candidate | assertion_failure, assertion_failure, assertion_failure, assertion_failure | passed, passed, passed |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 002-api-14 | api | candidate | assertion_failure, assertion_failure, assertion_failure, assertion_failure | passed, passed, passed |  | Error: expect(received).not.toContain(expected) // indexOf |

## (c) Fail ở cả hai
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 002-api-16 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).not.toBe(expected) // Object.is equality |
| Bản gốc | 002-api-12 | api | failBoth | assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 002-api-16 | api | failBoth | assertion_failure, assertion_failure, assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).not.toBe(expected) // Object.is equality |
| Bản cuối sau sửa | 002-api-12 | api | failBoth | assertion_failure, assertion_failure, assertion_failure, assertion_failure | assertion_failure, assertion_failure, assertion_failure |  | Error: expect(received).toBe(expected) // Object.is equality |

## Trường hợp khác, flaky, không chạy được
| Bộ | TC-ID | Lớp | Kết luận | Bản gốc | Biến thể | Thân đổi | Lỗi trên bản gốc |
|---|---|---|---|---|---|---|---|
| Bản gốc | 002-api-28 | api | flaky | passed, harness_error | passed, passed, harness_error |  |  |
| Bản gốc | 002-api-31 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản gốc | 002-api-13 | api | passBaseFailVariant | passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản gốc | 002-ui-02 | ui | notRunnable | locator_error, locator_error | locator_error, locator_error, locator_error |  | TimeoutError: locator.waitFor: Timeout 10000ms exceeded. |
| Bản gốc | 002-ui-04 | ui | notRunnable | locator_error, locator_error | locator_error, locator_error, locator_error |  | TimeoutError: locator.click: Timeout 10000ms exceeded. |
| Bản gốc | 002-ui-12 | ui | notRunnable | passed, passed | locator_error, locator_error, locator_error |  |  |
| Bản cuối sau sửa | 002-api-28 | api | flaky | passed, harness_error, harness_error, passed | passed, passed, harness_error |  |  |
| Bản cuối sau sửa | 002-api-29 | api | flaky | passed, passed, passed, passed | harness_error, passed, passed |  |  |
| Bản cuối sau sửa | 002-api-31 | api | passBaseFailVariant | passed, passed, passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 002-api-13 | api | passBaseFailVariant | passed, passed, passed, passed | assertion_failure, assertion_failure, assertion_failure |  |  |
| Bản cuối sau sửa | 002-ui-12 | ui | notRunnable | passed, passed, passed, passed | locator_error, locator_error, locator_error |  |  |
