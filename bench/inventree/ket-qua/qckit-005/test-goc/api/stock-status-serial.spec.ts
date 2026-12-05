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
const newItem = async (api: any, part: number, quantity: number, location: number) =>
  (await must(api.post('/api/stock/', { data: { part, quantity, location } })))[0];
const newPart = (api: any, category: number, name: string, extra: Record<string, any> = {}) =>
  must(api.post('/api/part/', { data: { name, description: name, category, trackable: true, ...extra } }));
const createSerial = (api: any, part: number, quantity: number, location: number, serial_numbers: string) =>
  api.post('/api/stock/', { data: { part, quantity, location, serial_numbers } });
const serialsOf = async (api: any, part: number) =>
  (await stockOfPart(api, part)).map((s: any) => Number(s.serial)).sort((a: number, b: number) => a - b);

test('005-api-32 Item mới có trạng thái OK, đổi được trạng thái; mã lạ bị từ chối', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newItem(api, data.componentId, 5, data.warehouseId);
  const b = await newItem(api, data.componentId, 5, data.warehouseId);
  // spec: INV-R31
  expect((await getStock(api, a.pk)).status).toBe(10);
  // spec: INV-R31
  expect((await getStock(api, b.pk)).status).toBe(10);

  const changed = await api.post('/api/stock/change_status/', { data: { items: [a.pk, b.pk], status: 75 } });
  // spec: stock_change_status_create; Status2a7Enum
  expect(changed.status()).toBe(201);
  // spec: stock_change_status_create; Status2a7Enum
  expect((await getStock(api, a.pk)).status).toBe(75);
  // spec: stock_change_status_create; Status2a7Enum
  expect((await getStock(api, b.pk)).status).toBe(75);

  const patched = await api.patch(`/api/stock/${a.pk}/`, { data: { status: 50 } });
  // spec: INV-R31; Status2a7Enum
  expect(patched.status()).toBe(200);
  // spec: INV-R31; Status2a7Enum
  expect((await getStock(api, a.pk)).status).toBe(50);

  const unknown = await api.post('/api/stock/change_status/', { data: { items: [a.pk], status: 999 } });
  // spec: Status2a7Enum
  expect(String(unknown.status())).toMatch(/^4\d\d$/);
  // spec: Status2a7Enum
  expect((await getStock(api, a.pk)).status).toBe(50);
});

test('005-api-33 Chỉ OK, Attention needed, Damaged, Returned được tính là available', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const make = async (status: number) => {
    const item = await newItem(api, data.componentId, 1, data.warehouseId);
    if (status !== 10) await must(api.post('/api/stock/change_status/', { data: { items: [item.pk], status } }));
    return item.pk as number;
  };
  const ok = await make(10);
  const attention = await make(50);
  const damaged = await make(55);
  const destroyed = await make(60);
  const rejected = await make(65);
  const lost = await make(70);
  const quarantined = await make(75);
  const returned = await make(85);
  const availableIds = async () =>
    (await must(api.get(`/api/stock/?part=${data.componentId}&available=true&limit=100`))).results.map((s: any) => s.pk);

  const listed = await availableIds();
  // spec: INV-R32; AC8
  expect(listed).toEqual(expect.arrayContaining([ok, attention, damaged, returned]));
  // spec: INV-R32
  expect(listed.filter((id: number) => [destroyed, rejected, lost, quarantined].includes(id))).toEqual([]);

  await must(api.post('/api/stock/change_status/', { data: { items: [lost], status: 55 } }));
  // spec: INV-R32
  expect(await availableIds()).toContain(lost);
});

test('005-api-34 Serial sinh đúng theo mẫu a+n, danh sách, dải và ~', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newPart(api, data.categoryId, 'KB Serial A');
  const b = await newPart(api, data.categoryId, 'KB Serial B');
  const c = await newPart(api, data.categoryId, 'KB Serial C');

  await must(createSerial(api, a.pk, 4, data.warehouseId, '10+3'));
  // spec: INV-R34
  expect(await serialsOf(api, a.pk)).toEqual([10, 11, 12, 13]);
  // spec: INV-R34
  expect((await stockOfPart(api, a.pk)).map((s: any) => num(s.quantity))).toEqual([1, 1, 1, 1]);

  await must(createSerial(api, b.pk, 5, data.warehouseId, '1,3,5-7'));
  // spec: INV-R34
  expect(await serialsOf(api, b.pk)).toEqual([1, 3, 5, 6, 7]);

  await must(createSerial(api, c.pk, 3, data.warehouseId, '1-3'));
  const next = await must(createSerial(api, c.pk, 1, data.warehouseId, '~'));
  // spec: INV-R34
  expect(next.map((s: any) => String(s.serial))).toEqual(['4']);
});

test('005-api-35 Serial không trùng trong một part, kể cả biến thể', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const first = await newPart(api, data.categoryId, 'KB Serial');
  await must(createSerial(api, first.pk, 4, data.warehouseId, '10-13'));
  const second = await newPart(api, data.categoryId, 'KB Serial 2');
  const template = await newPart(api, data.categoryId, 'KB Tmpl', { is_template: true });
  const variant = await newPart(api, data.categoryId, 'KB Var', { variant_of: template.pk });
  await must(createSerial(api, template.pk, 1, data.warehouseId, '500'));

  const dup = await createSerial(api, first.pk, 1, data.warehouseId, '11');
  // spec: INV-R33; AC9
  expect(String(dup.status())).toMatch(/^4\d\d$/);
  // spec: INV-R33; AC9
  expect((await serialsOf(api, first.pk)).filter((s: number) => s === 11)).toHaveLength(1);

  const otherPart = await createSerial(api, second.pk, 1, data.warehouseId, '11');
  // spec: INV-R33
  expect(otherPart.status()).toBe(201);

  const variantDup = await createSerial(api, variant.pk, 1, data.warehouseId, '500');
  // spec: INV-R33
  expect(String(variantDup.status())).toMatch(/^4\d\d$/);
  // spec: INV-R33
  expect(await stockOfPart(api, variant.pk)).toHaveLength(0);

  const variantOk = await createSerial(api, variant.pk, 1, data.warehouseId, '501');
  // spec: INV-R33
  expect(variantOk.status()).toBe(201);
});

test('005-api-36 Sửa serial chịu cùng quy tắc không trùng', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const part = await newPart(api, data.categoryId, 'KB Serial');
  await must(createSerial(api, part.pk, 4, data.warehouseId, '10-13'));
  const item = (await stockOfPart(api, part.pk)).find((s: any) => String(s.serial) === '13');

  const dup = await api.patch(`/api/stock/${item.pk}/`, { data: { serial: '12' } });
  // spec: INV-R33
  expect(String(dup.status())).toMatch(/^4\d\d$/);
  // spec: INV-R33
  expect(String((await getStock(api, item.pk)).serial)).toBe('13');

  const free = await api.patch(`/api/stock/${item.pk}/`, { data: { serial: '20' } });
  // spec: INV-R33
  expect(free.status()).toBe(200);
  // spec: INV-R33
  expect(String((await getStock(api, item.pk)).serial)).toBe('20');
});

test('005-api-46 Yêu cầu có serial trùng (một phần dải, hoặc lặp trong chuỗi) bị từ chối toàn bộ', async () => {
  // assumption: yêu cầu có một phần serial trùng, hoặc serial lặp trong chuỗi, bị từ chối toàn bộ
  const data = await seedApp();
  const api = await apiAs('manager');
  const part = await newPart(api, data.categoryId, 'KB Serial R');
  await must(createSerial(api, part.pk, 4, data.warehouseId, '10-13'));

  const overlap = await createSerial(api, part.pk, 4, data.warehouseId, '12-15');
  // spec: INV-R33
  expect(String(overlap.status())).toMatch(/^4\d\d$/);
  const repeated = await createSerial(api, part.pk, 2, data.warehouseId, '21,21');
  // spec: INV-R33
  expect(String(repeated.status())).toMatch(/^4\d\d$/);
  // spec: INV-R33
  expect(await serialsOf(api, part.pk)).toEqual([10, 11, 12, 13]);
});
