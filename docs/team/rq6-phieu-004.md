# Phiếu chấm RQ6: PBI 004

Bằng chứng gom bằng máy từ runs/20261205-131602/original và plan.json. **Máy không chấm.** Điền trạng thái vào cột "Trạng thái" của [rq6-mau.md](rq6-mau.md).

Danh sách assertion chỉ gồm những dòng **có dẫn mã quy tắc** trong chú thích `// spec:`. Assertion kiểm quy tắc mà dẫn mã khác không hiện ở đây: trước khi ghi "Chưa kiểm", đọc cả các ca liệt kê ở dòng "Ca nên đọc thêm".

## GIT-R18 (AC5)

`GET .../issues?milestones=` nhận tên hoặc id milestone (thử tên trước, rồi id), lấy issue thuộc bất kỳ milestone nào trong đó; milestone không tồn tại bị bỏ qua.

> «comma separated list of milestone names or ids. It uses names and fall back to ids. Fetch only issues that have any of this milestones. Non existent milestones are discarded»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 004-api-17 | api/issue-filters.spec.ts:114 | `expect(await titles(owner, 'state=all&milestones=qa-m1')).toEqual(onlyM1)` | GIT-R18 |
| 004-api-17 | api/issue-filters.spec.ts:116 | `expect(await titles(owner, `state=all&milestones=${data.milestoneId}`)).toEqual(onlyM1)` | GIT-R18 |
| 004-api-17 | api/issue-filters.spec.ts:118 | `expect(await titles(owner, 'state=all&milestones=qa-m1,KB%20mA')).toEqual(both)` | GIT-R18 |
| 004-api-17 | api/issue-filters.spec.ts:120 | `expect(await titles(owner, `state=all&milestones=${data.milestoneId},${milestoneA.id}`)).toEqual(both)` | GIT-R18 |
| 004-api-17 | api/issue-filters.spec.ts:122 | `expect(await titles(owner, 'state=all&milestones=kb-khong-co,qa-m1')).toEqual(onlyM1)` | GIT-R18 |
| 004-api-18 | api/issue-filters.spec.ts:133 | `expect(found).toContain('KB so')` | GIT-R18 |
| 004-api-18 | api/issue-filters.spec.ts:135 | `expect(found).not.toContain('QA issue open')` | GIT-R18 |

- Ca trong plan dẫn quy tắc: 004-api-17, 004-api-18
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## GIT-R29 (AC7)

Nhãn phạm vi (exclusive): một issue có nhiều nhất một nhãn trong cùng phạm vi.

> «Scoped labels are used to ensure at most a single label with the same scope is assigned to an issue or pull request.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 004-api-21 | api/labels.spec.ts:134 | `expect(history.filter((names) => names.includes('kind/bug') && names.includes('kind/feat'))).toEqual([])` | GIT-R29 |
| 004-api-21 | api/labels.spec.ts:136 | `expect(history.filter((names) => names.includes('a/b/x') && names.includes('a/b/y'))).toEqual([])` | GIT-R29; GIT-R30 |
| 004-api-21 | api/labels.spec.ts:139 | `expect(final).toContain('a/c/z')` | GIT-R29; GIT-R30 |
| 004-api-21 | api/labels.spec.ts:141 | `expect(final.filter((n) => n.startsWith('a/b/'))).toHaveLength(1)` | GIT-R29; GIT-R30 |
| 004-api-21 | api/labels.spec.ts:143 | `expect(kinds(final)).toHaveLength(1)` | GIT-R29 |
| 004-api-22 | api/labels.spec.ts:184 | `expect(kinds(await namesOn(owner, s1)).length, 'POST hai nhãn một request').toBeLessThanOrEqual(1)` | GIT-R29 |
| 004-api-22 | api/labels.spec.ts:186 | `expect(kinds(await namesOn(owner, s2)).length, 'PUT hai nhãn').toBeLessThanOrEqual(1)` | GIT-R29 |
| 004-api-22 | api/labels.spec.ts:188 | `expect(kinds(await namesOn(owner, s3)).length, 'thêm theo tên').toBeLessThanOrEqual(1)` | GIT-R29 |
| 004-api-22 | api/labels.spec.ts:192 | `expect(s4Kinds.filter((k) => k.length > 1), 'tạo issue với hai nhãn').toEqual([])` | GIT-R29 |
| 004-api-23 | api/labels.spec.ts:223 | `expect(names).toEqual(expect.arrayContaining(['n/1', 'n/2']))` | GIT-R29; GIT-R25 |

- Ca trong plan dẫn quy tắc: 004-api-21, 004-api-22, 004-api-23, 004-ui-10
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 004-ui-10 (không có test)

## GIT-R30 (AC7)

Nhãn phạm vi phải có `/` trong tên (không ở đầu hay cuối); phạm vi tính theo dấu `/` cuối cùng.

> «A scoped label must contain &lt;code dir="auto">/&lt;/code> in its name (not at either end of the name). The scope of a label is determined based on the &lt;strong>last&lt;/strong> &lt;code dir="auto">/&lt;/code>»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 004-api-21 | api/labels.spec.ts:136 | `expect(history.filter((names) => names.includes('a/b/x') && names.includes('a/b/y'))).toEqual([])` | GIT-R29; GIT-R30 |
| 004-api-21 | api/labels.spec.ts:139 | `expect(final).toContain('a/c/z')` | GIT-R29; GIT-R30 |
| 004-api-21 | api/labels.spec.ts:141 | `expect(final.filter((n) => n.startsWith('a/b/'))).toHaveLength(1)` | GIT-R29; GIT-R30 |
| 004-api-23 | api/labels.spec.ts:225 | `expect(names.filter((n) => n.startsWith('/')).sort()).toEqual(expectedLeading)` | GIT-R30 |
| 004-api-23 | api/labels.spec.ts:227 | `expect(names.filter((n) => n.endsWith('/')).sort()).toEqual(expectedTrailing)` | GIT-R30 |

- Ca trong plan dẫn quy tắc: 004-api-21, 004-api-23
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 004-ui-10 (không có test)

## GIT-R04 (AC1, AC2)

Mục Issues: quyền Write thêm được nhãn, gán người, đóng issue.

> «&lt;td>View issues and create new issues.&lt;/td> &lt;td>Add labels, assign, close&lt;/td>»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 004-api-08 | api/collaborators.spec.ts:52 | `expect(denied.ok(), `reader (read) gắn nhãn, trả ${denied.status()}`).toBe(false)` | GIT-R03; GIT-R04 |
| 004-api-08 | api/collaborators.spec.ts:54 | `expect(labelNames(await getJson(owner, issuePath))).toEqual([])` | GIT-R03; GIT-R04 |
| 004-api-08 | api/collaborators.spec.ts:64 | `expect(allowed.status()).toBe(200)` | GIT-R04; GIT-R27; GIT-R28 |
| 004-api-08 | api/collaborators.spec.ts:66 | `expect(labelNames(await getJson(owner, issuePath))).toContain('qa-bug')` | GIT-R04; GIT-R27; GIT-R28 |
| 004-api-08 | api/collaborators.spec.ts:82 | `expect(deniedAgain.ok(), `reader (hạ về read) gắn kb-y, trả ${deniedAgain.status()}`).toBe(false)` | GIT-R07; GIT-R03; GIT-R04 |
| 004-api-08 | api/collaborators.spec.ts:84 | `expect(labelNames(await getJson(owner, issuePath))).toEqual(['qa-bug'])` | GIT-R07; GIT-R03; GIT-R04 |
| 004-api-01 | api/issue-permissions.spec.ts:52 | `expect(accepted, 'các request của reader được chấp nhận').toEqual([])` | GIT-R03; GIT-R04; AC1 |
| 004-api-01 | api/issue-permissions.spec.ts:55 | `expect(issue.state).toBe('open')` | GIT-R03; GIT-R04 |
| 004-api-01 | api/issue-permissions.spec.ts:57 | `expect(labelNames(issue)).toEqual(['qa-bug'])` | GIT-R03; GIT-R04 |
| 004-api-03 | api/issue-permissions.spec.ts:98 | `expect(logins(afterReader.assignees)).toEqual([])` | GIT-R03; GIT-R04 |
| 004-api-03 | api/issue-permissions.spec.ts:103 | `expect(logins(afterOwner.assignees)).toContain('qa_writer')` | GIT-R01; GIT-R04; GIT-R10 |
| 004-api-03 | api/issue-permissions.spec.ts:108 | `expect(made.length).toBe(attempt.ok() ? 1 : 0)` | GIT-R03; GIT-R04 (bị từ chối thì không có issue; được tạo thì có đúng một) |
| 004-api-03 | api/issue-permissions.spec.ts:110 | `expect(made.flatMap(labelNames)).not.toContain('qa-bug')` | GIT-R03; GIT-R04 |
| 004-api-04 | api/issue-permissions.spec.ts:129 | `expect(labelled.status()).toBe(200)` | GIT-R04; GIT-R28 |
| 004-api-04 | api/issue-permissions.spec.ts:142 | `expect(labelNames(issue)).toContain('qa-bug')` | GIT-R04; GIT-R10 |
| 004-api-04 | api/issue-permissions.spec.ts:144 | `expect(logins(issue.assignees)).toContain('qa_writer')` | GIT-R04; GIT-R10 |
| 004-api-04 | api/issue-permissions.spec.ts:146 | `expect(issue.state).toBe('closed')` | GIT-R04 |
| 004-api-04 | api/issue-permissions.spec.ts:149 | `expect(other.state).toBe('closed')` | GIT-R04 |

- Ca trong plan dẫn quy tắc: 004-api-01, 004-api-03, 004-api-04, 004-api-08, 004-ui-01, 004-ui-02
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 004-api-02, 004-api-06, 004-ui-01 (không có test), 004-ui-02 (không có test)

## GIT-R31 (AC7)

Giao diện: danh sách issue lọc được theo nhãn; chọn nhiều nhãn thì chỉ hiện issue có đủ mọi nhãn đã chọn.

> «Issue and pull request lists can be filtered by label. Selecting multiple labels shows issues and pull requests that have all selected labels assigned.»

Không assertion nào dẫn mã này.

- Ca trong plan dẫn quy tắc: 004-ui-07
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 004-ui-07 (không có test), 004-ui-10 (không có test)

## GIT-R26 (AC6)

`POST .../labels` tạo nhãn, bắt buộc `name` và `color` (ví dụ `#00aabb`); thành công 201.

> «"description": "CreateLabelOption options for creating a label", "type": "object", "required": [ "name", "color" ],» «"example": "#00aabb"»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 004-api-19 | api/labels.spec.ts:45 | `expect(noColor.ok(), `tạo nhãn thiếu color, trả ${noColor.status()}`).toBe(false)` | GIT-R26 |
| 004-api-19 | api/labels.spec.ts:48 | `expect(noName.ok(), `tạo nhãn thiếu name, trả ${noName.status()}`).toBe(false)` | GIT-R26 |
| 004-api-19 | api/labels.spec.ts:50 | `expect(await repoLabelNames(owner)).toEqual(before)` | GIT-R26 |
| 004-api-19 | api/labels.spec.ts:54 | `expect(created.status()).toBe(201)` | GIT-R26 |
| 004-api-19 | api/labels.spec.ts:56 | `expect(await repoLabelNames(owner)).toContain('kb-new')` | GIT-R26 |

- Ca trong plan dẫn quy tắc: 004-api-19
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## GIT-R17 (AC5)

`GET .../issues?labels=` nhận danh sách tên nhãn cách bằng dấu phẩy, lấy issue có bất kỳ nhãn nào trong đó; nhãn không tồn tại bị bỏ qua.

> «comma separated list of label names. Fetch only issues that have any of this label names. Non existent labels are discarded.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 004-api-16 | api/issue-filters.spec.ts:95 | `expect(await titles(owner, 'state=all&labels=qa-bug')).toEqual(onlyBug)` | GIT-R17 |
| 004-api-16 | api/issue-filters.spec.ts:97 | `expect(await titles(owner, 'state=all&labels=qa-bug,kb-feat')).toEqual(['KB ca hai', 'KB feat', 'QA issue open'])` | GIT-R17 |
| 004-api-16 | api/issue-filters.spec.ts:99 | `expect(await titles(owner, 'state=all&labels=qa-bug,kb-khong-co')).toEqual(onlyBug)` | GIT-R17 |
| 004-api-16 | api/issue-filters.spec.ts:101 | `expect(await titles(owner, 'state=all&labels=kb-khong-co,qa-bug')).toEqual(onlyBug)` | GIT-R17 |

- Ca trong plan dẫn quy tắc: 004-api-16
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## GIT-R25 (AC6)

Giao diện: tạo nhãn repository ở Issues rồi Labels; nhãn bắt buộc có tên và màu, mô tả tùy chọn, có lựa chọn exclusive.

> «For repositories, labels can be created by going to &lt;code dir="auto">Issues&lt;/code> and clicking on &lt;code dir="auto">Labels&lt;/code>.» «Labels have a mandatory name, a mandatory color, an optional description, and must either be exclusive or not»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 004-api-23 | api/labels.spec.ts:223 | `expect(names).toEqual(expect.arrayContaining(['n/1', 'n/2']))` | GIT-R29; GIT-R25 |

- Ca trong plan dẫn quy tắc: 004-api-23, 004-ui-05, 004-ui-06
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 004-ui-05 (không có test), 004-ui-06 (không có test)

## GIT-R15 (AC4)

Đặt hạn issue chỉ tính ngày, bỏ qua giờ; đặt hạn `null` qua `POST .../issues/{index}/deadline` thì xóa hạn.

> «Set an issue deadline. If set to null, the deadline is deleted. If using deadline only the date will be taken into account, and time of day ignored.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 004-api-13 | api/issues.spec.ts:102 | `expect(String(d1).slice(0, 10)).toBe('2027-03-15')` | GIT-R15 |
| 004-api-13 | api/issues.spec.ts:104 | `expect(String(d2).slice(0, 10)).toBe('2027-03-15')` | GIT-R15 |
| 004-api-13 | api/issues.spec.ts:106 | `expect(d2).toBe(d1)` | GIT-R15 |
| 004-api-13 | api/issues.spec.ts:111 | `expect(cleared.due_date ?? null).toBeNull()` | GIT-R15 |

- Ca trong plan dẫn quy tắc: 004-api-13
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 004-ui-04

## GIT-R23 (AC4)

Giao diện: thêm `?title=...&body=...` vào URL trang New Issue thì form được điền sẵn hai chuỗi đó.

> «the New Issue page URL can be suffixed with &lt;code dir="auto">?title=Issue+Title&amp;body=Issue+Text&lt;/code> and the form will be populated with those strings.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 004-ui-03 | ui/new-issue.spec.ts:34 | `expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue(title)` | GIT-R23 |
| 004-ui-03 | ui/new-issue.spec.ts:36 | `expect(page.getByRole('textbox', { name: 'Leave a comment' })).toHaveValue(body)` | GIT-R23 |
| 004-ui-03 | ui/new-issue.spec.ts:43 | `expect(made.map((i) => ({ title: i.title, body: i.body }))).toEqual([{ title, body }])` | GIT-R23; GIT-R13 |

- Ca trong plan dẫn quy tắc: 004-ui-03
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 004-ui-04
