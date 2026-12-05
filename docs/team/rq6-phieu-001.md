# Phiếu chấm RQ6: PBI 001

Bằng chứng gom bằng máy từ runs/20261205-040022/original và plan.json. **Máy không chấm.** Điền trạng thái vào cột "Trạng thái" của [rq6-mau.md](rq6-mau.md).

Danh sách assertion chỉ gồm những dòng **có dẫn mã quy tắc** trong chú thích `// spec:`. Assertion kiểm quy tắc mà dẫn mã khác không hiện ở đây: trước khi ghi "Chưa kiểm", đọc cả các ca liệt kê ở dòng "Ca nên đọc thêm".

## PRJ-R06 (AC2)

Title rỗng bị từ chối (mã lỗi 3005).

> «<td>3005</td><td>400</td><td>The project title cannot be empty.</td>»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-05 | api/projects-create.spec.ts:106 | `expect(empty).not.toBeOK()` | PRJ-R05, PRJ-R06 |
| 001-api-05 | api/projects-create.spec.ts:114 | `expect((await after.json()).items.map((p: any) => p.id).sort()).toEqual(idsBefore)` | PRJ-R05, PRJ-R06 |
| 001-api-06 | api/projects-create.spec.ts:124 | `expect(empty).not.toBeOK()` | PRJ-R05, PRJ-R06 |
| 001-api-06 | api/projects-create.spec.ts:128 | `expect((await readAfterEmpty.json()).title).toBe('QA Du an')` | PRJ-R05, PRJ-R06 |
| 001-ui-02 | ui/project-edit.spec.ts:69 | `expect((await read.json()).title).toBe('QA Du an')` | PRJ-R06 |

- Ca trong plan dẫn quy tắc: 001-api-05, 001-api-06, 001-ui-02
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## PRJ-R09 (AC3)

Trùng identifier trả lỗi 3007.

> «<td>3007</td><td>400</td><td>A project with this identifier already exists.</td>»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-09 | api/projects-create.spec.ts:197 | `expect(await errorCode(duplicated)).toBe(3007)` | PRJ-R09 |
| 001-api-10 | api/projects-create.spec.ts:218 | `expect(await errorCode(patched)).toBe(3007)` | PRJ-R09 |

- Ca trong plan dẫn quy tắc: 001-api-09, 001-api-10
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## PRJ-R21 (AC9)

Không archive được project đang là project mặc định của một người dùng (3013).

> «This project cannot be archived because a user has set it as their default project.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-29 | api/projects-archive.spec.ts:164 | `expect(patched).not.toBeOK()` | PRJ-R21, AC9 |
| 001-api-29 | api/projects-archive.spec.ts:166 | `expect(await errorCode(patched)).toBe(3013)` | PRJ-R21, AC9 |
| 001-api-29 | api/projects-archive.spec.ts:171 | `expect((await read.json()).is_archived).toBe(false)` | PRJ-R21 |
| 001-api-30 | api/projects-archive.spec.ts:188 | `expect(patched).not.toBeOK()` | PRJ-R21 |
| 001-api-30 | api/projects-archive.spec.ts:190 | `expect(await errorCode(patched)).toBe(3013)` | PRJ-R21 |
| 001-api-30 | api/projects-archive.spec.ts:195 | `expect((await read.json()).is_archived).toBe(false)` | PRJ-R21 |

- Ca trong plan dẫn quy tắc: 001-api-29, 001-api-30
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 001-api-31

## PRJ-R18 (AC8)

Bỏ lưu trữ được từ cùng menu.

> «You can unarchive it later from the same menu.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-28 | api/projects-archive.spec.ts:136 | `expect(unarchived.status()).toBe(200)` | PRJ-R18, patch-projects-read |
| 001-api-28 | api/projects-archive.spec.ts:141 | `expect((await list.json()).items.map((p: any) => p.id)).toContain(data.dp1)` | PRJ-R18, PRJ-R20 |
| 001-api-28 | api/projects-archive.spec.ts:145 | `expect(created.status()).toBe(201)` | PRJ-R18, tasks-create |
| 001-api-28 | api/projects-archive.spec.ts:148 | `expect(patched.status()).toBe(200)` | PRJ-R18, patch-tasks-read |
| 001-ui-07 | ui/project-lifecycle.spec.ts:87 | `expect.poll(async () => (await (await owner.get(`${API}/projects/${data.dp1}`)).json()).is_archived).toBe(false)` | PRJ-R18 |
| 001-ui-07 | ui/project-lifecycle.spec.ts:91 | `expect(page.getByRole('navigation', { name: 'Projects', exact: true }).getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible()` | PRJ-R18, PRJ-R17 |
| 001-ui-07 | ui/project-lifecycle.spec.ts:97 | `expect(main.getByRole('link', { name: 'sau bo luu tru', exact: true })).toBeVisible()` | PRJ-R18 |
| 001-ui-07 | ui/project-lifecycle.spec.ts:99 | `expect.poll(async () => (await (await owner.get(`${API}/projects/${data.dp1}/tasks`)).json()).items.map((t: any) => t.title)).toContain('sau bo luu tru')` | PRJ-R18 |

- Ca trong plan dẫn quy tắc: 001-api-28, 001-ui-07
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## PRJ-R14 (AC5)

Project không thể là con của chính nó (3010).

> «<td>3010</td><td>412</td><td>This project cannot be a child of itself.</td>»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-15 | api/projects-hierarchy.spec.ts:81 | `expect(patched).not.toBeOK()` | PRJ-R14 |
| 001-api-15 | api/projects-hierarchy.spec.ts:83 | `expect(await errorCode(patched)).toBe(3010)` | PRJ-R14 |
| 001-api-15 | api/projects-hierarchy.spec.ts:88 | `expect((await read.json()).parent_project_id).toBe(0)` | PRJ-R14, schema Project.parent_project_id |

- Ca trong plan dẫn quy tắc: 001-api-15
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## PRJ-R02 (AC1)

(v2) Người tạo trở thành owner.

> «Creates a project; the authenticated user becomes its owner.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-01 | api/projects-create.spec.ts:26 | `expect(project.owner.username).toBe('qa_owner')` | PRJ-R02 |
| 001-ui-01 | ui/project-edit.spec.ts:26 | `expect(sidebar.getByRole('link', { name: 'UI Du an moi', exact: true })).toBeVisible()` | AC1, PRJ-R02 |
| 001-ui-01 | ui/project-edit.spec.ts:36 | `expect(read.status()).toBe(200)` | AC1, PRJ-R02 |
| 001-ui-01 | ui/project-edit.spec.ts:41 | `expect(project.owner.username).toBe('qa_owner')` | PRJ-R02 |

- Ca trong plan dẫn quy tắc: 001-api-01, 001-ui-01
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## PRJ-R17 (AC7)

Archive ẩn project khỏi các view làm việc chính và làm nó chỉ đọc.

> «Archiving hides a project from the main working views and makes it read-only.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-25 | api/projects-archive.spec.ts:24 | `expect(((await list.json()).items ?? []).map((p: any) => p.id)).not.toContain(data.dp1)` | PRJ-R20, PRJ-R17 |
| 001-api-25 | api/projects-archive.spec.ts:33 | `expect(project.status()).toBe(200)` | PRJ-R17 |
| 001-api-25 | api/projects-archive.spec.ts:36 | `expect(task.status()).toBe(200)` | PRJ-R17 |
| 001-api-26 | api/projects-archive.spec.ts:87 | `expect.soft(((await tasksAfter.json()).items ?? []).map((t: any) => t.id).sort()).toEqual(taskIdsBefore)` | PRJ-R19, PRJ-R17 |
| 001-api-26 | api/projects-archive.spec.ts:91 | `expect.soft(dt1.status()).toBe(200)` | PRJ-R19, PRJ-R17 |
| 001-ui-05 | ui/project-lifecycle.spec.ts:37 | `expect.poll(async () => (await (await owner.get(`${API}/projects/${data.dp1}`)).json()).is_archived).toBe(true)` | PRJ-R17 |
| 001-ui-05 | ui/project-lifecycle.spec.ts:43 | `expect(inSidebar).toHaveCount(0)` | PRJ-R17 |
| 001-ui-06 | ui/project-lifecycle.spec.ts:56 | `expect(main.getByRole('link', { name: 'QA viec co han', exact: true })).toBeVisible()` | PRJ-R17 (chỉ đọc, vẫn xem được) |
| 001-ui-06 | ui/project-lifecycle.spec.ts:70 | `expect((await tasks.json()).items.map((t: any) => t.id).sort()).toEqual([data.dt1, data.dt2, data.dt3].sort())` | PRJ-R19, PRJ-R17 |
| 001-ui-07 | ui/project-lifecycle.spec.ts:91 | `expect(page.getByRole('navigation', { name: 'Projects', exact: true }).getByRole('link', { name: 'QA Du an', exact: true })).toBeVisible()` | PRJ-R18, PRJ-R17 |

- Ca trong plan dẫn quy tắc: 001-api-25, 001-api-26, 001-ui-05, 001-ui-06, 001-ui-07
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## PRJ-R05 (AC2)

(v2) `title` dài 1..250 ký tự.

> «"title":{"description":"The title of the project. You'll see this in the overview.","maxLength":250,"minLength":1,"type":"string"}»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-04 | api/projects-create.spec.ts:74 | `expect(createdMin.status()).toBe(201)` | PRJ-R05, projects-create |
| 001-api-04 | api/projects-create.spec.ts:77 | `expect(createdMax.status()).toBe(201)` | PRJ-R05, projects-create |
| 001-api-04 | api/projects-create.spec.ts:83 | `expect(min.title).toBe(titleMin)` | PRJ-R05 |
| 001-api-04 | api/projects-create.spec.ts:85 | `expect(min.title).toHaveLength(1)` | PRJ-R05 |
| 001-api-04 | api/projects-create.spec.ts:91 | `expect(max.title).toBe(titleMax)` | PRJ-R05 |
| 001-api-04 | api/projects-create.spec.ts:93 | `expect(max.title).toHaveLength(250)` | PRJ-R05 |
| 001-api-05 | api/projects-create.spec.ts:106 | `expect(empty).not.toBeOK()` | PRJ-R05, PRJ-R06 |
| 001-api-05 | api/projects-create.spec.ts:109 | `expect(tooLong).not.toBeOK()` | PRJ-R05 |
| 001-api-05 | api/projects-create.spec.ts:114 | `expect((await after.json()).items.map((p: any) => p.id).sort()).toEqual(idsBefore)` | PRJ-R05, PRJ-R06 |
| 001-api-06 | api/projects-create.spec.ts:124 | `expect(empty).not.toBeOK()` | PRJ-R05, PRJ-R06 |
| 001-api-06 | api/projects-create.spec.ts:128 | `expect((await readAfterEmpty.json()).title).toBe('QA Du an')` | PRJ-R05, PRJ-R06 |
| 001-api-06 | api/projects-create.spec.ts:132 | `expect(tooLong).not.toBeOK()` | PRJ-R05 |
| 001-api-06 | api/projects-create.spec.ts:136 | `expect((await readAfterLong.json()).title).toBe('QA Du an')` | PRJ-R05 |

- Ca trong plan dẫn quy tắc: 001-api-04, 001-api-05, 001-api-06
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## PRJ-R23 (AC10)

(v2) Xóa project xóa luôn task, view, bucket và project con.

> «Deletes a project together with its tasks, views, buckets and child projects.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-34 | api/projects-delete.spec.ts:103 | `expect(read.status()).toBe(404)` | PRJ-R16, PRJ-R23 |
| 001-api-35 | api/projects-delete.spec.ts:128 | `expect(dp1.status()).toBe(404)` | PRJ-R23, PRJ-R16 |
| 001-api-35 | api/projects-delete.spec.ts:133 | `expect(dp2.status()).toBe(404)` | PRJ-R23, PRJ-R16 |
| 001-api-35 | api/projects-delete.spec.ts:138 | `expect(gc.status()).toBe(404)` | PRJ-R23, PRJ-R16 |
| 001-api-35 | api/projects-delete.spec.ts:144 | `expect(views).not.toBeOK()` | PRJ-R23 |
| 001-api-35 | api/projects-delete.spec.ts:147 | `expect(buckets).not.toBeOK()` | PRJ-R23 |
| 001-api-35 | api/projects-delete.spec.ts:150 | `expect(childViews).not.toBeOK()` | PRJ-R23 |
| 001-api-36 | api/projects-delete.spec.ts:167 | `expect(dt1.status()).toBe(404)` | PRJ-R23, TSK-R29 |
| 001-api-36 | api/projects-delete.spec.ts:172 | `expect(dt2.status()).toBe(404)` | PRJ-R23, TSK-R29 |
| 001-api-36 | api/projects-delete.spec.ts:177 | `expect(dt3.status()).toBe(404)` | PRJ-R23, TSK-R29 |
| 001-api-36 | api/projects-delete.spec.ts:182 | `expect(inChild.status()).toBe(404)` | PRJ-R23, TSK-R29 |
| 001-ui-08 | ui/project-lifecycle.spec.ts:119 | `expect.poll(async () => (await owner.get(`${API}/projects/${data.dp1}`)).status()).toBe(404)` | PRJ-R23 |
| 001-ui-08 | ui/project-lifecycle.spec.ts:125 | `expect(sidebar.getByRole('link', { name: 'QA Du an', exact: true })).toHaveCount(0)` | PRJ-R23 |
| 001-ui-08 | ui/project-lifecycle.spec.ts:127 | `expect(sidebar.getByRole('link', { name: 'QA Con', exact: true })).toHaveCount(0)` | PRJ-R23 |
| 001-ui-08 | ui/project-lifecycle.spec.ts:131 | `expect(dp1.status()).toBe(404)` | PRJ-R23, PRJ-R16 |
| 001-ui-08 | ui/project-lifecycle.spec.ts:136 | `expect(dp2.status()).toBe(404)` | PRJ-R23, PRJ-R16 |

- Ca trong plan dẫn quy tắc: 001-api-34, 001-api-35, 001-api-36, 001-ui-08
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## PRJ-R16 (AC5)

Project không tồn tại trả 404, mã 3001.

> «<td>3001</td><td>404</td><td>The project does not exist.</td>»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 001-api-34 | api/projects-delete.spec.ts:103 | `expect(read.status()).toBe(404)` | PRJ-R16, PRJ-R23 |
| 001-api-34 | api/projects-delete.spec.ts:105 | `expect(await errorCode(read)).toBe(3001)` | PRJ-R16 |
| 001-api-35 | api/projects-delete.spec.ts:128 | `expect(dp1.status()).toBe(404)` | PRJ-R23, PRJ-R16 |
| 001-api-35 | api/projects-delete.spec.ts:130 | `expect(await errorCode(dp1)).toBe(3001)` | PRJ-R16 |
| 001-api-35 | api/projects-delete.spec.ts:133 | `expect(dp2.status()).toBe(404)` | PRJ-R23, PRJ-R16 |
| 001-api-35 | api/projects-delete.spec.ts:135 | `expect(await errorCode(dp2)).toBe(3001)` | PRJ-R16 |
| 001-api-35 | api/projects-delete.spec.ts:138 | `expect(gc.status()).toBe(404)` | PRJ-R23, PRJ-R16 |
| 001-api-35 | api/projects-delete.spec.ts:140 | `expect(await errorCode(gc)).toBe(3001)` | PRJ-R16 |
| 001-api-18 | api/projects-hierarchy.spec.ts:135 | `expect(read.status()).toBe(404)` | PRJ-R16 |
| 001-api-18 | api/projects-hierarchy.spec.ts:137 | `expect(await errorCode(read)).toBe(3001)` | PRJ-R16 |
| 001-ui-08 | ui/project-lifecycle.spec.ts:131 | `expect(dp1.status()).toBe(404)` | PRJ-R23, PRJ-R16 |
| 001-ui-08 | ui/project-lifecycle.spec.ts:133 | `expect((await dp1.json()).code).toBe(3001)` | PRJ-R16 |
| 001-ui-08 | ui/project-lifecycle.spec.ts:136 | `expect(dp2.status()).toBe(404)` | PRJ-R23, PRJ-R16 |
| 001-ui-08 | ui/project-lifecycle.spec.ts:138 | `expect((await dp2.json()).code).toBe(3001)` | PRJ-R16 |

- Ca trong plan dẫn quy tắc: 001-api-18, 001-api-34, 001-api-35, 001-ui-08
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có
