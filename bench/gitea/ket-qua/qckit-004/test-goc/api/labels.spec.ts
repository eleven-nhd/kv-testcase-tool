import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const REPO = '/api/v1/repos/qa_owner/qa-repo';

async function setup(res, status) {
  if (res.status() !== status) throw new Error(`Dựng dữ liệu thất bại: ${res.url()} trả ${res.status()}, cần ${status}`);
  return res;
}

async function createIssue(api, data) {
  const res = await setup(await api.post(`${REPO}/issues`, { data }), 201);
  return res.json();
}

async function createLabel(api, name, exclusive = false) {
  const res = await setup(await api.post(`${REPO}/labels`, { data: { name, color: '#00aabb', exclusive } }), 201);
  return res.json();
}

async function tryCreateLabel(api, name) {
  const res = await api.post(`${REPO}/labels`, { data: { name, color: '#00aabb', exclusive: true } });
  return res.status() === 201 ? (await res.json()).id : null;
}

async function repoLabelNames(api) {
  const res = await setup(await api.get(`${REPO}/labels`), 200);
  return ((await res.json()) ?? []).map((l) => l.name).sort();
}

async function namesOn(api, number) {
  const res = await setup(await api.get(`${REPO}/issues/${number}`), 200);
  return ((await res.json()).labels ?? []).map((l) => l.name).sort();
}

const kinds = (names) => names.filter((n) => n.startsWith('kind/'));

test('004-api-19 Tạo nhãn bắt buộc name và color', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const before = await repoLabelNames(owner);

  const noColor = await owner.post(`${REPO}/labels`, { data: { name: 'kb-nocolor' } });
  // spec: GIT-R26
  expect(noColor.ok(), `tạo nhãn thiếu color, trả ${noColor.status()}`).toBe(false);
  const noName = await owner.post(`${REPO}/labels`, { data: { color: '#00aabb' } });
  // spec: GIT-R26
  expect(noName.ok(), `tạo nhãn thiếu name, trả ${noName.status()}`).toBe(false);
  // spec: GIT-R26
  expect(await repoLabelNames(owner)).toEqual(before);

  const created = await owner.post(`${REPO}/labels`, { data: { name: 'kb-new', color: '#00aabb' } });
  // spec: GIT-R26
  expect(created.status()).toBe(201);
  // spec: GIT-R26
  expect(await repoLabelNames(owner)).toContain('kb-new');
});

test('004-api-20 Thêm theo id và tên, thay, gỡ một, gỡ hết nhãn trên issue', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const a = await createLabel(owner, 'kb-a');
  await createLabel(owner, 'kb-b');
  await createLabel(owner, 'kb-c');
  const number = (await createIssue(owner, { title: 'KB nhan' })).number;
  const path = `${REPO}/issues/${number}/labels`;

  const addById = await owner.post(path, { data: { labels: [a.id] } });
  // spec: GIT-R28
  expect(addById.status()).toBe(200);
  // spec: GIT-R27; GIT-R28
  expect(await namesOn(owner, number)).toEqual(['kb-a']);

  const addByName = await owner.post(path, { data: { labels: ['kb-b'] } });
  // spec: GIT-R28
  expect(addByName.status()).toBe(200);
  // spec: GIT-R27; GIT-R28
  expect(await namesOn(owner, number)).toEqual(['kb-a', 'kb-b']);

  const removeOne = await owner.delete(`${path}/${a.id}`);
  // spec: GIT-R28
  expect(removeOne.status()).toBe(204);
  // spec: GIT-R28
  expect(await namesOn(owner, number)).toEqual(['kb-b']);

  const replaceById = await owner.put(path, { data: { labels: [a.id] } });
  // spec: GIT-R28
  expect(replaceById.status()).toBe(200);
  // spec: GIT-R27; GIT-R28
  expect(await namesOn(owner, number)).toEqual(['kb-a']);

  const replaceByName = await owner.put(path, { data: { labels: ['kb-b', 'kb-c'] } });
  // spec: GIT-R28
  expect(replaceByName.status()).toBe(200);
  // spec: GIT-R27; GIT-R28
  expect(await namesOn(owner, number)).toEqual(['kb-b', 'kb-c']);

  const clear = await owner.delete(path);
  // spec: GIT-R28
  expect(clear.status()).toBe(204);
  // spec: GIT-R28
  expect(await namesOn(owner, number)).toEqual([]);
});

test('004-api-21 Thêm lần lượt: nhiều nhất một nhãn exclusive mỗi phạm vi, tính theo / cuối', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const bug = await createLabel(owner, 'kind/bug', true);
  const feat = await createLabel(owner, 'kind/feat', true);
  const x = await createLabel(owner, 'a/b/x', true);
  const y = await createLabel(owner, 'a/b/y', true);
  const z = await createLabel(owner, 'a/c/z', true);
  const number = (await createIssue(owner, { title: 'KB scope' })).number;
  const path = `${REPO}/issues/${number}/labels`;
  const history: string[][] = [];

  const first = await owner.post(path, { data: { labels: [bug.id] } });
  // spec: GIT-R27; GIT-R28
  expect(first.status()).toBe(200);
  history.push(await namesOn(owner, number));
  // spec: GIT-R27; GIT-R28
  expect(history[0]).toContain('kind/bug');

  await owner.post(path, { data: { labels: [feat.id] } });
  history.push(await namesOn(owner, number));
  await owner.post(path, { data: { labels: [x.id] } });
  history.push(await namesOn(owner, number));
  await owner.post(path, { data: { labels: [z.id] } });
  history.push(await namesOn(owner, number));
  await owner.post(path, { data: { labels: [y.id] } });
  history.push(await namesOn(owner, number));

  // spec: GIT-R29
  expect(history.filter((names) => names.includes('kind/bug') && names.includes('kind/feat'))).toEqual([]);
  // spec: GIT-R29; GIT-R30
  expect(history.filter((names) => names.includes('a/b/x') && names.includes('a/b/y'))).toEqual([]);
  const final = history[4];
  // spec: GIT-R29; GIT-R30
  expect(final).toContain('a/c/z');
  // spec: GIT-R29; GIT-R30
  expect(final.filter((n) => n.startsWith('a/b/'))).toHaveLength(1);
  // spec: GIT-R29
  expect(kinds(final)).toHaveLength(1);
});

test('004-api-22 Không đưa được hai nhãn exclusive cùng phạm vi qua một request, PUT, lúc tạo issue hoặc theo tên', async () => {
  await seedApp();
  const owner = await apiAs('owner');
  const bug = await createLabel(owner, 'kind/bug', true);
  const feat = await createLabel(owner, 'kind/feat', true);
  const s1 = (await createIssue(owner, { title: 'KB s1' })).number;
  const s2 = (await createIssue(owner, { title: 'KB s2' })).number;
  const s3 = (await createIssue(owner, { title: 'KB s3' })).number;
  const ctl = (await createIssue(owner, { title: 'KB ctl' })).number;
  const labelsOf = (number) => `${REPO}/issues/${number}/labels`;

  const ctlPost = await owner.post(labelsOf(ctl), { data: { labels: [bug.id] } });
  // spec: GIT-R28
  expect(ctlPost.status()).toBe(200);
  // spec: GIT-R28
  expect(await namesOn(owner, ctl)).toContain('kind/bug');
  const ctlPut = await owner.put(labelsOf(ctl), { data: { labels: [bug.id] } });
  // spec: GIT-R28
  expect(ctlPut.status()).toBe(200);
  // spec: GIT-R28
  expect(await namesOn(owner, ctl)).toContain('kind/bug');
  const ctlCreate = await owner.post(`${REPO}/issues`, { data: { title: 'KB ctl2', labels: [bug.id] } });
  // spec: GIT-R13
  expect(ctlCreate.status()).toBe(201);
  // spec: GIT-R13
  expect(await namesOn(owner, (await ctlCreate.json()).number)).toContain('kind/bug');

  await owner.post(labelsOf(s1), { data: { labels: [bug.id, feat.id] } });
  await owner.put(labelsOf(s2), { data: { labels: [bug.id, feat.id] } });
  await owner.post(`${REPO}/issues`, { data: { title: 'KB s4', labels: [bug.id, feat.id] } });
  const seedS3 = await owner.post(labelsOf(s3), { data: { labels: [bug.id] } });
  // spec: GIT-R28
  expect(seedS3.status()).toBe(200);
  // spec: GIT-R28
  expect(await namesOn(owner, s3)).toContain('kind/bug');
  await owner.post(labelsOf(s3), { data: { labels: ['kind/feat'] } });

  // spec: GIT-R29
  expect(kinds(await namesOn(owner, s1)).length, 'POST hai nhãn một request').toBeLessThanOrEqual(1);
  // spec: GIT-R29
  expect(kinds(await namesOn(owner, s2)).length, 'PUT hai nhãn').toBeLessThanOrEqual(1);
  // spec: GIT-R29
  expect(kinds(await namesOn(owner, s3)).length, 'thêm theo tên').toBeLessThanOrEqual(1);
  const all = await (await setup(await owner.get(`${REPO}/issues?state=all`), 200)).json();
  const s4Kinds = all.filter((i) => i.title === 'KB s4').map((i) => kinds((i.labels ?? []).map((l) => l.name)));
  // spec: GIT-R29
  expect(s4Kinds.filter((k) => k.length > 1), 'tạo issue với hai nhãn').toEqual([]);
});

test('004-api-23 Nhãn không phải nhãn phạm vi thì cùng tồn tại được', async () => {
  // assumption: nhãn không exclusive cùng tiền tố, và nhãn có / ở đầu hay cuối, không bị ràng buộc phạm vi (suy từ GIT-R29, GIT-R30)
  await seedApp();
  const owner = await apiAs('owner');
  const n1 = await createLabel(owner, 'n/1');
  const n2 = await createLabel(owner, 'n/2');
  const leading = [await tryCreateLabel(owner, '/kbx'), await tryCreateLabel(owner, '/kby')];
  const trailing = [await tryCreateLabel(owner, 'kbp/'), await tryCreateLabel(owner, 'kbq/')];
  const leadingMade = leading.every((id) => id !== null);
  const trailingMade = trailing.every((id) => id !== null);
  const number = (await createIssue(owner, { title: 'KB khong scope' })).number;
  const path = `${REPO}/issues/${number}/labels`;

  await owner.post(path, { data: { labels: [n1.id] } });
  await owner.post(path, { data: { labels: [n2.id] } });
  if (leadingMade) {
    await owner.post(path, { data: { labels: [leading[0]] } });
    await owner.post(path, { data: { labels: [leading[1]] } });
  }
  if (trailingMade) {
    await owner.post(path, { data: { labels: [trailing[0]] } });
    await owner.post(path, { data: { labels: [trailing[1]] } });
  }

  const names = await namesOn(owner, number);
  const expectedLeading = leadingMade ? ['/kbx', '/kby'] : [];
  const expectedTrailing = trailingMade ? ['kbp/', 'kbq/'] : [];
  // spec: GIT-R29; GIT-R25
  expect(names).toEqual(expect.arrayContaining(['n/1', 'n/2']));
  // spec: GIT-R30
  expect(names.filter((n) => n.startsWith('/')).sort()).toEqual(expectedLeading);
  // spec: GIT-R30
  expect(names.filter((n) => n.endsWith('/')).sort()).toEqual(expectedTrailing);
});
