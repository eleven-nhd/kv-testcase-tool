import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const num = (v: any): number => (v === null || v === undefined || v === '' ? NaN : Number(v));

async function must(pending: Promise<any>): Promise<any> {
  const res = await pending;
  if (!res.ok()) throw new Error(`Gọi API thất bại: ${res.status()} ${res.url()} ${await res.text()}`);
  return res.status() === 204 ? null : res.json();
}

const getStock = (api: any, id: number) => must(api.get(`/api/stock/${id}/`));
const stockCount = async (api: any, part: number) =>
  (await must(api.get(`/api/stock/?part=${part}&limit=100`))).count;
const newSupplierPart = (api: any, part: number, supplier: number, sku: string, pack_quantity: string) =>
  must(api.post('/api/company/part/', { data: { part, supplier, SKU: sku, pack_quantity } }));
const partsWithSku = async (api: any, sku: string) =>
  (await must(api.get(`/api/company/part/?SKU=${sku}&limit=100`))).results.filter((p: any) => p.SKU === sku);

test('005-api-38 Thêm tồn cho supplier part có pack khác 1 bắt buộc use_pack_size và quy đổi theo cờ', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const sp = await newSupplierPart(api, data.componentId, data.supplierId, 'KB-PACK10', '10');
  const payload = { part: data.componentId, supplier_part: sp.pk, quantity: 2, location: data.warehouseId, purchase_price: '30', purchase_price_currency: 'USD' };
  const before = await stockCount(api, data.componentId);

  const missing = await api.post('/api/stock/', { data: payload });
  // spec: INV-R35; AC10
  expect(String(missing.status())).toMatch(/^4\d\d$/);
  // spec: INV-R35; AC10
  expect(await stockCount(api, data.componentId)).toBe(before);

  const packed = await api.post('/api/stock/', { data: { ...payload, use_pack_size: true } });
  // spec: INV-R35
  expect(packed.status()).toBe(201);
  const packedItem = await getStock(api, (await packed.json())[0].pk);
  // spec: INV-R35; INV-R10
  expect(num(packedItem.quantity)).toBe(20);
  // spec: INV-R35; INV-R10
  expect(num(packedItem.purchase_price)).toBe(3);
  // spec: INV-R35; INV-R10
  expect(packedItem.purchase_price_currency).toBe('USD');

  const raw = await api.post('/api/stock/', { data: { ...payload, use_pack_size: false } });
  // spec: INV-R35
  expect(raw.status()).toBe(201);
  const rawItem = await getStock(api, (await raw.json())[0].pk);
  // spec: INV-R35
  expect(num(rawItem.quantity)).toBe(2);
  // spec: INV-R35
  expect(num(rawItem.purchase_price)).toBe(30);
  // spec: INV-R35
  expect(rawItem.purchase_price_currency).toBe('USD');
});

test('005-api-39 Pack nhỏ hơn 1 vẫn cần cờ; pack để trống thì không cần', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const sp = await newSupplierPart(api, data.componentId, data.supplierId, 'KB-PACK05', '0.5');
  const payload = { part: data.componentId, supplier_part: sp.pk, quantity: 4, location: data.warehouseId, purchase_price: '30', purchase_price_currency: 'USD' };
  const before = await stockCount(api, data.componentId);

  const missing = await api.post('/api/stock/', { data: payload });
  // spec: INV-R35
  expect(String(missing.status())).toMatch(/^4\d\d$/);
  // spec: INV-R35
  expect(await stockCount(api, data.componentId)).toBe(before);

  const packed = await api.post('/api/stock/', { data: { ...payload, use_pack_size: true } });
  // spec: INV-R35
  expect(packed.status()).toBe(201);
  const item = await getStock(api, (await packed.json())[0].pk);
  // spec: INV-R35; INV-R10
  expect(num(item.quantity)).toBe(2);
  // spec: INV-R35; INV-R10
  expect(num(item.purchase_price)).toBe(60);

  const plain = await api.post('/api/stock/', { data: { part: data.componentId, supplier_part: data.supplierPartId, quantity: 4, location: data.warehouseId } });
  // spec: INV-R35; INV-R10
  expect(plain.status()).toBe(201);
  // spec: INV-R35; INV-R10
  expect(num((await getStock(api, (await plain.json())[0].pk)).quantity)).toBe(4);
});

test('005-api-40 Pack quantity phải lớn hơn 0', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const base = { part: data.componentId, supplier: data.supplierId };

  const zero = await api.post('/api/company/part/', { data: { ...base, SKU: 'KB-PQ0', pack_quantity: '0' } });
  // spec: INV-R10
  expect(String(zero.status())).toMatch(/^4\d\d$/);
  // spec: INV-R10
  expect(await partsWithSku(api, 'KB-PQ0')).toHaveLength(0);

  const negative = await api.post('/api/company/part/', { data: { ...base, SKU: 'KB-PQNEG', pack_quantity: '-1' } });
  // spec: INV-R10
  expect(String(negative.status())).toMatch(/^4\d\d$/);
  // spec: INV-R10
  expect(await partsWithSku(api, 'KB-PQNEG')).toHaveLength(0);

  const blank = await api.post('/api/company/part/', { data: { ...base, SKU: 'KB-PQBLANK' } });
  // spec: INV-R10
  expect(blank.status()).toBe(201);
  const created = await must(api.get(`/api/company/part/${(await blank.json()).pk}/`));
  // spec: INV-R10; SupplierPart.pack_quantity_native
  expect(num(created.pack_quantity_native)).toBe(1);
});
