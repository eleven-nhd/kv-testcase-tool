# Chạy app, reset, đăng nhập, dữ liệu test

[Mục lục](index.md) · [Màn hình](man-hinh.md) · [Chưa rõ](chua-ro.md)

## Khởi động

Binary: `external/vikunja/2.7.0/vikunja-v2.7.0-windows-4.0-amd64.exe web` (thư mục `external/` bị git bỏ qua). Chạy trong một thư mục riêng cho mỗi phiên; URL UI `http://localhost:<cổng>/`. Sẵn sàng khi `GET /api/v1/info` trả 200 và `version` là `v2.7.0`.

| Biến môi trường | Giá trị mẫu |
|---|---|
| `VIKUNJA_SERVICE_TESTINGTOKEN` | `wiki-testing-token` |
| `VIKUNJA_DATABASE_TYPE` / `VIKUNJA_DATABASE_PATH` | `sqlite` / `./vikunja.db` |
| `VIKUNJA_FILES_BASEPATH` / `VIKUNJA_LOG_PATH` | `./files` / `./logs` |
| `VIKUNJA_SERVICE_INTERFACE` | `127.0.0.1:3457` |
| `VIKUNJA_SERVICE_PUBLICURL` | `http://localhost:3457/` |
| `VIKUNJA_RATELIMIT_NOAUTHLIMIT` | `10000` (bắt buộc cho test) |
| `VIKUNJA_SERVICE_JWTTTLSHORT` | `3600` (nên đặt) |

## Quy tắc môi trường

- **ENV-R01** [Tài liệu] Route không cần đăng nhập (login, register...) bị giới hạn theo IP mỗi phút, không tắt được.
  [raw](raw/docs_config-options.html) · https://vikunja.io/docs/config-options · «all unauthenticated routes (login, register, password confirmation, email verification, password reset request) per minute. This limit cannot be disabled.»
- **ENV-R02** [Tài liệu] Mặc định giới hạn đó là 10.
  [raw](raw/config.yml.sample.txt) · file: config.yml.sample (v2.7.0) · «# noauthlimit: 10»
- **ENV-R03** [Tài liệu] JWT ngắn hạn mặc định sống 600 giây.
  [raw](raw/config.yml.sample.txt) · file: config.yml.sample (v2.7.0) · «The default is 600 seconds (10 minutes).»
- **ENV-R04** [Tài liệu] Đặt testing token thì bật endpoint `/test/...`; mỗi request phải có header `Authorization: <token>`.
  [raw](raw/config.yml.sample.txt) · file: config.yml.sample (v2.7.0) · «each request made to this endpoint needs to provide an `Authorization: <token>` header with the token from below.»
- **ENV-R05** [Tài liệu] `DELETE /api/v1/test/all` xóa dữ liệu mọi bảng.
  [raw](raw/api-v1-docs.json.txt) · http://localhost:3457/api/v1/docs.json (DELETE /test/all) · «Removes all data from every Vikunja table.»
- **ENV-R06** [Tài liệu] `POST /login` trả JWT để xác thực request sau.
  [raw](raw/api-v1-docs.json.txt) · http://localhost:3457/api/v1/docs.json (POST /login) · «Logs a user in. Returns a JWT-Token to authenticate further requests.»
- **ENV-R07** [Tài liệu] (v1) Sai tên hoặc mật khẩu: 403.
  [raw](raw/api-v1-docs.json.txt) · http://localhost:3457/api/v1/docs.json (POST /login) · «"description": "Invalid username or password."»
- **ENV-R08** [Tài liệu] API token tạo ở Settings > API Tokens, gửi qua header `Authorization`.
  [raw](raw/docs_api-documentation.html) · https://vikunja.io/docs/api-documentation · «Create a token under Settings &gt; API Tokens in Vikunja’s web UI and pass it in the <code>Authorization</code> header»
- **ENV-R09** [Tài liệu] Mỗi trang tối đa 50 mục theo mặc định.
  [raw](raw/config.yml.sample.txt) · file: config.yml.sample (v2.7.0) · «# maxitemsperpage: 50»

## Đã kiểm trên app (không dùng làm kỳ vọng)

- **ENV-O01** [Quan sát: app 2.7.0] Giới hạn tốc độ CÓ chặn thật: 1 register + 9 login được, request thứ 10 sau register trả 429 `Too Many Requests`, `Retry-After: 59`, `X-Ratelimit-Limit: 10`. Đặt `VIKUNJA_RATELIMIT_NOAUTHLIMIT=10000` thì hết chặn.
- **ENV-O07** [Quan sát: app 2.7.0] Với `VIKUNJA_SERVICE_INTERFACE=127.0.0.1:<cổng>`, `fetch` của Node 22 tới `http://localhost:<cổng>` bị `ECONNREFUSED ::1`. Script Node gọi API qua `http://127.0.0.1:<cổng>`; trình duyệt mở `http://localhost:<cổng>` bình thường.
- **ENV-O08** [Quan sát: app 2.7.0] `VIKUNJA_SERVICE_JWTTTLSHORT=3600` có tác dụng (JWT sống 3600 giây).
- **ENV-O09** [Quan sát: app 2.7.0] Giao diện 2.7.0 có gọi `/api/v2/...` (vd `/api/v2/tasks` ở dashboard và tìm nhanh): khi chờ response trong test UI đừng chỉ khớp `/api/v1/`.
- **ENV-O02** [Quan sát: app 2.7.0] Reset: `DELETE /api/v1/test/all` + header `Authorization: wiki-testing-token` (không `Bearer`) trả 200; token sai trả 403.
- **ENV-O03** [Quan sát: app 2.7.0] Reset KHÔNG đặt lại bộ đếm id (user, project, task tiếp tục tăng). Không hardcode id; lấy từ response. Token cũ trả 404/1005; UI đang đăng nhập bị về `/login`.
- **ENV-O04** [Quan sát: app 2.7.0] `POST /register` trả 200. Mật khẩu 7 ký tự và username có dấu cách bị từ chối.
- **ENV-O05** [Quan sát: app 2.7.0] JWT UI lưu ở `localStorage.token`; refresh token là cookie httpOnly `vikunja_refresh_token`, dùng được MỘT lần (lần hai 401/16002). Vì vậy không dùng chung một `storageState` cho nhiều test khi JWT có thể hết hạn: mỗi test tự đăng nhập, hoặc đặt TTL dài.
- **ENV-O06** [Quan sát: app 2.7.0] API token `tk_...` tạo bằng `PUT /tokens` (JWT), body `{title, permissions, expires_at}`; nhóm quyền lấy từ `GET /routes`. Dùng được cho projects/tasks/labels; `GET /user` bằng token này trả 401.

## Đăng nhập

- API: `POST /api/v1/login` `{"username":"qa_owner","password":"Qa-Passw0rd!2026"}` → `token`; gửi `Authorization: Bearer <token>`.
- UI: xem [man-hinh.md](man-hinh.md) mục Đăng nhập. Nên đặt `locale: 'en-US'` và `timezoneId` cố định (vd `Asia/Ho_Chi_Minh`).

## Dữ liệu test mẫu

| Mã | Nội dung |
|---|---|
| D1 | user `qa_owner`, email `qa_owner@example.test`, mật khẩu `Qa-Passw0rd!2026` |
| D2 | user `qa_writer` (quyền 1), `qa_reader` (quyền 0), cùng mật khẩu, được chia sẻ DP1 |
| DP1 | project `{"title":"QA Du an","identifier":"QA","description":"Du an mau"}` |
| DP2 | project con `{"title":"QA Con","parent_project_id":<DP1>}` |
| DT1 | `{"title":"QA viec co han","due_date":"2030-01-15T09:00:00Z","priority":3,"description":"<p>mo ta mau</p>"}` |
| DT2 | `{"title":"QA viec qua han","due_date":"2020-01-15T09:00:00Z","priority":5}` |
| DT3 | `{"title":"QA viec da xong","done":true}` |
| DL1 | label `{"title":"qa-nhan","hex_color":"e8445a"}` gắn vào DT1 |

Script seed đã chạy thành công trên app 2.7.0 (`node seed.mjs`):

```js
// seed.mjs
const B = 'http://127.0.0.1:3457/api/v1', PW = 'Qa-Passw0rd!2026';
async function api(method, path, body, auth) {
  const r = await fetch(B + path, { method, headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: auth }) }, body: body && JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(`${method} ${path} ${r.status} ${JSON.stringify(j)}`);
  console.log(method, path, r.status);
  return j;
}
await api('DELETE', '/test/all', undefined, 'wiki-testing-token');
for (const u of ['qa_owner', 'qa_writer', 'qa_reader']) await api('POST', '/register', { username: u, email: `${u}@example.test`, password: PW });
const { token } = await api('POST', '/login', { username: 'qa_owner', password: PW });
const A = `Bearer ${token}`;
const p1 = await api('PUT', '/projects', { title: 'QA Du an', identifier: 'QA', description: 'Du an mau' }, A);
const p2 = await api('PUT', '/projects', { title: 'QA Con', parent_project_id: p1.id }, A);
const t1 = await api('PUT', `/projects/${p1.id}/tasks`, { title: 'QA viec co han', due_date: '2030-01-15T09:00:00Z', priority: 3, description: '<p>mo ta mau</p>' }, A);
const t2 = await api('PUT', `/projects/${p1.id}/tasks`, { title: 'QA viec qua han', due_date: '2020-01-15T09:00:00Z', priority: 5 }, A);
const t3 = await api('PUT', `/projects/${p1.id}/tasks`, { title: 'QA viec da xong', done: true }, A);
const l1 = await api('PUT', '/labels', { title: 'qa-nhan', hex_color: 'e8445a' }, A);
await api('PUT', `/tasks/${t1.id}/labels`, { label_id: l1.id }, A);
await api('PUT', `/projects/${p1.id}/users`, { username: 'qa_writer', permission: 1 }, A);
await api('PUT', `/projects/${p1.id}/users`, { username: 'qa_reader', permission: 0 }, A);
const list = p1.views.find((v) => v.view_kind === 'list').id;
console.log(JSON.stringify({ project: p1.id, child: p2.id, listView: list, tasks: [t1.id, t2.id, t3.id], label: l1.id }));
```

Dữ liệu biên (đã gửi thử, xem kết quả ở các mục Quan sát): title project 250 và 251 ký tự; identifier 10 và 11 ký tự; priority 0, 5, 6, -1; percent_done 0.5, 1, 1.5, -0.1; due `2027-01-31T10:00:00Z` với `repeat_mode:1`; 55 task (3 task `done:true`) để thử phân trang.
