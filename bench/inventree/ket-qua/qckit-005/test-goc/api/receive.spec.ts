import { test, expect } from '@playwright/test';
import { seedApp, apiAs } from '../_qc/helpers';

const num = (v: any): number => (v === null || v === undefined || v === '' ? NaN : Number(v));

async function must(pending: Promise<any>): Promise<any> {
  const res = await pending;
  if (!res.ok()) throw new Error(`Gọi API thất bại: ${res.status()} ${res.url()} ${await res.text()}`);
  return res.status() === 204 ? null : res.json();
}

const getOrder = (api: any, id: number) => must(api.get(`/api/order/po/${id}/`));
const getLine = (api: any, id: number) => must(api.get(`/api/order/po-line/${id}/`));
const getStock = (api: any, id: number) => must(api.get(`/api/stock/${id}/`));
const stockOfOrder = async (api: any, order: number) =>
  (await must(api.get(`/api/stock/?purchase_order=${order}&limit=100`))).results;
const stockOfPart = async (api: any, part: number) =>
  (await must(api.get(`/api/stock/?part=${part}&limit=100`))).results;

const newOrder = (api: any, supplier: number, extra: Record<string, any> = {}) =>
  must(api.post('/api/order/po/', { data: { supplier, description: 'KB receive', ...extra } }));
const newLine = (api: any, order: number, part: number, extra: Record<string, any> = {}) =>
  must(api.post('/api/order/po-line/', { data: { order, part, quantity: 1, ...extra } }));
const issue = (api: any, id: number) => must(api.post(`/api/order/po/${id}/issue/`, { data: {} }));
const newSupplierPart = (api: any, part: number, supplier: number, sku: string, extra: Record<string, any> = {}) =>
  must(api.post('/api/company/part/', { data: { part, supplier, SKU: sku, ...extra } }));
const newTrackedPart = (api: any, category: number, name: string) =>
  must(api.post('/api/part/', { data: { name, description: name, category, trackable: true, purchaseable: true } }));
const receive = (api: any, order: number, data: Record<string, any>) =>
  api.post(`/api/order/po/${order}/receive/`, { data });

test('005-api-12 Nhận một phần tạo stock item đúng số lượng, giá, tiền tệ, vị trí', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const order = await newOrder(api, data.supplierId);
  const line = await newLine(api, order.pk, data.supplierPartId, { quantity: 50, purchase_price: '2', purchase_price_currency: 'USD' });
  await issue(api, order.pk);

  const first = await receive(api, order.pk, { items: [{ line_item: line.pk, quantity: '20' }], location: data.warehouseId });
  // spec: INV-R13; order_po_receive_create
  expect(first.status()).toBe(201);
  const created = await first.json();
  // spec: INV-R13; order_po_receive_create
  expect(created).toHaveLength(1);
  // spec: INV-R13; order_po_receive_create
  expect(num(created[0].quantity)).toBe(20);
  // spec: INV-R13
  expect(created[0].part).toBe(data.componentId);
  // spec: INV-R13
  expect(created[0].purchase_order).toBe(order.pk);

  const item = await getStock(api, created[0].pk);
  // spec: INV-R15
  expect(item.location).toBe(data.warehouseId);
  // spec: INV-R16
  expect(num(item.purchase_price)).toBe(2);
  // spec: INV-R16; INV-R09
  expect(item.purchase_price_currency).toBe('USD');
  // spec: INV-R31; INV-R32
  expect(item.status).toBe(10);
  // spec: INV-R13
  expect(await stockOfOrder(api, order.pk)).toHaveLength(1);
  // spec: INV-R18; PurchaseOrderLineItem.received
  expect(num((await getLine(api, line.pk)).received)).toBe(20);
  // spec: INV-R18
  expect((await getOrder(api, order.pk)).status_text).not.toMatch(/complete/i);

  await must(receive(api, order.pk, { items: [{ line_item: line.pk, quantity: '30' }], location: data.warehouseId }));
  // spec: INV-R18
  expect(num((await getLine(api, line.pk)).received)).toBe(50);
  // spec: INV-R18
  expect((await getOrder(api, order.pk)).status_text).toMatch(/complete/i);
});

test('005-api-13 Nhận theo gói quy đổi số lượng và giá, giữ tiền tệ của dòng', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const pack = await newSupplierPart(api, data.componentId, data.supplierId, 'KB-PACK12', { pack_quantity: '12' });
  const order = await newOrder(api, data.supplierId);
  const line = await newLine(api, order.pk, pack.pk, { quantity: 3, purchase_price: '24', purchase_price_currency: 'EUR' });
  await issue(api, order.pk);

  const res = await receive(api, order.pk, { items: [{ line_item: line.pk, quantity: '3' }], location: data.warehouseId });
  // spec: INV-R16; order_po_receive_create
  expect(res.status()).toBe(201);
  const stock = await stockOfOrder(api, order.pk);
  // spec: INV-R10; INV-R16
  expect(stock.map((s: any) => num(s.quantity))).toEqual([36]);
  // spec: INV-R09; INV-R16
  expect(num(stock[0].purchase_price)).toBe(2);
  // spec: INV-R09; INV-R16
  expect(stock[0].purchase_price_currency).toBe('EUR');
});

test('005-api-14 Dòng không khai tiền tệ lấy tiền tệ của đơn trước tiền tệ nhà cung cấp', async () => {
  // assumption: API không tự gán tiền tệ khác cho dòng khi không gửi; thứ tự INV-R09 áp lên stock item
  const data = await seedApp();
  const api = await apiAs('manager');
  const order = await newOrder(api, data.supplierId, { order_currency: 'GBP' });
  const line = await newLine(api, order.pk, data.supplierPartId, { quantity: 2, purchase_price: '3' });
  await issue(api, order.pk);

  await must(receive(api, order.pk, { items: [{ line_item: line.pk, quantity: '2' }], location: data.warehouseId }));
  const stock = await stockOfOrder(api, order.pk);
  // spec: INV-R16
  expect(stock).toHaveLength(1);
  // spec: INV-R09; INV-R16
  expect(stock[0].purchase_price_currency).toBe('GBP');
  // spec: INV-R09; INV-R16
  expect(num(stock[0].purchase_price)).toBe(3);
});

test('005-api-15 Vị trí nhận: destination của dòng thắng của đơn; vị trí chỉ định khi nhận được dùng', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const p1 = await newOrder(api, data.supplierId, { destination: data.warehouseId });
  const a = await newLine(api, p1.pk, data.supplierPartId, { quantity: 2, merge_items: false });
  const b = await newLine(api, p1.pk, data.supplierPartId, { quantity: 3, destination: data.shelfId, merge_items: false });
  await issue(api, p1.pk);
  const p2 = await newOrder(api, data.supplierId, { destination: data.warehouseId });
  const c = await newLine(api, p2.pk, data.supplierPartId, { quantity: 1 });
  await issue(api, p2.pk);

  const res = await receive(api, p1.pk, { items: [{ line_item: a.pk, quantity: '2' }, { line_item: b.pk, quantity: '3' }] });
  // spec: INV-R15; order_po_receive_create
  expect(res.status()).toBe(201);
  const stock = await stockOfOrder(api, p1.pk);
  // spec: INV-R15; KB-I08
  expect(stock.map((s: any) => [num(s.quantity), s.location]).sort((x: any, y: any) => x[0] - y[0])).toEqual([
    [2, data.warehouseId],
    [3, data.shelfId],
  ]);

  await must(receive(api, p2.pk, { items: [{ line_item: c.pk, quantity: '1' }], location: data.shelfId }));
  const stock2 = await stockOfOrder(api, p2.pk);
  // spec: INV-R15
  expect(stock2.map((s: any) => s.location)).toEqual([data.shelfId]);
});

test('005-api-16 Nhận hàng không có vị trí và đơn không có destination bị từ chối', async () => {
  // assumption: "phải chỉ định vị trí" nghĩa là bị từ chối khi không có cả location lẫn destination (Q-02)
  const data = await seedApp();
  const api = await apiAs('manager');
  const id = data.purchaseOrderId;
  await issue(api, id);
  const items = [{ line_item: data.purchaseLineId, quantity: '5' }];

  const res = await receive(api, id, { items });
  // spec: INV-R15
  expect(String(res.status())).toMatch(/^4\d\d$/);
  // spec: INV-R15
  expect(num((await getLine(api, data.purchaseLineId)).received)).toBe(0);
  // spec: INV-R15
  expect(await stockOfOrder(api, id)).toHaveLength(0);

  const control = await receive(api, id, { items, location: data.warehouseId });
  // spec: INV-R15; order_po_receive_create
  expect(control.status()).toBe(201);
});

test('005-api-17 Người chỉ xem không nhận được hàng; người có quyền thêm đơn mua nhận được', async () => {
  const data = await seedApp();
  const manager = await apiAs('manager');
  const viewer = await apiAs('viewer');
  const buyer = await apiAs('buyer');
  const id = data.purchaseOrderId;
  await issue(manager, id);
  const payload = { items: [{ line_item: data.purchaseLineId, quantity: '5' }], location: data.warehouseId };

  const read = await viewer.get(`/api/order/po/${id}/`);
  // spec: order_po_retrieve
  expect(read.status()).toBe(200);

  const denied = await receive(viewer, id, payload);
  // spec: INV-R14; AC4
  expect(String(denied.status())).toMatch(/^4\d\d$/);
  // spec: INV-R14; AC4
  expect(num((await getLine(manager, data.purchaseLineId)).received)).toBe(0);
  // spec: INV-R14; AC4
  expect(await stockOfOrder(manager, id)).toHaveLength(0);

  const allowed = await receive(buyer, id, payload);
  // spec: INV-R14
  expect(allowed.status()).toBe(201);
  // spec: INV-R14
  expect(num((await getLine(manager, data.purchaseLineId)).received)).toBe(5);
});

test('005-api-37 Nhận part trackable: có serial thì tách từng item, bỏ trống thì một item', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const part = await newTrackedPart(api, data.categoryId, 'KB Tracked');
  const sp = await newSupplierPart(api, part.pk, data.supplierId, 'KB-TRACKED');
  const order = await newOrder(api, data.supplierId);
  const l1 = await newLine(api, order.pk, sp.pk, { quantity: 3, merge_items: false });
  const l2 = await newLine(api, order.pk, sp.pk, { quantity: 3, merge_items: false });
  await issue(api, order.pk);

  await must(receive(api, order.pk, { items: [{ line_item: l1.pk, quantity: '3', serial_numbers: '101-103' }], location: data.warehouseId }));
  const serialized = await stockOfPart(api, part.pk);
  // spec: INV-R17; INV-R34
  expect(serialized.map((s: any) => String(s.serial)).sort()).toEqual(['101', '102', '103']);
  // spec: INV-R17
  expect(serialized.map((s: any) => num(s.quantity))).toEqual([1, 1, 1]);
  const known = serialized.map((s: any) => s.pk);

  await must(receive(api, order.pk, { items: [{ line_item: l2.pk, quantity: '3' }], location: data.warehouseId }));
  const added = (await stockOfPart(api, part.pk)).filter((s: any) => !known.includes(s.pk));
  // spec: INV-R17
  expect(added.map((s: any) => num(s.quantity))).toEqual([3]);
  // spec: INV-R17
  expect(added[0].serial || null).toBeNull();
});

test('005-api-41 Nhận một phần theo gói: received đếm theo gói, đơn chưa hoàn tất', async () => {
  // assumption: received của dòng đếm theo gói, suy từ INV-R10
  const data = await seedApp();
  const api = await apiAs('manager');
  const pack = await newSupplierPart(api, data.componentId, data.supplierId, 'KB-PACK12B', { pack_quantity: '12' });
  const order = await newOrder(api, data.supplierId);
  const line = await newLine(api, order.pk, pack.pk, { quantity: 3, purchase_price: '24', purchase_price_currency: 'EUR' });
  await issue(api, order.pk);

  await must(receive(api, order.pk, { items: [{ line_item: line.pk, quantity: '1' }], location: data.warehouseId }));
  const stock = await stockOfOrder(api, order.pk);
  // spec: INV-R10; INV-R16
  expect(stock.map((s: any) => num(s.quantity))).toEqual([12]);
  // spec: INV-R10; INV-R16
  expect(num(stock[0].purchase_price)).toBe(2);
  // spec: INV-R16
  expect(stock[0].purchase_price_currency).toBe('EUR');
  // spec: INV-R10
  expect(num((await getLine(api, line.pk)).received)).toBe(1);
  // spec: INV-R18
  expect((await getOrder(api, order.pk)).status_text).not.toMatch(/complete/i);

  await must(receive(api, order.pk, { items: [{ line_item: line.pk, quantity: '2' }], location: data.warehouseId }));
  // spec: INV-R18
  expect((await getOrder(api, order.pk)).status_text).toMatch(/complete/i);
});

test('005-api-42 Dòng và đơn không khai tiền tệ thì lấy tiền tệ nhà cung cấp', async () => {
  // assumption: API không tự gán tiền tệ khác cho dòng khi không gửi; thứ tự INV-R09 áp lên stock item
  const data = await seedApp();
  const api = await apiAs('manager');
  const supplier = await must(api.post('/api/company/', { data: { name: 'KB Supplier GBP', is_supplier: true, currency: 'GBP' } }));
  const sp = await newSupplierPart(api, data.componentId, supplier.pk, 'KB-GBP-RES');
  const order = await newOrder(api, supplier.pk);
  const line = await newLine(api, order.pk, sp.pk, { quantity: 2, purchase_price: '3' });
  await issue(api, order.pk);

  await must(receive(api, order.pk, { items: [{ line_item: line.pk, quantity: '2' }], location: data.warehouseId }));
  const stock = await stockOfOrder(api, order.pk);
  // spec: INV-R16
  expect(stock).toHaveLength(1);
  // spec: INV-R09; INV-R16
  expect(stock[0].purchase_price_currency).toBe('GBP');
  // spec: INV-R09; INV-R16
  expect(num(stock[0].purchase_price)).toBe(3);
});

test('005-api-47 Nhận hàng với serial đã tồn tại bị từ chối', async () => {
  // assumption: quy tắc serial duy nhất áp cả lúc nhận hàng, và lần nhận bị từ chối toàn bộ
  const data = await seedApp();
  const api = await apiAs('manager');
  const part = await newTrackedPart(api, data.categoryId, 'KB Tracked D');
  await must(api.post('/api/stock/', { data: { part: part.pk, quantity: 1, location: data.warehouseId, serial_numbers: '103' } }));
  const sp = await newSupplierPart(api, part.pk, data.supplierId, 'KB-TRACKED-D');
  const order = await newOrder(api, data.supplierId);
  const line = await newLine(api, order.pk, sp.pk, { quantity: 3 });
  await issue(api, order.pk);

  const res = await receive(api, order.pk, { items: [{ line_item: line.pk, quantity: '3', serial_numbers: '103-105' }], location: data.warehouseId });
  // spec: INV-R33; INV-R17
  expect(String(res.status())).toMatch(/^4\d\d$/);
  // spec: INV-R33; INV-R17
  expect(num((await getLine(api, line.pk)).received)).toBe(0);
  // spec: INV-R33; INV-R17
  expect((await stockOfPart(api, part.pk)).map((s: any) => String(s.serial))).toEqual(['103']);

  const control = await receive(api, order.pk, { items: [{ line_item: line.pk, quantity: '3', serial_numbers: '104-106' }], location: data.warehouseId });
  // spec: INV-R17; INV-R34
  expect(control.status()).toBe(201);
});
