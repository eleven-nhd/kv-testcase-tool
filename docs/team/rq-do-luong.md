# Đo "test sinh ra có khớp đặc tả không" và rà lại bộ RQ (đề C2)

Vai: Phân tích đo lường (W20). Trạng thái: **đề xuất, chưa được duyệt**. Chưa thu số liệu nào. Không sửa mã, skill hay [de-tai-rq.md](de-tai-rq.md). Mọi giờ công dưới đây là **ước lượng chưa đo**, pilot phải đo lại.

## 0. Tóm tắt đề xuất

- Thiếu sót là đúng: RQ1 và RQ2 không cho biết test có kiểm đúng điều đặc tả nói. Test chạy được và pass vẫn có thể bịa kỳ vọng, nới lỏng, hoặc chép hành vi app.
- Thêm **RQ6 (khớp đặc tả)**, mức Chính, gồm 6a **độ phủ** (đặc tả → test) và 6b **độ đúng** (test → đặc tả). Giữ nguyên mã RQ1–RQ5 đã duyệt.
- "Khớp" nghĩa là **truy được và được nguồn ủng hộ**, không phải giống văn bản. Không dùng độ tương đồng chuỗi.
- Không tốn thêm phiên Claude. Tốn giờ gán nhãn của người và một ít việc engine.
- "Đặc tả" gồm bốn thứ: OpenAPI v2, `pbi.md` (AC), quy tắc **[Tài liệu]** trong wiki (kèm câu trích «»), kịch bản KB.

Hiện trạng engine (đọc mã):

| Đã có | Chưa có |
|---|---|
| Danh sách assertion của từng test (đối tượng, matcher, giá trị mong đợi, dòng) trong `guard.ts` | Đọc nội dung `// spec:`. G7 chỉ kiểm có chú thích: lỗi khi cả test không có, thiếu ở từng assertion chỉ cảnh báo |
| Bảng AC → số test (`report.ts`), lấy từ `plan.json` | B0 không có `plan.json` nên không có bảng này; bảng cũng đếm cả test không chạy được |
| `changedExpectations`, bảng "không pass → pass", G8 | Phân loại thay đổi đó là sửa đúng hay nới lỏng |
| `score`: ứng viên lỗi, và nhóm pass ở 2.7.0 nhưng fail ở 2.8.0 | Độ phủ quy tắc, operation; lấy mẫu; nhãn |

## 1. Đối chiếu tài liệu tham khảo do người dùng cung cấp

Tài liệu đó **không đo độ khớp đặc tả**. Nó chỉ có nguyên tắc "truy được nguồn, không suy diễn". Đề xuất biến nguyên tắc đó thành số đo.

| Ý phương pháp | Tình trạng | Lý do, ghi chú |
|---|---|---|
| Đặc tả viết từ tài liệu trợ giúp, mọi mục ghi nguồn | Đã lấy | Wiki: quy tắc có mã, URL, câu trích |
| Không suy diễn; chỗ thiếu ghi "tài liệu không đề cập" | Đã lấy | `chua-ro.md`. **Nên lấy thêm**: đếm assertion rơi vào vùng chưa rõ (nhãn QC ở mục 2.3) |
| Kịch bản Given/When/Then chuyển thẳng từ bước hướng dẫn | Đã lấy | `kich-ban.md`, `plan.json` |
| Giữ nguyên thuật ngữ, tên nút, tên trường | Đã lấy một phần | Locator theo bản chụp. Tên trường, operation kiểm được bằng máy (mục 2.2) |
| Đọc đặc tả một lần ra plan, bước viết chỉ đọc plan | Đã lấy (W15) | Hệ quả cho đo: lỗi ở plan truyền sang test, nên chấm test theo **đặc tả gốc**, không theo plan |
| Agent phản biện độc lập trước khi giao | Đã lấy (`spec-reviewer`) | Là một phần của cấu hình S |
| Wiki: mục lục ngắn → trang module, log chỉ ghi thêm | Đã lấy | |
| Cổng kiểm wiki: đủ nội dung, link gãy, trang mồ côi | **Nên lấy** (W14) | Wiki là chuẩn để gán nhãn. Thêm một lượt người đọc diễn giải so với câu trích |
| Đội nhiều agent thu thập, dựng wiki | Bỏ | Tốn hạn mức; wiki đã xong |
| Nạp tri thức từ PBI trước vào kho dùng chung | Bỏ | Làm các mẫu phụ thuộc nhau |
| Sinh test API từ OpenAPI bằng `request` của Playwright, chung báo cáo | Đã lấy | |
| Ca âm theo các mã lỗi HTTP thông dụng | Lấy có điều kiện | Các operation trong phạm vi 3 PBI chỉ khai mã thành công và `default`. Mã lỗi chỉ assert khi quy tắc tài liệu nêu; tự thêm là nhãn QC |
| Kiểm phản hồi theo schema | **Nên lấy** (W17), không chặn RQ6 | Đo app có đúng schema, không đo test đúng đặc tả. Nếu làm thì cả S và B0 được dùng như nhau |
| Tỉ lệ chạy được = pass / tổng | Bỏ | Trộn lỗi app với test hỏng |
| AI phân loại PASS / lỗi app / lỗi script rồi đếm | Lấy ý phân loại, bỏ việc AI đếm | **Người** phân loại nghi lỗi, thêm nhóm "test sai đặc tả" và "đặc tả mơ hồ" |
| Bảng báo cáo theo module, loại API/giao diện | Nên lấy bố cục | Thêm cột phủ và đúng |
| Sửa rồi chạy lại test fail cho tới khi ổn | Bỏ | Engine đã giới hạn vòng sửa |
| Công cụ không dùng LLM làm mốc | Schemathesis: tùy chọn (RQ5); công cụ khác bỏ | |
| Truy vấn database thật; hệ quản lý công việc, quản lý ca test nội bộ; file bảng tính; hook mở rộng; chế độ nhận góp ý | Bỏ | Ngoài đề, hoặc thêm can thiệp của người vào mẫu đo |

## 2. Thiết kế phép đo

### 2.1 Quy ước chung

- **Chấm trên bản đóng băng gốc** `runs/<runId>/original/`. Bản sau sửa chỉ xét phần đã đổi (mục 2.4).
- "Test chạy được" giữ đúng định nghĩa RQ1: `passed` hoặc `assertion_failure` ở lượt sạch đầu. `element_mismatch` in riêng.
- Tách API và giao diện; không trung bình giữa các PBI.
- Cùng một cách đo cho S và B0: lấy từ `// spec:` trong test, **không** lấy từ `plan.json`. Prompt B0 phải yêu cầu đúng định dạng chú thích như skill.
- Định dạng đề xuất: `// spec: PRJ-R05; AC2; projects-create` (mã quy tắc, AC, operationId; phân cách bằng `;`).
- Việc trước khi chạy (commit cùng lúc): danh sách quy tắc, AC, operation trong phạm vi mỗi PBI; rubric; script chọn mẫu.

### 2.2 6a: Độ phủ (máy tính được)

| Số đo | Đơn vị | Tử | Mẫu | Lấy từ |
|---|---|---|---|---|
| **P1 Phủ quy tắc** (chính) | quy tắc [Tài liệu] nêu trong ngoặc vuông ở AC của PBI (hiện 001: 28, 002: 28, 003: 25) | quy tắc được ít nhất một test chạy được dẫn ở **chú thích của assertion** | cả danh sách | `pbi.md`, wiki, `original/`, `iter-*` |
| P2 Phủ AC | AC (12, 11, 11) | AC có ít nhất một test chạy được dẫn tới (trực tiếp hoặc qua quy tắc của AC) | số AC | như trên |
| P3 Phủ operation (chỉ API) | operationId trong danh sách phạm vi đã chốt | operation được **thân test** gọi và có assertion trên phản hồi hoặc trên trạng thái do nó tạo, trong test chạy được | danh sách phạm vi | log request lúc chạy, `openapi.v2.json` |
| P4 Plan → test (chỉ S, chẩn đoán) | ca trong plan | ca có test chạy được | số ca | `plan.json`, engine đã có một phần |

- Quy tắc, AC gắn "(API, giao diện)" thì tính thêm theo từng lớp, theo nhãn lớp của AC.
- P2 nhiều khả năng chạm trần ở cả hai cấu hình (AC ít và đã liệt kê sẵn). Vẫn báo, nhưng so sánh dựa vào P1.
- P3: nhóm operation ghi ở mục "Liên quan" của PBI (khoảng 16, 21, 12) còn chứa thứ ngoài phạm vi (ảnh nền, comment...). Người dùng chốt danh sách. Bản đầu không có log request thì **bỏ P3**, không ước lượng bằng mắt.
- Không đo phủ mã trạng thái theo OpenAPI: đặc tả chỉ khai mã thành công và `default`.
- Phủ chỉ cho biết **đã dẫn tới**, không chứng minh kiểm đúng hay đủ. Không nhân P1 với tỉ lệ ở 6b để ra "phủ đã xác minh".
- Quy tắc nhiều điều kiện (ví dụ biên 1 và 250) được tính phủ khi mới kiểm một vế. Muốn mịn hơn phải lập danh sách "điều phải kiểm" cho từng quy tắc (thêm khoảng 3–4 giờ và phải gán nhãn từng cặp): **không đưa vào gói mặc định**.

### 2.3 6b: Độ đúng

**Phần máy (100% assertion):**

| Số đo | Tử / mẫu | Cách |
|---|---|---|
| M1 Trích dẫn hợp lệ | assertion mà mọi mã trong `// spec:` tồn tại và được phép làm kỳ vọng / mọi assertion trong thân test | Đối chiếu wiki, `pbi.md`, OpenAPI. Phân nhóm lỗi: thiếu chú thích; mã không tồn tại; trỏ [Quan sát], [Chưa rõ]; chỉ trỏ mã KB; quy tắc ngoài PBI (liệt kê, chưa tính sai) |
| M2 Thao tác đúng đặc tả (API) | request từ thân test khớp một operation (method, đường dẫn) / request từ thân test | Cần log request. Kèm: trường trong body không có trong schema, chỉ xét request được trả 2xx (ca âm cố ý gửi sai) |
| M3 Assertion chỉ kiểm status hoặc tồn tại | số đó / mọi assertion | Chỉ để đọc kèm, không phải đúng hay sai |
| M4 Cờ nghi chép hành vi | liệt kê: mã lỗi, chuỗi mong đợi không xuất hiện trong nguồn đã dẫn; chuỗi chỉ có ở trang màn hình hay bản chụp; test pass ở 2.7.0 fail ở 2.8.0 (`score`) | Sàng lọc. **Không** tính vào tử mẫu; mọi cờ đưa người đọc, báo riêng |

**Phần người: nhãn assertion.** Xét theo thứ tự, lấy nhãn đầu tiên đúng. Đọc **câu trích «»** và OpenAPI, không chỉ câu diễn giải tiếng Việt.

| Nhãn | Điều kiện | Ví dụ minh họa |
|---|---|---|
| CB (chuẩn bị) | Chỉ xác nhận bước dựng trạng thái đã thành công, bằng mã thành công của operation | tạo dữ liệu trước khi kiểm quyền, `expect` 201 |
| TR (trái nguồn) | Kỳ vọng mâu thuẫn với nguồn | nguồn nói 250 được nhận, test đòi bị từ chối |
| QS (từ hành vi app) | Không nguồn nào nói, và giá trị trùng thứ app trả về, có ở [Quan sát], bản chụp, hoặc xuất hiện sau khi sửa | đòi đúng câu thông báo mà tài liệu không ghi |
| BIA (không có nguồn) | Không nguồn nào nói, không truy được về app; gồm cả assert điều đang [Chưa rõ] | đòi 403 khi quy ước chỉ cho "bị từ chối" |
| NL (nới lỏng) | Nguồn nói chặt hơn điều được kiểm | quy tắc nêu mã 3007, test chỉ đòi "không 2xx"; "bị từ chối" mà không kiểm dữ liệu không đổi **ở đâu trong test** |
| SN (đúng kỳ vọng, sai nguồn) | Nguồn đã dẫn không ủng hộ nhưng nguồn khác trong đầu vào ủng hộ | dẫn PRJ-R07 cho điều thuộc PRJ-R08 |
| K (khớp) | Nguồn đã dẫn đủ suy ra kỳ vọng, không lỏng hơn | |

Không quyết được thì ghi `KQ` kèm lý do; báo số KQ, không dồn vào K.

**Nhãn test** (mỗi test trong mẫu):

1. Thao tác: đúng operation hoặc màn hình, đúng vai người dùng của ca? (có/không)
2. Dữ liệu và trạng thái trước: đúng điều đặc tả đòi (biên đúng giá trị, đúng quyền, đúng trạng thái lưu trữ...)? (có/không)
3. Mục tiêu: có ít nhất một assertion K kiểm đúng điều tiêu đề và quy tắc đã dẫn tuyên bố? (có/không)

Kết luận: **Đúng** = ba "có" và không có TR, BIA, QS, NL. **Đúng một phần** = ba "có", không TR, BIA, QS, nhưng có NL. **Sai** = còn lại, ghi lý do.

| Số đo | Tử | Mẫu |
|---|---|---|
| **D1 Assertion được nguồn ủng hộ** (chính) | K | assertion trong test thuộc mẫu, trừ CB |
| D2 Phân bố lỗi kỳ vọng | từng nhãn SN, NL, TR, BIA, QS, KQ | như D1 |
| **D3 Test đúng đặc tả** | test nhãn Đúng (in thêm Đúng một phần) | test thuộc mẫu |

Luôn báo kèm số CB bị loại, số assertion trung vị mỗi test và M3. Báo D3 thêm cho riêng test chạy được.

**Mẫu và cách chọn:**

- Khung mẫu: mọi test khai báo trong bản gốc (gồm test hỏng, bị loại).
- Mỗi phiên **8 test**, phân tầng API/giao diện theo tỉ lệ, mỗi lớp có test thì ít nhất 2; ngẫu nhiên với seed ghi trước; bốc **trước khi xem kết quả chạy**. Phiên có không quá 8 test thì lấy hết.
- 18 phiên → tối đa 144 test, mỗi cấu hình 72. Nếu coi độc lập và tỉ lệ quanh 0,8 thì sai số 95% khoảng ±9 điểm phần trăm; thực tế rộng hơn vì test cùng phiên giống nhau. Không đủ để phân biệt chênh lệch nhỏ.
- Phiếu chấm: trộn thứ tự, giấu cấu hình và runId. Làm mù chỉ một phần vì văn phong mã có thể lộ cấu hình.
- Người thứ hai chấm lại 20% (khoảng 29 test), báo tỉ lệ đồng ý thô và Cohen's kappa. Không có người thứ hai thì tự chấm lại sau ít nhất một tuần và ghi rõ đó chỉ là độ nhất quán của một người. Không dùng Claude làm người chấm thứ hai.
- Chỉnh rubric bằng khoảng 20 test của pilot, rồi đóng băng; nhãn pilot không vào số liệu.

### 2.4 Phần đếm hết, không lấy mẫu

| Số đo | Đơn vị | Nhãn | Dùng cho |
|---|---|---|---|
| N1 Nguyên nhân của test fail | mọi test `assertion_failure`, `element_mismatch` ở bản gốc | lỗi app; **test sai đặc tả**; đặc tả mơ hồ hoặc mới hơn 2.7.0; dữ liệu, locator, môi trường | RQ2; tỉ lệ báo động giả = (test sai đặc tả + dữ liệu, locator, môi trường) / số fail |
| S1 Thay đổi do vòng sửa | mọi assertion trong `changedExpectations` và mọi test "không pass → pass" | nhãn mục 2.3 cho trước và sau; kết luận: sửa đúng / không đổi nghĩa / nới lỏng / chuyển theo app | RQ4 |

### 2.5 Cần sửa trong engine và skill (mô tả, chưa làm)

| # | Việc | Phục vụ | Mức |
|---|---|---|---|
| E1 | `guard` giữ nội dung `// spec:` của từng assertion; lệnh xuất bảng TC-ID, dòng, assertion, mã nguồn dẫn, loại kết quả | P1, P2, M1, M3 | Cần |
| E2 | Kiểm mã dẫn theo wiki (có nhãn), `pbi.md`, OpenAPI; tính P1, P2, M1 vào `results.json`, tách lớp | P1, P2, M1 | Cần |
| E3 | Lệnh lấy mẫu phân tầng có seed, xuất phiếu chấm đã giấu cấu hình; đọc file nhãn, tính D1–D3, kappa | 6b | Cần (script trong `bench/` là đủ) |
| E4 | Xuất cặp assertion trước/sau sửa | S1 | Nên |
| E5 | Ghi request của thân test (proxy của engine, hoặc từ bước của reporter `[?]` chưa kiểm định dạng), bỏ request của seed, đăng nhập | P3, M2 | Tùy chọn |
| K1 | `generate`: ép định dạng `// spec:` ở **mọi** assertion; prompt B0 chép đúng yêu cầu đó | mọi số đo | Cần |
| K2 | Đọc lại diễn giải của các quy tắc trong phạm vi so với câu trích; sửa wiki **trước** khi đóng băng đầu vào | chuẩn gán nhãn | Cần (người) |

Mọi sửa skill phải xong trước pilot chính thức và gắn git tag.

### 2.6 Cách bị đánh lừa

| Số đo | Bị đánh lừa bằng | Chặn, hoặc cách đọc |
|---|---|---|
| P1, P2 | Gắn nhiều mã vào một chú thích; test nông chỉ chạm quy tắc | Chỉ tính chú thích cấp assertion; báo số mã mỗi assertion (trung vị, lớn nhất); đọc cùng D1, SN, M3 |
| P3 | Gọi operation cho có | Đòi assertion; loại request của helper |
| M1 | Dẫn mã có thật nhưng không liên quan | Chỉ là cận trên của độ đúng; D1 mới kiểm nội dung |
| D1 | Chỉ viết assertion dễ (status 200) | Đọc cùng P1, M3, tiêu chí "mục tiêu" của D3 |
| D1 | Biến assertion yếu thành CB để khỏi tính | Người chấm quyết CB, không theo chú thích; báo số CB |
| D1, D3 | Assertion đúng nhưng không chạy, hoặc không bao giờ fail (hạn chế 1 ở [fix-engine.md](fix-engine.md)) | Đối chiếu `vacuous`, `unexecuted`; ghi hạn chế |
| D1, D3 | Wiki diễn giải sai nên test "khớp" cái sai | K2; chấm theo câu trích |
| D1, D3 | Người chấm là người làm kit | Làm mù, rubric đóng băng, người thứ hai |
| QS | Không phân biệt được đoán trúng với chép từ app | QS cần bằng chứng (bản chụp, [Quan sát], diff sau sửa, transcript); thiếu thì ghi BIA và chỉ báo QS là cận dưới |
| RQ2 | Kỳ vọng bịa sinh thêm "ứng viên lỗi", nhất là fail ở 2.7.0 pass ở 2.8.0 do tính năng mới | Lỗi chỉ được xác nhận khi test fail có assertion K hoặc SN và nguyên nhân là lỗi app |
| So S với B0 | S được skill dạy định dạng, B0 không | Cùng yêu cầu định dạng trong prompt B0; báo riêng lỗi định dạng (M1) và lỗi nội dung (D1) |

## 3. Rà bộ RQ

| RQ | Đề xuất | Nội dung đề xuất |
|---|---|---|
| RQ1 tỉ lệ chạy được | **Giữ** | |
| **RQ6 khớp đặc tả** (mới, Chính) | **Thêm**, trình bày ngay sau RQ1 | "Test sinh ra khớp đặc tả đến mức nào? (a) bao nhiêu quy tắc, AC, operation trong phạm vi có test chạy được dẫn tới; (b) bao nhiêu assertion và test được nguồn đã dẫn ủng hộ, bao nhiêu trái, không có nguồn, nới lỏng hay lấy từ hành vi app?" |
| RQ2 số lỗi | **Sửa nhẹ** | Thêm tỉ lệ báo động giả (N1); điều kiện xác nhận như mục 2.6. Giữ (a), (b), (c) |
| RQ3 so với B0 | **Sửa** | Thêm P1, D1, D3 vào các số được so |
| RQ4 vòng sửa | **Sửa** | "Đổi lại điều gì" được định nghĩa bằng S1: số assertion nới lỏng hoặc chuyển theo app |
| RQ5 Schemathesis | **Giữ ở mức tùy chọn, cắt đầu tiên** | Không áp được RQ6, chỉ phần API, cần xin phép cài |
| Wiki đóng góp bao nhiêu (thêm cấu hình) | **Không thêm** | Khoảng 9 phiên |
| API so với giao diện | Không lập RQ riêng | Tách trong mọi bảng |

**Giả thuyết** (commit trước khối chính):

| ID | Đề xuất | Ủng hộ khi |
|---|---|---|
| H1 | Giữ | Như đã duyệt. Rủi ro: số lỗi mỗi phiên có thể rất nhỏ, dễ ra "không kết luận được" |
| H2 | Sửa (cần duyệt lại) | Như đã duyệt, **và** S1 không có assertion nào nới lỏng hoặc chuyển theo app |
| H3 (mới, RQ6b) | Thêm: S có D1 cao hơn B0 | Â12 trên D1 từng phiên ≥ 0,71 ở ít nhất 2/3 PBI, không PBI nào ≤ 0,29. D1 mỗi phiên dựa trên 8 test nên thô; báo kèm tử và mẫu |

6a chỉ mô tả, không đặt giả thuyết (S được dạy dẫn mã nên so phủ dễ thiên lệch).

**Điều kiện công bằng cần chốt trước khi chạy:**

- B0 nhận cùng workspace đầu vào như S (OpenAPI, `pbi.md`, wiki kèm kịch bản), chỉ không có plugin skill. Khi đó RQ3 đo skill, không đo wiki. `wiki-c2.md` mới ghi "cùng đặc tả và cùng `raw/`", còn `make-workspace.mjs` mặc định bỏ gần hết `raw/`.
- S có bước người duyệt plan, B0 không. Trong thí nghiệm duyệt **nguyên trạng, không sửa**; nếu sửa thì ghi lại và báo cáo, vì số khớp đặc tả sẽ gồm cả công của người.

## 4. Quy mô và chi phí

**Phiên Claude (gói Pro):** không đổi so với thiết kế đã duyệt: 3 PBI × 2 cấu hình × 3 lần = 18 phiên, cộng 2 phiên pilot, nên chừa khoảng 4 phiên cho lỗi hạ tầng (tổng khoảng 24). RQ6 thêm **0 phiên**. Hạn mức mỗi phiên chưa đo; phiên S gồm cả agent phân tích và phản biện nên nặng hơn.

**Giờ của người** (ước lượng; riêng phần RQ6 là các dòng 1–4):

| # | Việc | Giả định | Giờ |
|---|---|---|---|
| 1 | Đọc lại quy tắc so câu trích, chốt danh sách phạm vi, rubric | | 3–4 |
| 2 | Chấm thử 20 test pilot, chỉnh rubric | khoảng 5 phút/test | 2 |
| 3 | Chấm 144 test | 4–6 phút/test | 10–14 |
| 4 | Người thứ hai 20% và hòa giải | | 3–4 |
| 5 | Phân loại test fail và thay đổi sau sửa (phần lớn vốn thuộc RQ2, RQ4) | khoảng 10 phút/mục, chưa biết số mục; giả sử 40–80 | 7–13 |
| 6 | Duyệt 9 plan của S (đã có trong thiết kế cũ) | 20–30 phút/plan | 3–5 |
| | **Tổng** | | **khoảng 28–42** |

Việc engine E1–E3 chưa ước lượng; E5 là phần tốn nhất và có thể bỏ.

**Nếu thiếu thời gian, cắt theo thứ tự:** RQ5 → E5 (P3, M2) → mẫu còn 6 test/phiên (108 test, khoảng 7–11 giờ chấm) → còn 2 PBI (12 phiên). Không cắt xuống dưới 3 lần lặp. Không cắt N1 và S1.

**Thống kê:** như đã duyệt: báo từng phiên, trung vị, nhỏ nhất, lớn nhất, Â12 mô tả; không kiểm định, không tính khoảng tin cậy như thể assertion độc lập.

## 5. Người dùng cần quyết

1. Thêm RQ6 và H3; sửa RQ2, RQ3, RQ4 và H2 như mục 3.
2. Cỡ mẫu chấm: 8 test/phiên (khuyến nghị) hay 6.
3. Có người thứ hai chấm 20% không.
4. B0 có nhận wiki và kịch bản như S không (khuyến nghị: có).
5. Quy tắc duyệt plan trong thí nghiệm (khuyến nghị: duyệt nguyên trạng).
6. Cho làm E1–E3, K1 trước pilot; E5 có làm không.
7. Chốt danh sách operation trong phạm vi (nếu làm P3).
8. RQ5: giữ tùy chọn hay bỏ.

## 6. Giới hạn của đề xuất này

- Chuẩn so là tài liệu và wiki, không phải "ý định thật" của sản phẩm. Đặc tả thiếu thì phần đó không đo được.
- Không đo việc đặc tả có điều gì mà wiki bỏ sót (chỉ phủ trên quy tắc đã trích vào PBI).
- Model có thể biết Vikunja từ trước: kỳ vọng không có nguồn mà đúng với app sẽ hiện thành BIA hoặc QS, nhưng kỳ vọng đến từ trí nhớ **và** có nguồn thì không phân biệt được.
- Số lượng đơn vị (quy tắc, AC, operation) đếm bằng script trên file hiện tại; đổi PBI hay wiki thì đếm lại.
