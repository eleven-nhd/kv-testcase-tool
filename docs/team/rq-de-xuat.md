# Đề C2: bộ câu hỏi nghiên cứu gộp và phản biện

Ngày 2026-12-05. Trạng thái: **đề xuất, chờ chủ đề tài duyệt**. Chưa thu số liệu. [de-tai-rq.md](de-tai-rq.md) giữ nguyên cho tới khi duyệt. Gộp từ [rq-do-luong.md](rq-do-luong.md), [rq-papers.md](rq-papers.md) và phương pháp trong **tài liệu tham khảo bổ sung do người dùng cung cấp** (viết tắt TLBS; chỉ lấy phương pháp). Chỗ khác nhau thì **bản này thay**.

## 1. Bộ RQ chốt

Giữ RQ1–RQ5 đã duyệt, thêm **RQ6** (đọc ngay sau RQ1). Tách API và giao diện; báo từng phiên.

| RQ | Câu hỏi | Số đo chính (tử / mẫu) | Ai đo | Chi phí | Đỡ bởi (mức đọc) |
|---|---|---|---|---|---|
| RQ1 (chính) | Test sinh ra chạy được bao nhiêu? | (passed + assertion_failure) ở lượt sạch đầu / test khai báo trong bản đóng băng. Kèm số `rejected` theo từng luật | Engine | 0 giờ chấm | TESSARA, Script Executability (C, M một phần, theo rq-papers) |
| **RQ6** (chính, mới) | Test sinh ra khớp đặc tả đến mức nào? | **Được kiểm đúng** = Đúng / (Đúng + Sai + Mâu thuẫn + Chưa kiểm). **Oracle sai** = (Sai + Mâu thuẫn) / (Đúng + Sai + Mâu thuẫn). Đơn vị: điều kiện nghiệm thu. Phụ: test có ít nhất một kỳ vọng trái hoặc không căn cứ / test trong mẫu nhỏ | Người chấm (mục 3) | Phần lớn giờ thêm | TLBS; Req2Test-Bench, Definition 2 (K); SATORI, precision của oracle (K, chỉ tương tự) |
| RQ2 (chính) | Phát hiện bao nhiêu lỗi? | Số lỗi **đã xác nhận** sau gom trùng, mỗi phiên (số đếm). Kèm test fail do app lệch đặc tả / test fail đã phân loại; giữ (a), (b), (c) đã duyệt | Engine đưa ứng viên, người xác nhận | Chung giờ với RQ4 | Khan, tỉ lệ test fail đúng (K); WFC/WFD (M một phần, theo rq-papers) |
| RQ3 (chính) | So với Claude Code không skill (B0), skill (S) làm RQ1, RQ6, RQ2 thay đổi thế nào? | Các số đo chính trên, S và B0; Â12 theo PBI. H1 giữ nguyên | Engine và người | 9 trong 18 phiên là B0 | Baltes, hướng dẫn thực nghiệm với LLM (K) |
| RQ4 (phụ) | Vòng sửa tăng tỉ lệ chạy được bao nhiêu, đổi lại điều gì? | Chênh điểm % sau trừ trước sửa. Kèm assertion đổi thành lỏng, sai hoặc bị bỏ / assertion bị đổi. H2 giữ nguyên | Engine liệt kê, người gán nhãn | 0 phiên thêm | Playwright Test Agents, healer được skip (C theo rq-papers, không phải bài báo) |
| RQ5 (tùy chọn) | Riêng API: S và Schemathesis bắt được gì khác nhau? | Lỗi xác nhận chỉ S, chỉ Schemathesis, cả hai | Máy chạy, người phân loại | 0 phiên Claude; cần xin phép cài | Baltes: nên có mốc không dùng LLM (K) |

Mức đọc: **M** đọc nguyên văn đoạn; **C** qua công cụ đọc trang; **K** tôi mở lại trang gốc qua công cụ đọc trang (mục 7). Số đo là tự định nghĩa hoặc phỏng theo; không bài nào đã kiểm đo đúng trường hợp này.

## 2. Bốn quyết định cần chốt

| # | Quyết định | Khuyến nghị |
|---|---|---|
| Q1 | Thêm RQ6, chấm theo điều kiện nghiệm thu; giữ H1, H2; **không** thêm giả thuyết | Đồng ý. RQ6 chỉ mô tả, RQ3 so S với B0 trên nó |
| Q2 | Khối lượng tối thiểu hay đầy đủ (mục 5) | **Tối thiểu.** Muốn nâng thì quyết sau pilot, trước khối chính |
| Q3 | B0 được nhận gì | Cùng workspace (OpenAPI, `pbi.md`, wiki, kịch bản) **và cùng giao kèo engine**: helper seed, đăng nhập, luật guard, định dạng `// spec:`, lệnh snapshot, lệnh run, cùng trần sửa. Không nhận phương pháp (phân tích, plan, phản biện). Plan của S duyệt nguyên trạng |
| Q4 | Hạn nộp, giờ mỗi tuần; thầy cô có chấp nhận lỗi chèn không | Hỏi **ngay**. Hai module có thể cho rất ít lỗi xác nhận được. Chưa có trả lời thì RQ2 chỉ mô tả, không đổi thiết kế |

## 3. Đơn vị chấm và một bộ nhãn

**Chọn đơn vị.** Một đơn vị = một **điều kiện đơn** (một vế kiểm được, tách từ quy tắc trong AC, kèm mã và câu trích) ở một lớp (API hoặc giao diện, theo nhãn của AC). Ví dụ "trùng identifier bị từ chối" và "mã lỗi là 3007" là hai điều kiện.

| | Chấm 144 test, từng assertion | Chấm theo điều kiện (chọn) |
|---|---|---|
| Mẫu số | Do model sinh ra; tách assertion hay thêm kiểm status là đổi số | Cố định trước khi sinh, giống nhau cho S và B0 |
| Phần đặc tả không được test | Không thấy | Nằm trong mẫu số |
| Kỳ vọng bịa ngoài mọi điều kiện | Thấy | **Không thấy**, nên kèm mẫu 3 test/phiên (54 test) |
| Giờ chấm (ước lượng chưa đo) | 10–19 | Tối thiểu 7–14, cộng 3–5 cho mẫu test |

Đúng hơn cho một người, nhưng **không chắc rẻ hơn**: mỗi lượt phải rà cả bộ test của phiên để tìm chỗ chạm điều kiện (không chỉ dựa mã dẫn). Pilot đo phút mỗi lượt.

**Nguồn được làm chuẩn:** quy tắc [Tài liệu] đọc theo câu trích «», OpenAPI v2, AC trong `pbi.md`, mục "Quy ước" đầu `kich-ban.md`. Then của kịch bản lệch quy tắc thì quy tắc thắng. [Quan sát], [Chưa rõ], bản chụp trang không phải nguồn.

**Nhãn assertion** (nhãn duy nhất; xét theo thứ tự):

| Nhãn | Điều kiện | Ví dụ |
|---|---|---|
| CB, chuẩn bị | Chỉ xác nhận bước dựng trạng thái; không tính | tạo dữ liệu trước khi thử quyền |
| KQ, không phán được | Nguồn mơ hồ hoặc mâu thuẫn; ghi lý do | |
| TR, trái | Nguồn nói ngược kỳ vọng | nguồn nhận 250 ký tự, test đòi từ chối |
| KC, không căn cứ | Không nguồn nào nêu hay suy ra giá trị, kể cả đòi chặt hơn nguồn | nguồn chỉ nói "bị từ chối", test đòi 403 |
| LO, lỏng | Kiểm ít hơn điều nguồn đòi | quy ước đòi "dữ liệu không đổi", test chỉ đòi không 2xx |
| K, khớp | Nguồn suy ra đúng kỳ vọng. Dẫn sai mã nhưng nguồn khác ủng hộ: vẫn K, ghi "sai dẫn" | |

**Trạng thái điều kiện** (suy từ nhãn các assertion kiểm điều kiện đó; mỗi đơn vị đúng một trạng thái):

| Trạng thái | Quy tắc |
|---|---|
| Đúng | có K, không có TR hay KC |
| Sai | có TR hoặc KC, không test nào khác kiểm đúng. K và TR/KC trong cùng một test cũng là Sai |
| Mâu thuẫn | một test kiểm đúng (K), test khác kiểm sai (TR, KC) |
| Chưa kiểm | không có K, TR, KC; ghi riêng số "chỉ kiểm lỏng" (LO) |
| Chưa xác định | bằng chứng không đủ hoặc quyết định phụ thuộc KQ; ngoài tử và mẫu, luôn báo số lượng |

**Báo hai lớp cạnh nhau:** *toàn quy trình* (mọi test trong bản đóng băng **gốc**, đọc được assertion thì chấm dù không chạy; điều kiện bị bỏ ở khâu sinh vẫn trong mẫu số) và *chỉ test chạy được* (điều kiện chỉ nằm ở test hỏng thành Chưa kiểm).

**Nguyên nhân test fail** (mọi `assertion_failure`, `element_mismatch`; cho phép nhiều nhãn):

| Nhãn | Điều kiện |
|---|---|
| APP | assertion fail là K **hoặc LO**, thao tác và dữ liệu đúng. Chỉ nhóm này được xác nhận là lỗi |
| KV, kỳ vọng sai | assertion fail là TR hoặc KC |
| TH, tích hợp | dữ liệu, fixture, ánh xạ API, locator, môi trường |
| CX, chưa xác định | thiếu bằng chứng, đặc tả mơ hồ hoặc có thể mới hơn 2.7.0. Không đủ bằng chứng thì không quy nguyên nhân |

**Tách chặng, chỉ S** (B0 không có plan): điều kiện không đạt Đúng thì xem `plan.json`. Ca trong plan sai hoặc thiếu so với đặc tả là **lỗi thiết kế ca**; ca đúng mà mã làm rơi hay làm sai là **lỗi chuyển đổi**. Người quyết cả hai.

**Ba mức độ phủ** (TLBS), báo riêng, không gộp:

| Mức | Nghĩa | Ở đề tài này |
|---|---|---|
| P1 | Có test liên kết | Máy tính theo mã dẫn; chỉ ở phương án đầy đủ, chỉ mô tả (mục 6.1) |
| P2 | Có assertion đúng điều kiện | Chính là "được kiểm đúng" của RQ6 |
| P3 | Lỗi đại diện cho yêu cầu bị phát hiện | **Chưa đo được.** Cặp 2.7.0/2.8.0 không cho biết trước lỗi theo từng yêu cầu nên không có mẫu số "lỗi theo yêu cầu"; chỉ đếm được ca lộ ra (RQ2). Điều kiện không có ca lộ ra không chứng minh gì. Chỉ làm được nếu được dùng lỗi chèn gắn với yêu cầu, do người không xem test soạn. Test chạy qua chỗ lỗi mà không bắt cũng chưa chứng minh oracle sai |

## 4. Giao thức

- Trước khi sinh: lập danh sách (điều kiện, lớp) từ quy tắc trong AC, đối chiếu diễn giải với câu trích và sửa wiki; đánh dấu điều kiện **không suy được oracle chỉ từ đầu vào** (loại khỏi mẫu số, báo số lượng) và chỗ đầu vào tự mâu thuẫn.
- Chọn điều kiện và test ngẫu nhiên theo seed ghi trước, phân tầng API, giao diện; không đưa danh sách chọn vào phiên sinh test.
- Chấm RQ6 xong mới mở kết quả chạy, rồi mới phân loại fail, xem 2.8.0, xem plan. Giấu cấu hình, runId; trộn thứ tự. Làm mù yếu: người chấm là người làm kit, đã duyệt plan của S, và đọc cả bộ test.
- Sau pilot, trước khối chính: đóng băng rubric, cách tính, mẫu số, gắn git tag. Phiên pilot không vào kết luận. Không dùng Claude làm người chấm thứ hai.
- Thống kê như đã duyệt: từng phiên, trung vị, min, max, Â12; không kiểm định. 8 điều kiện mỗi phiên thì mỗi bước là 12,5 điểm %; cùng điều kiện lặp qua nhiều phiên nên không coi các lượt là độc lập.

## 5. Hai phương án khối lượng

Giờ đều là **ước lượng chưa đo**, chưa gồm viết mã và báo cáo. Số điều kiện đơn chưa đếm; giả sử khoảng 40 đơn vị mỗi PBI.

| | **Tối thiểu** (khuyến nghị) | **Đầy đủ** |
|---|---|---|
| RQ | 1, 6, 2, 3, 4 | thêm RQ5, P1 |
| Phiên Claude | 18 mẫu + 2 pilot + khoảng 4 dự phòng, khoảng 24 | như tối thiểu |
| RQ6 theo điều kiện | 8 mỗi PBI, chấm ở cả 6 phiên của PBI: 144 lượt, 3–6 phút | toàn bộ: khoảng 720 lượt, 2–4 phút |
| Mẫu test (kỳ vọng bịa) | 3/phiên, 54 test | 6/phiên, 108 test |
| Độ tin nhãn | tự chấm lại khoảng 20% sau ít nhất 1 tuần | người thứ hai chấm khoảng 20%; đồng ý thô, kappa, ma trận nhãn |
| Giờ: danh sách điều kiện, rubric, chấm pilot | 8–11 | 8–11 |
| Giờ: chấm điều kiện + mẫu test | 10–19 | 29–57 |
| Giờ: chấm lại; tách chặng S | 3–6 | 8–14 |
| Giờ: phân loại fail và thay đổi sau sửa (giả sử 40–80 mục) | 7–13 | 7–13 |
| Giờ: duyệt 9 plan, vận hành 20 mẫu, kiểm transcript | 10–15 | 10–15 |
| Giờ: RQ5 | không | 4–8 |
| **Tổng giờ người** | **khoảng 38–64** | **khoảng 66–118** |

**Việc phải làm, tối thiểu:** (1) prompt B0 cho bước sinh và sửa theo Q3; (2) `generate` và B0 cùng đòi `// spec:` ở mọi assertion; (3) script trong `bench/`: bốc điều kiện và test, gom assertion theo mã dẫn thành phiếu chấm giấu cấu hình, tính số theo hai lớp. Không sửa lõi engine.

**Đầy đủ thêm:** engine giữ nội dung `// spec:` từng assertion, tính P1 và tỉ lệ mã dẫn hợp lệ, xuất cặp assertion trước, sau sửa; cài Schemathesis.

**Chọn tối thiểu thì mất:** tỉ lệ trên toàn bộ đặc tả (chỉ có trên 24 điều kiện được bốc); đồng thuận giữa hai người; P1; mốc không dùng LLM.

**Nếu pilot vượt giờ:** bỏ tách chặng trước, rồi giảm mẫu test. **Nếu thiếu hạn mức:** bỏ PBI 003 (12 mẫu, khoảng 16 phiên); H1 phải viết lại thành "cả 2 PBI" và duyệt **trước** khối chính. Không cắt dưới 3 lần lặp.

## 6. Phản biện hai bản đề xuất (xếp theo mức nghiêm trọng)

1. **Độ phủ theo liên kết chạm trần; cả hai bản chưa thấy.** Kịch bản mà ba PBI trỏ tới (KB-P01–P32, T01–T27, T28–T48), có trong đầu vào, đã dẫn **28/28, 28/28, 25/25** quy tắc nêu ở AC (kiểm bằng script đối chiếu mã). P1 của rq-do-luong không thể là số chính để so S với B0. Cả hai cấu hình còn chép được kịch bản, nên chênh RQ3 có thể nhỏ, và RQ6 đo độ trung thành với wiki, kịch bản, không đo ý định thật của sản phẩm.
2. **Hai bộ nhãn, hai số cho kết quả khác nhau trên cùng dữ liệu.** D1 = K / mọi assertion trừ CB (giữ KQ trong mẫu; đúng kỳ vọng sai nguồn bị tính sai). F1 = Đúng / (Đúng + Trái + Không cơ sở) (loại không phán được). "Tỉ lệ báo động giả" và "TPR" cũng không bù nhau. Đã thay bằng mục 3.
3. **F3 của rq-papers không tính được** theo chính kế hoạch lấy mẫu của nó: cần biết đúng sai trên mọi test. Chấm theo điều kiện giải quyết được.
4. **Lỗi logic ở rq-do-luong 2.6:** chỉ xác nhận lỗi khi assertion là K hoặc SN, loại assertion nới lỏng. App không đạt cả điều lỏng hơn vẫn là lỗi.
5. **B0 thiệt không chỉ ở định dạng chú thích:** helper, luật guard (vi phạm có thể loại cả file), bản chụp giao diện, vòng sửa. Không cho thì chênh RQ1, RQ2 đo hiểu biết về engine. Cho rồi thì RQ3 chỉ đo phương pháp của skill.
6. **Phủ và đúng chỉ tính trên test chạy được** (P1 rq-do-luong) trộn lỗi chạy với lỗi oracle. Dùng hai lớp.
7. **Nhãn QS ("từ hành vi app") đòi bằng chứng sau khi chạy hoặc sửa,** trái chấm mù. Bỏ nhãn; nghi chép hành vi chỉ ghi chú khi có bằng chứng.
8. **n = 3 rất yếu.** Nếu S và B0 không khác nhau, không có giá trị trùng và ba PBI độc lập, quy tắc Â12 của H1 vẫn "được ủng hộ" với xác suất **8%** (tính chính xác: mỗi PBI 0,2 đạt ≥ 0,71; 0,2 rơi ≤ 0,29). Số lỗi nhỏ, hay trùng thì dễ ra "không kết luận được". Thêm H3 trên D1 chỉ thêm cơ hội kết luận nhầm, lại đo thứ skill dạy trực tiếp.
9. **H2:** "số ứng viên lỗi không giảm" phần lớn do engine ép (đổi thân test đang `assertion_failure` thì `rejected`), nên ít thông tin; đọc cùng số kèm của RQ4. Điều kiện thêm "không assertion nào nới lỏng" của rq-do-luong là được-ăn-cả: không lấy.
10. **Giờ người bị tính thiếu:** 28–42 giờ chưa gồm vận hành mẫu; viết mã chưa ước lượng.
11. **RQ2 có thể gần bằng 0** và không bản nào có đường lui (Q4). Phân loại fail khi chưa biết cấu hình; một danh sách lỗi chung để gom trùng giữa các phiên.

Phần giữ lại: của rq-do-luong là đo khớp tách khỏi pass, chấm bản gốc, bốc mẫu có seed, bảng cách số đo bị đánh lừa; của rq-papers là ghi rõ số đo tự định nghĩa và các chỗ trích dẫn gán quá ở PRD, de-tai-rq mục 7 (nên sửa; tôi chưa kiểm lại từng chỗ).

## 7. Kiểm lại bài báo (các bài bản chốt dựa vào nhiều nhất)

| Bài | Khẳng định kiểm | Kết quả |
|---|---|---|
| [SATORI](https://arxiv.org/html/2508.16318v2) | Định nghĩa precision của oracle; P 81,2%, R 68,4% | Khớp. Đáp án do tác giả gán từ OpenAPI; không thấy báo đồng thuận. Oracle theo trường phản hồi nên chỉ tương tự |
| [Khan và cộng sự](https://arxiv.org/html/2605.28321) | FPFT, TPFT, TPR; 92/117 và 116/204 | Khớp. Soi tay, không nêu ai gán hay độ đồng thuận |
| [Req2Test-Bench](https://arxiv.org/html/2610.36584) | Definition 2; câu "coverage overlap"; 82,8% so với 33,8% | Khớp |
| [Konstantinou và cộng sự](https://arxiv.org/html/2410.21136v1) | LLM có xu hướng sinh oracle theo hành vi thực (lý do RQ6 tách khỏi pass) | Có ở bản v1 (GPT-3.5 Turbo, Java). Trang không ghi phiên bản trả tên khác ("Can we find bugs using LLM-generated oracles?"): trích kèm số phiên bản |
| [Baltes và cộng sự](https://arxiv.org/html/2508.15503) | Mốc không dùng LLM; ngưỡng Krippendorff α 0,667 và 0,8 | Khớp. Với ít mẫu chấm lại, α dao động mạnh; báo kèm ma trận nhãn |

Chưa kiểm lại: TESSARA, All Smoke, WFC/WFD, Playwright và các bài còn lại (mức đọc theo rq-papers). TLBS không phải bài đã công bố, không trích như bằng chứng. Trích vào bài nộp thì phải tự đọc bản gốc.
