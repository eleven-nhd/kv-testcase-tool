import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const num = (v: any): number => (v === null || v === undefined || v === '' ? NaN : Number(v));

async function must(pending: Promise<any>): Promise<any> {
  const res = await pending;
  if (!res.ok()) throw new Error(`Gọi API thất bại: ${res.status()} ${res.url()} ${await res.text()}`);
  return res.status() === 204 ? null : res.json();
}

const getStock = (api: any, id: number) => must(api.get(`/api/stock/${id}/`));
const stockOfPart = async (api: any, part: number) =>
  (await must(api.get(`/api/stock/?part=${part}&limit=100`))).results;
const newItem = async (api: any, part: number, quantity: number, location: number, extra: Record<string, any> = {}) =>
  (await must(api.post('/api/stock/', { data: { part, quantity, location, ...extra } })))[0];
const merge = (api: any, items: number[], location: number, flags: Record<string, any> = {}) =>
  api.post('/api/stock/merge/', { data: { items: items.map((item) => ({ item })), location, ...flags } });
const quantitiesAt = async (api: any, part: number, location: number) =>
  (await stockOfPart(api, part)).filter((s: any) => s.location === location).map((s: any) => num(s.quantity));

async function snapshot(api: any): Promise<any[]> {
  const rows = (await must(api.get('/api/stock/?limit=100'))).results;
  return rows
    .map((s: any) => ({ pk: s.pk, part: s.part, quantity: num(s.quantity), location: s.location, serial: s.serial || null }))
    .sort((a: any, b: any) => a.pk - b.pk);
}

test('005-api-27 Gộp ba item cộng đúng số lượng tại vị trí chọn', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newItem(api, data.componentId, 4, data.warehouseId);
  const b = await newItem(api, data.componentId, 6, data.warehouseId);
  const c = await newItem(api, data.componentId, 5, data.warehouseId);
  const total = async () => (await stockOfPart(api, data.componentId)).reduce((sum: number, s: any) => sum + num(s.quantity), 0);
  const before = await total();

  const res = await merge(api, [a.pk, b.pk, c.pk], data.shelfId);
  // spec: INV-R28; stock_merge_create
  expect(res.status()).toBe(201);
  // spec: INV-R28; stock_merge_create
  expect(await quantitiesAt(api, data.componentId, data.shelfId)).toContain(15);
  // spec: INV-R28; AC7
  expect(await total()).toBe(before);
});

test('005-api-28 Không gộp item với chính nó hoặc khác part', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newItem(api, data.componentId, 4, data.warehouseId);
  const b = await newItem(api, data.componentId, 6, data.warehouseId);
  const before = await snapshot(api);

  const self = await merge(api, [a.pk, a.pk], data.shelfId);
  // spec: INV-R28; AC7
  expect(String(self.status())).toMatch(/^4\d\d$/);
  // spec: INV-R28; AC7
  expect(await snapshot(api)).toEqual(before);

  const repeated = await merge(api, [a.pk, b.pk, a.pk], data.shelfId);
  // spec: INV-R28; AC7
  expect(String(repeated.status())).toMatch(/^4\d\d$/);
  // spec: INV-R28; AC7
  expect(await snapshot(api)).toEqual(before);

  const mixed = await merge(api, [a.pk, data.assemblyStockId], data.shelfId);
  // spec: INV-R28; AC7
  expect(String(mixed.status())).toMatch(/^4\d\d$/);
  // spec: INV-R28; AC7
  expect(await snapshot(api)).toEqual(before);
});

test('005-api-29 Không gộp item có serial', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const part = await must(api.post('/api/part/', { data: { name: 'KB Serial', description: 'KB Serial', category: data.categoryId, trackable: true } }));
  await must(api.post('/api/stock/', { data: { part: part.pk, quantity: 2, location: data.warehouseId, serial_numbers: '1,2' } }));
  const plain = await newItem(api, part.pk, 3, data.warehouseId);
  const items = await stockOfPart(api, part.pk);
  const s1 = items.find((s: any) => String(s.serial) === '1');
  const s2 = items.find((s: any) => String(s.serial) === '2');
  const before = await snapshot(api);
  const flags = { allow_mismatched_status: true, allow_mismatched_suppliers: true };

  const both = await merge(api, [s1.pk, s2.pk], data.shelfId, flags);
  // spec: INV-R30; AC7
  expect(String(both.status())).toMatch(/^4\d\d$/);
  // spec: INV-R30; AC7
  expect(await snapshot(api)).toEqual(before);

  const withPlain = await merge(api, [s1.pk, plain.pk], data.shelfId, flags);
  // spec: INV-R30; AC7
  expect(String(withPlain.status())).toMatch(/^4\d\d$/);
  // spec: INV-R30; AC7
  expect(await snapshot(api)).toEqual(before);
});

test('005-api-30 Gộp item khác trạng thái chỉ được khi cho phép khác trạng thái', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newItem(api, data.componentId, 4, data.warehouseId);
  const b = await newItem(api, data.componentId, 6, data.warehouseId);
  await must(api.post('/api/stock/change_status/', { data: { items: [b.pk], status: 55 } }));

  const noFlag = await merge(api, [a.pk, b.pk], data.shelfId);
  // spec: INV-R29; AC7
  expect(String(noFlag.status())).toMatch(/^4\d\d$/);
  // spec: INV-R29; AC7
  expect([num((await getStock(api, a.pk)).quantity), num((await getStock(api, b.pk)).quantity)]).toEqual([4, 6]);

  const wrongFlag = await merge(api, [a.pk, b.pk], data.shelfId, { allow_mismatched_suppliers: true });
  // spec: INV-R29; AC7
  expect(String(wrongFlag.status())).toMatch(/^4\d\d$/);
  // spec: INV-R29; AC7
  expect([num((await getStock(api, a.pk)).quantity), num((await getStock(api, b.pk)).quantity)]).toEqual([4, 6]);

  const allowed = await merge(api, [a.pk, b.pk], data.shelfId, { allow_mismatched_status: true });
  // spec: INV-R29; INV-R28
  expect(allowed.status()).toBe(201);
  // spec: INV-R29; INV-R28
  expect(await quantitiesAt(api, data.componentId, data.shelfId)).toContain(10);
});

test('005-api-31 Gộp item khác supplier part chỉ được khi cho phép khác supplier', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const alt = await must(api.post('/api/company/part/', { data: { part: data.componentId, supplier: data.supplierId, SKU: 'KB-ALT' } }));
  const a = await newItem(api, data.componentId, 4, data.warehouseId, { supplier_part: data.supplierPartId });
  const b = await newItem(api, data.componentId, 6, data.warehouseId, { supplier_part: alt.pk });

  const noFlag = await merge(api, [a.pk, b.pk], data.shelfId);
  // spec: INV-R29; AC7
  expect(String(noFlag.status())).toMatch(/^4\d\d$/);
  // spec: INV-R29; AC7
  expect([num((await getStock(api, a.pk)).quantity), num((await getStock(api, b.pk)).quantity)]).toEqual([4, 6]);

  const wrongFlag = await merge(api, [a.pk, b.pk], data.shelfId, { allow_mismatched_status: true });
  // spec: INV-R29; AC7
  expect(String(wrongFlag.status())).toMatch(/^4\d\d$/);
  // spec: INV-R29; AC7
  expect([num((await getStock(api, a.pk)).quantity), num((await getStock(api, b.pk)).quantity)]).toEqual([4, 6]);

  const allowed = await merge(api, [a.pk, b.pk], data.shelfId, { allow_mismatched_suppliers: true });
  // spec: INV-R29; INV-R28
  expect(allowed.status()).toBe(201);
  // spec: INV-R29; INV-R28
  expect(await quantitiesAt(api, data.componentId, data.shelfId)).toContain(10);
});

test('005-api-45 Không gộp item đã gán cho khách hàng', async () => {
  // assumption: gán bằng /stock/assign/ tạo đúng trạng thái "assigned to a customer" của INV-R30
  const data = await seedApp();
  const api = await apiAs('manager');
  const x = await newItem(api, data.assemblyId, 4, data.shelfId);
  const y = await newItem(api, data.assemblyId, 6, data.shelfId);
  const z = await newItem(api, data.assemblyId, 7, data.shelfId);
  const assigned = await api.post('/api/stock/assign/', { data: { items: [{ item: x.pk }], customer: data.customerId } });
  // spec: stock_assign_create (điều kiện đầu)
  expect(assigned.status()).toBe(201);
  // spec: stock_assign_create (điều kiện đầu)
  expect((await getStock(api, x.pk)).customer).toBe(data.customerId);
  const flags = { allow_mismatched_status: true, allow_mismatched_suppliers: true };

  const res = await merge(api, [x.pk, y.pk], data.shelfId, flags);
  // spec: INV-R30; AC7
  expect(String(res.status())).toMatch(/^4\d\d$/);
  const xAfter = await getStock(api, x.pk);
  // spec: INV-R30; AC7
  expect(num(xAfter.quantity)).toBe(4);
  // spec: INV-R30; AC7
  expect(xAfter.customer).toBe(data.customerId);
  // spec: INV-R30; AC7
  expect(num((await getStock(api, y.pk)).quantity)).toBe(6);

  const control = await merge(api, [y.pk, z.pk], data.shelfId, flags);
  // spec: INV-R28; stock_merge_create
  expect(control.status()).toBe(201);
});
