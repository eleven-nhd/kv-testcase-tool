# Nghiên cứu app đo và cách đếm lỗi (W4)

Cập nhật 2026-12-05. **Chưa tải, cài hay chạy gì**; mọi kết luận là từ đọc web.

Ký hiệu: **[G]** đã mở trang gốc (qua công cụ đọc trang có tóm tắt; số đếm là xấp xỉ) · **[T]** chỉ thấy đoạn trích tìm kiếm · **[?]** chưa kiểm được hoặc là suy luận.

## 1. Khuyến nghị

| Thứ tự dựng | Repo | Vai trò | Vì sao | Rủi ro chính |
|---|---|---|---|---|
| 1 | **Vikunja** (quản lý công việc, Go + Vue) | **App chính**: API + UI | Một binary chạy trên Windows, SQLite, có endpoint nạp/xóa dữ liệu, nhiều bản sửa lỗi thật | Không phải Node; không dùng được Stryker; spec Swagger 2.0 |
| 2 | **NodeBB** (diễn đàn, Node) | **App dự phòng**: API + UI, mutation | Node 22, OpenAPI 3.0 khoảng 305 path, GPL-3.0 | Cần MongoDB hoặc Redis; khởi động lại mỗi mutant có thể rất chậm [?] |
| 3 (tùy chọn) | **Dolibarr hoặc NetBox qua Defects4REST** | Đáp án do bên thứ ba | 25 và 6 lỗi thật có lệnh dựng bản lỗi/bản sửa | Docker + WSL2; mỗi lỗi một lần dựng riêng |

- **Cách đếm lỗi:** cặp phiên bản của Vikunja (mục 2). Lỗi thật, do người khác tìm và sửa, không ai trong đề tài gieo.
- Nếu NodeBB không dựng được database: thay bằng [Gitea](https://github.com/go-gitea/gitea) (MIT, binary Windows, SQLite), dùng lại đúng cách đếm của Vikunja.
- RealWorld (12 path) và các app nhỏ trong dự án: chỉ chạy thử, không lấy số liệu. Mục 10.1 của SPEC cần sửa theo.

## 2. Cách đếm lỗi: cặp phiên bản

1. App đo là Vikunja **v2.7.0** (2026-10-02). Đối chiếu là **v2.8.0** (2026-11-05). [Releases](https://github.com/go-vikunja/vikunja/releases) [G]
2. Chọn module và viết `pbi.md` **trước khi** đọc changelog bản mới.
3. Sinh test chỉ với mã, đặc tả và app v2.7.0. Đóng băng.
4. Ngoài phiên: chạy bộ đã đóng băng trên cả hai bản, dữ liệu sạch, 3 lần mỗi bản.
5. Ứng viên = test `assertion_failure` ít nhất 2/3 lần ở bản cũ **và** pass ổn định ở bản mới.
6. Người dùng ghép tay mỗi ứng viên với một mục "Bug Fixes" của v2.7.1 hoặc v2.8.0. Không ghép được (đổi tính năng, đổi API) thì không đếm.
7. **Số lỗi phát hiện** = số mục sửa lỗi khác nhau ghép được. Báo kèm số ứng viên bị loại. Fail ở cả hai bản đi vào luồng "nghi lỗi, người xác nhận".

- Quy mô đáp án: khoảng 145 mục (v2.7.1) và 140 mục (v2.8.0), đếm xấp xỉ từ [CHANGELOG](https://raw.githubusercontent.com/go-vikunja/vikunja/main/CHANGELOG.md) [G]. Số mục quan sát được qua API/UI trong một module sẽ ít hơn nhiều, **chưa đếm** [?]. Có thể ra 0 trên một module.
- Muốn có recall: trước khi chạy, gắn nhãn "quan sát được" cho các mục thuộc module đã chọn, làm mẫu số.
- File đáp án để ngoài project. Phiên sinh không được mở GitHub hay changelog mới; kiểm transcript. Báo cáo này cố ý không ghi nội dung lỗi nào.
- Bản sửa phát hành sau 06/2026 nên ít khả năng nằm trong dữ liệu huấn luyện; mã nền thì có thể có. Đối chiếu mốc dữ liệu của model dùng đo [?].

## 3. Ứng viên

Sao, cỡ repo (MB, không phải số dòng mã) và ngày push lấy từ `api.github.com/repos/<owner>/<repo>` ngày 2026-12-04 [G]; các repo có số đều push trong khoảng 2026-11-26 đến 12-04.

| Repo, giấy phép | Sao / cỡ | Đặc tả và UI | Chạy trên máy này; RAM | Reset dữ liệu |
|---|---|---|---|---|
| [Vikunja](https://github.com/go-vikunja/vikunja), AGPL-3.0+ [G] | 6,3k / 177 | [Swagger 2.0](https://try.vikunja.io/api/v1/docs.json) khoảng 129 path, 173 operation [G]; có [API v2](https://try.vikunja.io/api/v2/openapi.json) chưa đếm; UI: [router](https://raw.githubusercontent.com/go-vikunja/vikunja/main/frontend/src/router/index.ts) 67 mục `path:` | [Zip Windows amd64](https://dl.vikunja.io/vikunja/v2.7.0/), UI trong binary, [SQLite mặc định](https://vikunja.io/docs/installing/); RAM không nêu [G] | [Endpoint test](https://raw.githubusercontent.com/go-vikunja/vikunja/main/pkg/routes/api/v1/testing.go) hoặc xóa file db [G] |
| [NodeBB](https://github.com/NodeBB/NodeBB), GPL-3.0 [G] | 15,3k / 116 | OpenAPI 3.0: [read](https://raw.githubusercontent.com/NodeBB/NodeBB/master/public/openapi/read.yaml) 161 path, [write](https://raw.githubusercontent.com/NodeBB/NodeBB/master/public/openapi/write.yaml) 144 path; có UI; số màn hình chưa đếm | Node 22+; MongoDB 5+ hoặc Redis 7.2+ (README nêu cả PostgreSQL); [Windows + MongoDB 8](https://docs.nodebb.org/installing/os/windows/), phụ thuộc có thể cần hơn 512 MB [G] | Xóa database [?] |
| [Gitea](https://github.com/go-gitea/gitea), MIT [G] | 59k / 375 | [Swagger 2.0](https://demo.gitea.com/swagger.v1.json): riêng 10% đầu file đã 65 path, 104 operation; có UI | [Binary Windows](https://docs.gitea.com/installation/install-from-binary), SQLite sẵn, cần Git; [1 GB RAM thường đủ cho nhóm nhỏ](https://docs.gitea.com/) [G] | Xóa thư mục dữ liệu [?] |
| [NetBox](https://github.com/netbox-community/netbox), Apache-2.0 [G] | 22k / 239 | Có UI và REST; số endpoint chưa đếm [?] | [Docker Compose](https://github.com/netbox-community/netbox-docker) [G]; PostgreSQL + Redis/Valkey, RAM từ 2 GB theo hướng dẫn bên thứ ba [T] | Xóa volume [?] |
| [Dolibarr](https://github.com/Dolibarr/dolibarr), GPL-3.0+ [G] | 7,9k / chưa xem | README nêu REST API; không thấy nhắc OpenAPI [?]; có UI | PHP + MariaDB/MySQL/PostgreSQL; qua Defects4REST cần Docker | Theo Defects4REST [?] |
| [Toolshop](https://github.com/testsmith-io/practice-software-testing), [riêng tư, phi thương mại](https://raw.githubusercontent.com/testsmith-io/practice-software-testing/main/LICENSE) [G] | 209 / 62 | [OpenAPI 3.2](https://api.practicesoftwaretesting.com/docs?api-docs.json): ít nhất khoảng 55 path, 85 operation (đọc khoảng 85%); UI Angular | README chỉ hướng dẫn Docker (Laravel); RAM không nêu | `artisan migrate:fresh --seed` [G] |
| [Mealie](https://github.com/mealie-recipes/mealie), AGPL-3.0 [G] | 14k / 460 | [OpenAPI 3.1](https://demo.mealie.io/openapi.json): ít nhất 78 path (đọc 1/4); có UI | README chủ yếu Docker | [?] |
| [NocoDB](https://github.com/nocodb/nocodb), Sustainable Use License [G] | 66k / 1535 | Có UI; đặc tả chưa kiểm [?] | Docker, SQLite mặc định | [?] |
| [Unleash](https://github.com/Unleash/unleash), AGPL-3.0 [G] | 14k / 318 | Có frontend; OpenAPI chưa kiểm [?] | PostgreSQL | [?] |
| [Etherpad](https://github.com/ether/etherpad), Apache-2.0 [G] | 18,6k / 52 | `/api/openapi.json`; số hàm chưa đếm | Đòi Node 24+, pnpm 12+ (máy đang 22.12) | [?] |
| [Cypress RWA](https://github.com/cypress-io/cypress-realworld-app), MIT [G] | chưa xem | **Không thấy OpenAPI**; có UI | Node + file JSON (lowdb) | `yarn db:seed` |
| RealWorld, MIT: [spec](https://raw.githubusercontent.com/realworld-apps/realworld/main/specs/api/openapi.yml), [backend](https://github.com/realworld-apps/nitro-prisma-zod-realworld-example-app), [Angular](https://github.com/realworld-apps/angular-realworld-example-app) [G] | **nhỏ** | OpenAPI 3.1: 12 path, 19 operation; khoảng 9 route UI | Bun + SQLite, hai repo | Xóa db [?] |

Karakeep (AGPL, 31k sao) và Medusa (38k sao, giấy phép API không nhận diện được) mới xem metadata. **Chưa kiểm được cho mọi repo:** đặc tả có đầy đủ và khớp hành vi hay không (phải chạy). Với NodeBB, [test/api.js](https://raw.githubusercontent.com/NodeBB/NodeBB/master/test/api.js) có kiểm spec hợp lệ; phần đối chiếu route chưa đọc.

## 4. Lệnh chạy dự kiến (CHƯA chạy)

```powershell
# Vikunja: giải nén vikunja-v2.7.0-windows-4.0-amd64.exe-full.zip ra ngoài project
$env:VIKUNJA_SERVICE_TESTINGTOKEN = "<chuỗi ngẫu nhiên>"
$env:VIKUNJA_DATABASE_PATH = "C:\qc-apps\run\vikunja.db"   # tên biến suy theo quy ước [?]
.\vikunja.exe web                    # lệnh con web đã đọc [G]; tên file exe [?]; cổng 3456
# reset: DELETE /api/v1/test/all ; nạp: PATCH /api/v1/test/{table} ; header Authorization: <token>

# Defects4REST (trong WSL2, Docker Desktop bật) [G]
pip install -e .
defects4rest checkout -p dolibarr -i <issue> --buggy     # rồi --patched, --clean

# NodeBB [?]: MongoDB 8 dạng service, clone một tag, rồi .\nodebb.bat setup ; .\nodebb.bat start
```

- [Giới hạn tốc độ](https://vikunja.io/docs/config-options/) route chưa đăng nhập của Vikunja: mặc định 10 lần/phút mỗi IP, không tắt được [G]. Test phải dùng lại token, hoặc nâng ngưỡng [?].
- Reset cần header, còn mẫu config ở SPEC 5.1 chỉ có `method`, `path`. Cần thêm header, hoặc reset bằng xóa file db.
- Lấy spec từ chính binary v2.7.0, không dùng bản trên site thử (bản mới hơn). Chưa kiểm skill, engine và Schemathesis với Swagger 2.0 này [?].
- Vikunja có sẵn [Playwright e2e](https://raw.githubusercontent.com/go-vikunja/vikunja/main/frontend/playwright.config.ts) [G]: không cho phiên sinh đọc hay chép.

## 5. Nguồn đáp án lỗi khác

| Nguồn | Điều đọc được | Dùng được không |
|---|---|---|
| [Defects4REST](https://github.com/ANSWER-OSU/Defects4REST) (MIT) [G] | 110 lỗi, 12 dự án: dolibarr 25, podman 23, restcountries 16, seaweedfs 9, netbox 6, nocodb 6, còn lại 3–5. Cần Python 3.9+, Docker, Git, Go 1.16+; Windows cần WSL2 + Docker Desktop. [Bài ICSE 2026](https://dl.acm.org/doi/10.1145/3744916.3787787) [T] | Tốt cho API. Mỗi lỗi một bản dựng, nên một bộ test đóng băng có thể không dùng chung được [?] |
| [Toolshop sprint5-with-bugs](https://github.com/testsmith-io/practice-software-testing/tree/main/sprint5-with-bugs) [G] | README tự nêu hơn 40 lỗi chèn; không thấy danh sách | Phải tự lập danh sách; giấy phép chỉ cho chạy riêng, phi thương mại |
| [Benchmark WebTestPilot](https://sites.google.com/view/webtestpilot/benchmark) [G] | BookStack, Indico, InvoiceNinja, PrestaShop; Docker; [bài](https://arxiv.org/html/2602.11724v1) nói tác giả tự cài lỗi bằng JavaScript, mỗi yêu cầu một lỗi | Chỉ UI. Kho mã ẩn danh không đọc được, giấy phép không nêu [?] |
| Mutation bằng [Stryker](https://stryker-mutator.io/docs/stryker-js/configuration/) [G] | Xem dưới | Chỉ JS/TS (NodeBB); là mutant, không phải lỗi thật |

**Stryker với Playwright ngoài tiến trình:**
- [Danh sách test runner](https://stryker-mutator.io/docs/stryker-js/introduction/) không có Playwright [G]; dùng `command` runner.
- [Mã runner](https://raw.githubusercontent.com/stryker-mutator/stryker-js/master/packages/core/src/test-runner/command-test-runner.ts) truyền mutant đang bật qua biến môi trường [`__STRYKER_ACTIVE_MUTANT__`](https://raw.githubusercontent.com/stryker-mutator/stryker-js/master/packages/api/src/core/instrument.ts) cho tiến trình lệnh [G].
- Vậy **dùng được về nguyên lý** nếu lệnh đó tự khởi động server (đã instrument) rồi mới chạy Playwright, để server thừa hưởng biến. Server chạy sẵn thì mutant không bật [?] (suy luận; không thấy hướng dẫn chính thức).
- `command` runner không có coverage analysis: mỗi mutant chạy cả bộ; `ignoreStatic` cần `perTest` nên không dùng được [G]. Ví dụ giả định 100 mutant x 3 phút = 5 giờ.
- Mã chạy trong trình duyệt không nhận biến môi trường, nên chỉ tính cho phía server [?].

## 6. Dự án và bài gần nhất: định nghĩa

| Nguồn | "Chạy được / hợp lệ" | "Lỗi phát hiện" |
|---|---|---|
| [APITestGenie](https://arxiv.org/html/2409.03838v1) [G] | "Pass & valid": chạy thành công và hợp lệ khi soi tay. Bảng xếp cả "API defect" (12) vào hợp lệ: 31+12 = 43/75 = 57,3%; khoảng 80% với 3 lần thử | Không đếm lỗi riêng lẻ |
| [RESTifAI](https://arxiv.org/html/2512.08706v1) [G] | Xuất collection Postman chạy được; không thấy nêu tỉ lệ | Đếm lỗi 5xx; 200 cho đầu vào sai cũng là lỗi; ở dịch vụ công nghiệp chuyên gia phân Bug/Enhancement/Invalid |
| [RESTestBench](https://arxiv.org/html/2604.25862v1) [G] | Không định nghĩa | Mutation score theo yêu cầu: 228 mutant viết tay, 106 yêu cầu, có RealWorld NestJS |
| [WebTestPilot](https://arxiv.org/html/2602.11724v1) [G] | Task Completion: mọi bước thỏa assertion | Precision/recall theo bước: assertion fail ở trạng thái có lỗi là TP, ở trạng thái đúng là FP |
| [WebTestBench](https://arxiv.org/html/2603.25226) [G] | Không phải script cố định | Phân loại Fail trên checklist chuẩn, LLM làm giám khảo; F1 đầu-cuối dưới 30% |
| [AMoRE](https://arxiv.org/html/2611.37418) [G] | 100 lần khám phá, 63 biên dịch được, 48 hoàn tất lần chạy cặp đầu; "executing" không định nghĩa hình thức | 26 fail, không cái nào được xác nhận là lỗi |
| [arXiv 2503.17837](https://arxiv.org/abs/2503.17837) | Test từ user story: 62/66 biên dịch được [T]; abstract không nêu số [G] | Không thấy |

Trong các nguồn trên **không thấy** định nghĩa "executable rate" trùng với SPEC mục 9. Giữ định nghĩa của SPEC, nêu rõ là tự định nghĩa, báo kèm pass rate. Số lỗi chỉ đáng tin khi có đáp án hoặc người xác nhận.

## 7. Cắt PBI cho vừa gói Pro

Tất cả số dưới đây là ước lượng, pilot phải đo [?].

- Một PBI = một module: khoảng 10–20 operation, 2–3 luồng UI, trần 30–40 ca. Ví dụ với Vikunja: task, chia sẻ và quyền, nhãn và bộ lọc.
- Không nạp cả đặc tả (khoảng 442 nghìn ký tự, cỡ 100 nghìn token). Chỉ đưa `pbi.md`, phần spec của module và thư mục mã liên quan.
- 3 PBI x 2 cấu hình (S, B0) x n=3 = 18 phiên, bằng gói tối thiểu ở SPEC 10.4, chưa gồm pilot. Thiếu hạn mức thì giảm số PBI trước.
- Pilot: 1 PBI API trên Vikunja, đo hạn mức, thời gian, số ứng viên lỗi. UI: thêm 1 PBI sau khi API ổn.
- Chọn module theo quy tắc ghi trước (ví dụ module lõi, mã lớn), không theo số lỗi trong changelog.

## 8. Chưa kiểm được

- Chạy thật, RAM, thời gian khởi động của mọi app. Docker daemon và WSL2 trên máy chưa thử.
- Zip Windows amd64 của Vikunja trước v2.7.0 (trang v2.6.0 đọc được không liệt kê amd64).
- NodeBB: đáp án lỗi thật theo cặp phiên bản yếu hơn (mỗi bản vá gần đây chỉ khoảng 2–8 mục, [CHANGELOG](https://raw.githubusercontent.com/NodeBB/NodeBB/master/CHANGELOG.md) [G]); muốn nhiều phải so bản cách xa hoặc dùng mutation.
- Công cụ mutation cho Go chưa nghiên cứu.
