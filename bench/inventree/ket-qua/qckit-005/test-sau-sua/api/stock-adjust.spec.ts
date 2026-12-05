import { test, expect } from '@playwright/test';
import { seedApp, apiAs, userOf } from '../_qc/helpers';

const num = (v: any): number => (v === null || v === undefined || v === '' ? NaN : Number(v));

async function must(pending: Promise<any>): Promise<any> {
  const res = await pending;
  if (!res.ok()) throw new Error(`Gọi API thất bại: ${res.status()} ${res.url()} ${await res.text()}`);
  return res.status() === 204 ? null : res.json();
}

const getStock = (api: any, id: number) => must(api.get(`/api/stock/${id}/`));
const newItem = async (api: any, part: number, quantity: number, location: number) =>
  (await must(api.post('/api/stock/', { data: { part, quantity, location } })))[0];
const auditAll = async (api: any) => (await must(api.get('/api/audit/?limit=100&ordering=-timestamp'))).results;
const auditPks = async (api: any) => (await auditAll(api)).map((e: any) => e.pk);

async function newAuditOf(api: any, item: number, known: number[]): Promise<any[]> {
  return (await auditAll(api)).filter(
    (e: any) =>
      !known.includes(e.pk) &&
      String(e.object_pk) === String(item) &&
      [e.model_type, e.model_label].some((m: any) => String(m ?? '').replace(/[\s._]/g, '').toLowerCase().includes('stockitem')),
  );
}

test('005-api-22 Thêm và bớt tồn cho nhiều item đúng số lượng', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newItem(api, data.componentId, 10, data.warehouseId);
  const b = await newItem(api, data.componentId, 20, data.warehouseId);

  const add = await api.post('/api/stock/add/', { data: { items: [{ pk: a.pk, quantity: '5' }, { pk: b.pk, quantity: '2.5' }] } });
  // spec: INV-R21; stock_add_create
  expect(add.status()).toBe(201);
  // spec: INV-R21
  expect(num((await getStock(api, a.pk)).quantity)).toBe(15);
  // spec: INV-R21
  expect(num((await getStock(api, b.pk)).quantity)).toBe(22.5);

  const remove = await api.post('/api/stock/remove/', { data: { items: [{ pk: a.pk, quantity: '3' }, { pk: b.pk, quantity: '0.5' }] } });
  // spec: INV-R22; stock_remove_create
  expect(remove.status()).toBe(201);
  const afterA = await getStock(api, a.pk);
  const afterB = await getStock(api, b.pk);
  // spec: INV-R22
  expect(num(afterA.quantity)).toBe(12);
  // spec: INV-R22
  expect(num(afterB.quantity)).toBe(22);
  // spec: AC6; INV-R21; INV-R22
  expect(afterA.location).toBe(data.warehouseId);
  // spec: AC6; INV-R21; INV-R22
  expect(afterB.location).toBe(data.warehouseId);
});

test('005-api-23 Mỗi lần thêm, bớt, đếm có mục lịch sử ghi đúng người thực hiện', async () => {
  // assumption: audit log bật (Q-20); mục của stock item nhận ra qua object_pk và model_type/model_label (Q-22); buyer có quyền điều chỉnh (Q-21)
  const data = await seedApp();
  const manager = await apiAs('manager');
  const buyer = await apiAs('buyer');
  const actor = userOf('buyer').username;
  const item = await newItem(manager, data.componentId, 10, data.warehouseId);
  const byBuyer = (entries: any[]) => entries.filter((e: any) => e.actor_username === actor && Boolean(e.timestamp));

  let known = await auditPks(manager);
  const add = await buyer.post('/api/stock/add/', { data: { items: [{ pk: item.pk, quantity: '5' }] } });
  // spec: INV-R21
  expect(add.status()).toBe(201);
  // spec: INV-R21
  expect(num((await getStock(manager, item.pk)).quantity)).toBe(15);
  const added = await newAuditOf(manager, item.pk, known);
  // spec: INV-R26; audit_list
  expect(added.length).toBeGreaterThan(0);
  // spec: INV-R26; AuditLogEntry.actor_username
  expect(byBuyer(added).length).toBeGreaterThan(0);

  known = await auditPks(manager);
  const remove = await buyer.post('/api/stock/remove/', { data: { items: [{ pk: item.pk, quantity: '3' }] } });
  // spec: INV-R22
  expect(remove.status()).toBe(201);
  // spec: INV-R22
  expect(num((await getStock(manager, item.pk)).quantity)).toBe(12);
  const removed = await newAuditOf(manager, item.pk, known);
  // spec: INV-R26; audit_list
  expect(removed.length).toBeGreaterThan(0);
  // spec: INV-R26; AuditLogEntry.actor_username
  expect(byBuyer(removed).length).toBeGreaterThan(0);

  known = await auditPks(manager);
  const count = await buyer.post('/api/stock/count/', { data: { items: [{ pk: item.pk, quantity: '8' }] } });
  // spec: INV-R23
  expect(count.status()).toBe(201);
  // spec: INV-R23
  expect(num((await getStock(manager, item.pk)).quantity)).toBe(8);
  const counted = await newAuditOf(manager, item.pk, known);
  // spec: INV-R26; audit_list
  expect(counted.length).toBeGreaterThan(0);
  // spec: INV-R26; AuditLogEntry.actor_username
  expect(byBuyer(counted).length).toBeGreaterThan(0);
});

test('005-api-24 Item bật Delete on Deplete chỉ bị xóa khi số lượng về 0', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const item = await newItem(api, data.componentId, 10, data.warehouseId);
  await must(api.patch(`/api/stock/${item.pk}/`, { data: { delete_on_deplete: true } }));

  await must(api.post('/api/stock/remove/', { data: { items: [{ pk: item.pk, quantity: '9' }] } }));
  const still = await api.get(`/api/stock/${item.pk}/`);
  // spec: INV-R22; INV-R27
  expect(still.status()).toBe(200);
  // spec: INV-R22; INV-R27
  expect(num((await still.json()).quantity)).toBe(1);

  await must(api.post('/api/stock/remove/', { data: { items: [{ pk: item.pk, quantity: '1' }] } }));
  const gone = await api.get(`/api/stock/${item.pk}/`);
  // spec: INV-R27; KB-I13
  expect(gone.status()).toBe(404);
});

test('005-api-25 Đếm tồn đặt đúng số; chỉ đổi vị trí khi có Location', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newItem(api, data.componentId, 10, data.warehouseId);
  const b = await newItem(api, data.componentId, 20, data.shelfId);
  // spec: INV-R23 (điều kiện đầu)
  expect((await getStock(api, a.pk)).stocktake_date).toBeFalsy();
  // spec: INV-R23 (điều kiện đầu)
  expect((await getStock(api, b.pk)).stocktake_date).toBeFalsy();

  const first = await api.post('/api/stock/count/', { data: { items: [{ pk: a.pk, quantity: '7' }, { pk: b.pk, quantity: '20' }] } });
  // spec: INV-R23
  expect(first.status()).toBe(201);
  const a1 = await getStock(api, a.pk);
  const b1 = await getStock(api, b.pk);
  // spec: INV-R23
  expect([num(a1.quantity), num(b1.quantity)]).toEqual([7, 20]);
  // spec: INV-R24
  expect([a1.location, b1.location]).toEqual([data.warehouseId, data.shelfId]);
  // spec: INV-R23
  expect(a1.stocktake_date).toBeTruthy();
  // spec: INV-R23
  expect(b1.stocktake_date).toBeTruthy();

  await must(api.post('/api/stock/count/', { data: { items: [{ pk: a.pk, quantity: '6' }, { pk: b.pk, quantity: '25' }], location: data.shelfId } }));
  const a2 = await getStock(api, a.pk);
  const b2 = await getStock(api, b.pk);
  // spec: INV-R23
  expect([num(a2.quantity), num(b2.quantity)]).toEqual([6, 25]);
  // spec: INV-R24
  expect([a2.location, b2.location]).toEqual([data.shelfId, data.shelfId]);
});

test('005-api-26 Chuyển nhiều item sang vị trí mới, giữ số lượng; thiếu vị trí bị từ chối', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const bin = await must(api.post('/api/stock/location/', { data: { name: 'KB Bin' } }));
  const a = await newItem(api, data.componentId, 10, data.warehouseId);
  const b = await newItem(api, data.componentId, 20, bin.pk);

  const moved = await api.post('/api/stock/transfer/', { data: { items: [{ pk: a.pk, quantity: '10' }, { pk: b.pk, quantity: '20' }], location: data.shelfId } });
  // spec: INV-R25
  expect(moved.status()).toBe(201);
  const a1 = await getStock(api, a.pk);
  const b1 = await getStock(api, b.pk);
  // spec: INV-R25
  expect([a1.location, b1.location]).toEqual([data.shelfId, data.shelfId]);
  // spec: INV-R25
  expect([num(a1.quantity), num(b1.quantity)]).toEqual([10, 20]);

  const missing = await api.post('/api/stock/transfer/', { data: { items: [{ pk: a.pk, quantity: '10' }] } });
  // spec: StockTransfer.required
  expect(String(missing.status())).toMatch(/^4\d\d$/);
  const a2 = await getStock(api, a.pk);
  // spec: StockTransfer.required
  expect(a2.location).toBe(data.shelfId);
  // spec: StockTransfer.required
  expect(num(a2.quantity)).toBe(10);
});

test('005-api-44 Chuyển nhiều item ghi lịch sử cho từng item', async () => {
  // assumption: audit log bật (Q-20); mục của stock item nhận ra qua object_pk và model_type/model_label (Q-22)
  const data = await seedApp();
  const api = await apiAs('manager');
  const actor = userOf('manager').username;
  const a = await newItem(api, data.componentId, 10, data.warehouseId);
  const b = await newItem(api, data.componentId, 20, data.warehouseId);
  const known = await auditPks(api);

  await must(api.post('/api/stock/transfer/', { data: { items: [{ pk: a.pk, quantity: '10' }, { pk: b.pk, quantity: '20' }], location: data.shelfId } }));

  const forA = await newAuditOf(api, a.pk, known);
  const forB = await newAuditOf(api, b.pk, known);
  // spec: INV-R25; INV-R26; audit_list
  expect(forA.map((e: any) => e.actor_username)).toContain(actor);
  // spec: INV-R25; INV-R26; audit_list
  expect(forB.map((e: any) => e.actor_username)).toContain(actor);
});
