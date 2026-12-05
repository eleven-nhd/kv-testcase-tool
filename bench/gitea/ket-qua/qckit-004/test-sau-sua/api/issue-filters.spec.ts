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

async function createLabel(api, name) {
  const res = await setup(await api.post(`${REPO}/labels`, { data: { name, color: '#00aabb' } }), 201);
  return res.json();
}

async function createMilestone(api, title) {
  const res = await setup(await api.post(`${REPO}/milestones`, { data: { title } }), 201);
  return res.json();
}

async function titles(api, query) {
  const res = await setup(await api.get(`${REPO}/issues?${query}`), 200);
  return ((await res.json()) ?? []).map((i) => i.title).sort();
}

test('004-api-14 Lọc danh sách issue theo state và type', async () => {
  await seedApp();
  const owner = await apiAs('owner');

  // spec: GIT-R16
  expect(await titles(owner, 'state=open')).toEqual(['QA issue open']);
  // spec: GIT-R16
  expect(await titles(owner, 'state=closed')).toEqual(['QA issue closed']);
  // spec: GIT-R16
  expect(await titles(owner, 'state=all')).toEqual(expect.arrayContaining(['QA issue open', 'QA issue closed']));
  // spec: GIT-R16
  expect(await titles(owner, 'state=all&type=issues')).toEqual(expect.arrayContaining(['QA issue open', 'QA issue closed']));
  const pulls = await titles(owner, 'state=all&type=pulls');
  // spec: GIT-R16
  expect(pulls).not.toContain('QA issue open');
  // spec: GIT-R16
  expect(pulls).not.toContain('QA issue closed');
});

test('004-api-15 Phân trang danh sách issue với x-total-count và Link', async () => {
  // assumption: header Link chứa số trang đích dạng page=<n> trong URL (Q-21)
  await seedApp();
  const owner = await apiAs('owner');
  await createIssue(owner, { title: 'KB page' });

  const page1 = await setup(await owner.get(`${REPO}/issues?state=all&limit=2&page=1`), 200);
  const page2 = await setup(await owner.get(`${REPO}/issues?state=all&limit=2&page=2`), 200);
  const items1 = await page1.json();
  const items2 = await page2.json();

  // spec: GIT-R19
  expect(items1).toHaveLength(2);
  // spec: GIT-R19
  expect(items2).toHaveLength(1);
  // spec: GIT-R19
  expect([...items1, ...items2].map((i) => i.title).sort()).toEqual(['KB page', 'QA issue closed', 'QA issue open']);
  // spec: GIT-R19
  expect(page1.headers()['x-total-count']).toBe('3');
  // spec: GIT-R19
  expect(page2.headers()['x-total-count']).toBe('3');
  // spec: GIT-R19
  expect(page1.headers()['link']).toMatch(/<[^>]*[?&]page=2(?!\d)[^>]*>/);
  // spec: GIT-R19
  expect(page2.headers()['link']).toMatch(/<[^>]*[?&]page=1(?!\d)[^>]*>/);

  const open = await setup(await owner.get(`${REPO}/issues?state=open&limit=1&page=1`), 200);
  // spec: GIT-R19; GIT-R16
  expect(await open.json()).toHaveLength(1);
  // spec: GIT-R19; GIT-R16
  expect(open.headers()['x-total-count']).toBe('2');
  // spec: GIT-R19
  expect(open.headers()['link']).toMatch(/<[^>]+>/);
});

test('004-api-16 labels lấy issue có bất kỳ nhãn nào, bỏ qua nhãn không tồn tại', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const feat = await createLabel(owner, 'kb-feat');
  await createIssue(owner, { title: 'KB feat', labels: [feat.id] });
  await createIssue(owner, { title: 'KB ca hai', labels: [Number(data.labelId), feat.id] });
  await createIssue(owner, { title: 'KB khong nhan' });
  const onlyBug = ['KB ca hai', 'QA issue open'];

  // spec: GIT-R17
  expect(await titles(owner, 'state=all&labels=qa-bug')).toEqual(onlyBug);
  // spec: GIT-R17
  expect(await titles(owner, 'state=all&labels=qa-bug,kb-feat')).toEqual(['KB ca hai', 'KB feat', 'QA issue open']);
  // spec: GIT-R17
  expect(await titles(owner, 'state=all&labels=qa-bug,kb-khong-co')).toEqual(onlyBug);
  // spec: GIT-R17
  expect(await titles(owner, 'state=all&labels=kb-khong-co,qa-bug')).toEqual(onlyBug);
});

test('004-api-17 milestones nhận tên hoặc id, lấy bất kỳ, bỏ qua giá trị không tồn tại', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const milestoneA = await createMilestone(owner, 'KB mA');
  await createIssue(owner, { title: 'KB trong mA', milestone: milestoneA.id });
  await createIssue(owner, { title: 'KB khong ms' });
  const onlyM1 = ['QA issue open'];
  const both = ['KB trong mA', 'QA issue open'];

  // spec: GIT-R18
  expect(await titles(owner, 'state=all&milestones=qa-m1')).toEqual(onlyM1);
  // spec: GIT-R18
  expect(await titles(owner, `state=all&milestones=${data.milestoneId}`)).toEqual(onlyM1);
  // spec: GIT-R18
  expect(await titles(owner, 'state=all&milestones=qa-m1,KB%20mA')).toEqual(both);
  // spec: GIT-R18
  expect(await titles(owner, `state=all&milestones=${data.milestoneId},${milestoneA.id}`)).toEqual(both);
  // spec: GIT-R18
  expect(await titles(owner, 'state=all&milestones=kb-khong-co,qa-m1')).toEqual(onlyM1);
});

test('004-api-18 milestones thử tên trước rồi mới tới id', async () => {
  const data = await seedApp();
  const owner = await apiAs('owner');
  const numeric = await createMilestone(owner, String(data.milestoneId));
  await createIssue(owner, { title: 'KB so', milestone: numeric.id });

  const found = await titles(owner, `state=all&milestones=${data.milestoneId}`);
  // spec: GIT-R18
  expect(found).toContain('KB so');
  // spec: GIT-R18
  expect(found).not.toContain('QA issue open');
});
