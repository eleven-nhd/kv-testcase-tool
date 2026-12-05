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
const allOrders = async (api: any) => (await must(api.get('/api/order/po/?limit=100'))).results;
const linesOf = async (api: any, order: number) =>
  (await must(api.get(`/api/order/po-line/?order=${order}&limit=100`))).results;
const extraLinesOf = async (api: any, order: number) =>
  (await must(api.get(`/api/order/po-extra-line/?order=${order}&limit=100`))).results;
const stockOfOrder = async (api: any, order: number) =>
  (await must(api.get(`/api/stock/?purchase_order=${order}&limit=100`))).results;

const newOrder = (api: any, supplier: number, extra: Record<string, any> = {}) =>
  must(api.post('/api/order/po/', { data: { supplier, description: 'KB order', ...extra } }));
const newLine = (api: any, order: number, part: number, extra: Record<string, any> = {}) =>
  must(api.post('/api/order/po-line/', { data: { order, part, quantity: 1, ...extra } }));
const issue = (api: any, id: number) => must(api.post(`/api/order/po/${id}/issue/`, { data: {} }));
const newSupplierPart = (api: any, part: number, supplier: number, sku: string) =>
  must(api.post('/api/company/part/', { data: { part, supplier, SKU: sku } }));

async function priceBreaks(api: any, supplierPart: number): Promise<void> {
  await must(api.post('/api/company/price-break/', { data: { part: supplierPart, quantity: 1, price: '2.00', price_currency: 'USD' } }));
  await must(api.post('/api/company/price-break/', { data: { part: supplierPart, quantity: 10, price: '1.50', price_currency: 'USD' } }));
}

test('005-api-01 Đơn mua chỉ lập được cho công ty là nhà cung cấp', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const before = (await must(api.get('/api/order/po/?limit=100'))).count;

  const rejected = await api.post('/api/order/po/', { data: { supplier: data.customerId, description: 'KB 005-api-01' } });
  // spec: INV-R01; AC1
  expect(String(rejected.status())).toMatch(/^4\d\d$/);
  // spec: INV-R01; AC1
  expect((await must(api.get('/api/order/po/?limit=100'))).count).toBe(before);

  const created = await api.post('/api/order/po/', { data: { supplier: data.supplierId, description: 'KB 005-api-01' } });
  // spec: INV-R01; order_po_create
  expect(created.status()).toBe(201);
  // spec: INV-R01; order_po_create
  expect((await created.json()).supplier).toBe(data.supplierId);
});

test('005-api-02 Reference đơn mua không được trùng, cả khi tạo và khi sửa', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const x = await newOrder(api, data.supplierId, { description: 'KB 005-api-02' });
  const y = await newOrder(api, data.supplierId, { description: 'KB 005-api-02' });
  const r = (await getOrder(api, x.pk)).reference;
  const s = (await getOrder(api, y.pk)).reference;

  const post = await api.post('/api/order/po/', { data: { supplier: data.supplierId, reference: r } });
  // spec: INV-R02; AC1
  expect(String(post.status())).toMatch(/^4\d\d$/);
  // spec: INV-R02; AC1
  expect((await allOrders(api)).filter((o: any) => o.reference === r)).toHaveLength(1);

  const patch = await api.patch(`/api/order/po/${y.pk}/`, { data: { reference: r } });
  // spec: INV-R02
  expect(String(patch.status())).toMatch(/^4\d\d$/);
  // spec: INV-R02
  expect((await getOrder(api, y.pk)).reference).toBe(s);
});

test('005-api-03 Dòng hàng chỉ nhận supplier part của nhà cung cấp trên đơn', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const supplier2 = await must(api.post('/api/company/', { data: { name: 'KB Supplier 2', is_supplier: true } }));
  const otherPart = await newSupplierPart(api, data.componentId, supplier2.pk, 'KB-SUP2-RES');
  const order = await newOrder(api, data.supplierId);

  const wrong = await api.post('/api/order/po-line/', { data: { order: order.pk, part: otherPart.pk, quantity: 1 } });
  // spec: INV-R03; AC1
  expect(String(wrong.status())).toMatch(/^4\d\d$/);
  // spec: INV-R03; AC1
  expect(await linesOf(api, order.pk)).toHaveLength(0);

  const noPart = await api.post('/api/order/po-line/', { data: { order: order.pk, quantity: 1 } });
  // spec: INV-R03; PurchaseOrderLineItem.required
  expect(String(noPart.status())).toMatch(/^4\d\d$/);
  // spec: INV-R03; PurchaseOrderLineItem.required
  expect(await linesOf(api, order.pk)).toHaveLength(0);

  const good = await api.post('/api/order/po-line/', { data: { order: order.pk, part: data.supplierPartId, quantity: 1 } });
  // spec: INV-R03
  expect(good.status()).toBe(201);
  // spec: INV-R03
  expect(await linesOf(api, order.pk)).toHaveLength(1);
  const line = await good.json();

  const switched = await api.patch(`/api/order/po-line/${line.pk}/`, { data: { part: otherPart.pk } });
  // spec: INV-R03
  expect(String(switched.status())).toMatch(/^4\d\d$/);
  // spec: INV-R03
  expect((await getLine(api, line.pk)).part).toBe(data.supplierPartId);

  const control = await api.patch(`/api/order/po-line/${line.pk}/`, { data: { quantity: 2 } });
  // spec: order_po_line_partial_update
  expect(control.status()).toBe(200);
});

test('005-api-04 Supplier part bị tắt không thêm được vào đơn mới, đơn cũ giữ nguyên', async () => {
  // assumption: AC1 nói "còn hoạt động", INV-R11 chỉ nói "không còn được chọn"; giả định API cũng từ chối
  const data = await seedApp();
  const api = await apiAs('manager');
  const off = await newSupplierPart(api, data.componentId, data.supplierId, 'KB-OFF');
  const p1 = await newOrder(api, data.supplierId);
  const line = await newLine(api, p1.pk, off.pk, { quantity: 3 });

  await must(api.patch(`/api/company/part/${off.pk}/`, { data: { active: false } }));

  const kept = await getLine(api, line.pk);
  // spec: INV-R11
  expect(kept.part).toBe(off.pk);
  // spec: INV-R11
  expect(num(kept.quantity)).toBe(3);

  const p2 = await newOrder(api, data.supplierId);
  const res = await api.post('/api/order/po-line/', { data: { order: p2.pk, part: off.pk, quantity: 1 } });
  // spec: AC1; INV-R11
  expect(String(res.status())).toMatch(/^4\d\d$/);
  // spec: AC1; INV-R11
  expect(await linesOf(api, p2.pk)).toHaveLength(0);
});

test('005-api-05 Thành tiền có chiết khấu, dòng phụ và tổng đơn tính đúng', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const order = await newOrder(api, data.supplierId, { order_currency: 'USD' });
  const usd = { purchase_price_currency: 'USD' };

  const l1 = await newLine(api, order.pk, data.supplierPartId, { quantity: 10, purchase_price: '2.5', ...usd });
  const l2 = await newLine(api, order.pk, data.supplierPartId, { quantity: 4, purchase_price: '5', discount: 25, merge_items: false, ...usd });
  const e1 = await must(api.post('/api/order/po-extra-line/', { data: { order: order.pk, quantity: 1, price: '7', price_currency: 'USD' } }));
  const e2 = await must(api.post('/api/order/po-extra-line/', { data: { order: order.pk, quantity: 2, price: '10', price_currency: 'USD', discount: 50 } }));
  const l3 = await newLine(api, order.pk, data.supplierPartId, { quantity: 2, purchase_price: '8', discount: 100, merge_items: false, ...usd });

  const line1 = await getLine(api, l1.pk);
  // spec: INV-R06
  expect(num(line1.discount)).toBe(0);
  // spec: INV-R06
  expect(num(line1.total_price)).toBe(25);
  // spec: INV-R06
  expect(num((await getLine(api, l2.pk)).total_price)).toBe(15);
  // spec: INV-R06
  expect(num((await getLine(api, l3.pk)).total_price)).toBe(0);
  // spec: INV-R06; INV-R04; PurchaseOrderExtraLine.total_price
  expect(num((await must(api.get(`/api/order/po-extra-line/${e1.pk}/`))).total_price)).toBe(7);
  // spec: INV-R06; INV-R04; PurchaseOrderExtraLine.total_price
  expect(num((await must(api.get(`/api/order/po-extra-line/${e2.pk}/`))).total_price)).toBe(10);
  // spec: INV-R04; INV-R06
  expect(num((await getOrder(api, order.pk)).total_price)).toBe(57);
});

test('005-api-06 Chiết khấu chỉ nhận từ 0 đến 100', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const order = await newOrder(api, data.supplierId, { order_currency: 'USD' });
  const d = await newLine(api, order.pk, data.supplierPartId, { quantity: 10, purchase_price: '2', purchase_price_currency: 'USD' });
  await must(api.post('/api/order/po-extra-line/', { data: { order: order.pk, quantity: 1, price: '7', price_currency: 'USD' } }));
  const totalBefore = num((await getOrder(api, order.pk)).total_price);
  const lineBody = { order: order.pk, part: data.supplierPartId, quantity: 1, purchase_price: '2', purchase_price_currency: 'USD', merge_items: false };
  const extraBody = { order: order.pk, quantity: 1, price: '7', price_currency: 'USD' };

  const lineLow = await api.post('/api/order/po-line/', { data: { ...lineBody, discount: -1 } });
  // spec: INV-R06; AC2
  expect(String(lineLow.status())).toMatch(/^4\d\d$/);
  const lineHigh = await api.post('/api/order/po-line/', { data: { ...lineBody, discount: 101 } });
  // spec: INV-R06; AC2
  expect(String(lineHigh.status())).toMatch(/^4\d\d$/);
  const extraLow = await api.post('/api/order/po-extra-line/', { data: { ...extraBody, discount: -1 } });
  // spec: INV-R06; AC2
  expect(String(extraLow.status())).toMatch(/^4\d\d$/);
  const extraHigh = await api.post('/api/order/po-extra-line/', { data: { ...extraBody, discount: 101 } });
  // spec: INV-R06; AC2
  expect(String(extraHigh.status())).toMatch(/^4\d\d$/);
  // spec: INV-R06; AC2
  expect(await linesOf(api, order.pk)).toHaveLength(1);
  // spec: INV-R06; AC2
  expect(await extraLinesOf(api, order.pk)).toHaveLength(1);
  // spec: INV-R06; AC2
  expect(num((await getOrder(api, order.pk)).total_price)).toBe(totalBefore);

  const lineOk = await api.post('/api/order/po-line/', { data: { ...lineBody, discount: 50 } });
  // spec: INV-R06; order_po_line_create
  expect(lineOk.status()).toBe(201);
  const extraOk = await api.post('/api/order/po-extra-line/', { data: { ...extraBody, discount: 50 } });
  // spec: INV-R06; order_po_extra_line_create
  expect(extraOk.status()).toBe(201);
  await must(api.delete(`/api/order/po-line/${(await lineOk.json()).pk}/`));
  await must(api.delete(`/api/order/po-extra-line/${(await extraOk.json()).pk}/`));

  const patchHigh = await api.patch(`/api/order/po-line/${d.pk}/`, { data: { discount: 101 } });
  // spec: INV-R06
  expect(String(patchHigh.status())).toMatch(/^4\d\d$/);
  // spec: INV-R06
  expect(num((await getLine(api, d.pk)).discount)).toBe(0);

  const full = await api.patch(`/api/order/po-line/${d.pk}/`, { data: { discount: 100 } });
  // spec: INV-R06
  expect(full.status()).toBe(200);
  // spec: INV-R06
  expect(num((await getLine(api, d.pk)).total_price)).toBe(0);
  const none = await api.patch(`/api/order/po-line/${d.pk}/`, { data: { discount: 0 } });
  // spec: INV-R06
  expect(none.status()).toBe(200);
  // spec: INV-R06
  expect(num((await getLine(api, d.pk)).total_price)).toBe(20);
});

test('005-api-07 Dòng trùng được gộp mặc định; khác destination, target date hoặc merge_items false thì không gộp', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const order = await newOrder(api, data.supplierId);
  const add = (extra: Record<string, any>) => newLine(api, order.pk, data.supplierPartId, extra);

  await add({ quantity: 3 });
  await add({ quantity: 2 });
  const merged = await linesOf(api, order.pk);
  // spec: INV-R05
  expect(merged).toHaveLength(1);
  // spec: INV-R05
  expect(num(merged[0].quantity)).toBe(5);
  const firstId = merged[0].pk;

  await add({ quantity: 1, destination: data.shelfId });
  // spec: INV-R05
  expect(await linesOf(api, order.pk)).toHaveLength(2);
  await add({ quantity: 4, target_date: '2099-01-15' });
  // spec: INV-R05
  expect(await linesOf(api, order.pk)).toHaveLength(3);
  // spec: INV-R05
  expect(num((await getLine(api, firstId)).quantity)).toBe(5);

  await add({ quantity: 6, merge_items: false });
  // spec: INV-R05; PurchaseOrderLineItem.merge_items
  expect(await linesOf(api, order.pk)).toHaveLength(4);
});

test('005-api-08 Auto Pricing lấy giá theo mức giá; mặc định tắt', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  await priceBreaks(api, data.supplierPartId);
  const order = await newOrder(api, data.supplierId, { order_currency: 'USD' });
  const add = (extra: Record<string, any>) => newLine(api, order.pk, data.supplierPartId, { merge_items: false, ...extra });

  const q9 = await add({ quantity: 9, auto_pricing: true });
  const q10 = await add({ quantity: 10, auto_pricing: true });
  const q20 = await add({ quantity: 20, auto_pricing: true });
  const manual = await add({ quantity: 20, purchase_price: '9.99', purchase_price_currency: 'USD' });

  // spec: INV-R07; INV-R08
  expect(num((await getLine(api, q9.pk)).purchase_price)).toBe(2);
  // spec: INV-R07; INV-R08
  expect(num((await getLine(api, q10.pk)).purchase_price)).toBe(1.5);
  // spec: INV-R07; INV-R08
  expect(num((await getLine(api, q20.pk)).purchase_price)).toBe(1.5);
  const manualLine = await getLine(api, manual.pk);
  // spec: INV-R07
  expect(manualLine.auto_pricing).toBe(false);
  // spec: INV-R07
  expect(num(manualLine.purchase_price)).toBe(9.99);
});

test('005-api-09 Khi bật Auto Pricing, đơn giá không đặt tay được và tính lại theo số lượng', async () => {
  // assumption: nguồn chỉ nói đơn giá không sửa tay được; API từ chối hay tính đè, và PATCH số lượng tính lại giá, là suy ra
  const data = await seedApp();
  const api = await apiAs('manager');
  await priceBreaks(api, data.supplierPartId);
  const order = await newOrder(api, data.supplierId, { order_currency: 'USD' });

  const resA = await api.post('/api/order/po-line/', {
    data: { order: order.pk, part: data.supplierPartId, quantity: 20, auto_pricing: true, purchase_price: '99', purchase_price_currency: 'USD', merge_items: false },
  });
  // spec: INV-R07
  expect(String(resA.status())).toMatch(/^(201|4\d\d)$/);
  // spec: INV-R07
  expect((await linesOf(api, order.pk)).map((l: any) => num(l.purchase_price))).toEqual(resA.status() === 201 ? [1.5] : []);

  const b = await newLine(api, order.pk, data.supplierPartId, { quantity: 9, auto_pricing: true, merge_items: false });
  await must(api.patch(`/api/order/po-line/${b.pk}/`, { data: { quantity: 10, auto_pricing: true } }));
  // spec: INV-R07; INV-R08
  expect(num((await getLine(api, b.pk)).purchase_price)).toBe(1.5);

  const patch = await api.patch(`/api/order/po-line/${b.pk}/`, { data: { purchase_price: '99' } });
  // spec: INV-R07
  expect(String(patch.status())).toMatch(/^(200|4\d\d)$/);
  // spec: INV-R07
  expect(num((await getLine(api, b.pk)).purchase_price)).toBe(1.5);
});

test('005-api-10 Phát hành đơn, tạm giữ rồi hủy', async () => {
  // assumption: nguồn không liệt kê chuyển trạng thái được phép; giả định tạm giữ đơn đã phát hành rồi hủy được (Q-03, Q-04)
  const data = await seedApp();
  const api = await apiAs('manager');
  const order = await newOrder(api, data.supplierId);
  await newLine(api, order.pk, data.supplierPartId);
  const s0 = (await getOrder(api, order.pk)).status;

  const issued = await api.post(`/api/order/po/${order.pk}/issue/`, { data: {} });
  // spec: INV-R12; INV-R36
  expect(issued.status()).toBe(201);
  const afterIssue = await getOrder(api, order.pk);
  // spec: INV-R12; INV-R36
  expect(afterIssue.status).not.toBe(s0);
  // spec: PurchaseOrder.issue_date
  expect(afterIssue.issue_date).toBeTruthy();

  const held = await api.post(`/api/order/po/${order.pk}/hold/`, { data: {} });
  // spec: INV-R36; order_po_hold_create
  expect(held.status()).toBe(201);
  const afterHold = await getOrder(api, order.pk);
  // spec: INV-R36; order_po_hold_create
  expect(afterHold.status_text).toMatch(/hold/i);

  const cancelled = await api.post(`/api/order/po/${order.pk}/cancel/`, { data: {} });
  // spec: INV-R19; INV-R36
  expect(cancelled.status()).toBe(201);
  const afterCancel = await getOrder(api, order.pk);
  // spec: INV-R19; INV-R36
  expect(afterCancel.status_text).toMatch(/cancel/i);
  // spec: INV-R19; INV-R36
  expect(afterCancel.status).not.toBe(afterHold.status);
  // spec: INV-R13
  expect(await stockOfOrder(api, order.pk)).toHaveLength(0);
});

test('005-api-11 Hủy được đơn chưa phát hành và đơn đã phát hành', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const draft = await newOrder(api, data.supplierId);
  await newLine(api, draft.pk, data.supplierPartId);
  const placed = await newOrder(api, data.supplierId);
  await newLine(api, placed.pk, data.supplierPartId);
  await issue(api, placed.pk);
  const draftBefore = (await getOrder(api, draft.pk)).status;
  const placedBefore = (await getOrder(api, placed.pk)).status;

  const cancelDraft = await api.post(`/api/order/po/${draft.pk}/cancel/`, { data: {} });
  // spec: INV-R19; INV-R36
  expect(cancelDraft.status()).toBe(201);
  const cancelPlaced = await api.post(`/api/order/po/${placed.pk}/cancel/`, { data: {} });
  // spec: INV-R19; INV-R36
  expect(cancelPlaced.status()).toBe(201);

  const draftAfter = await getOrder(api, draft.pk);
  // spec: INV-R19; INV-R36
  expect(draftAfter.status_text).toMatch(/cancel/i);
  // spec: INV-R19; INV-R36
  expect(draftAfter.status).not.toBe(draftBefore);
  const placedAfter = await getOrder(api, placed.pk);
  // spec: INV-R19; INV-R36
  expect(placedAfter.status_text).toMatch(/cancel/i);
  // spec: INV-R19; INV-R36
  expect(placedAfter.status).not.toBe(placedBefore);
  // spec: INV-R13
  expect(await stockOfOrder(api, draft.pk)).toHaveLength(0);
  // spec: INV-R13
  expect(await stockOfOrder(api, placed.pk)).toHaveLength(0);
});

test('005-api-18 Đơn chỉ tự hoàn tất khi mọi dòng hàng đã nhận đủ', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const order = await newOrder(api, data.supplierId);
  const l1 = await newLine(api, order.pk, data.supplierPartId, { quantity: 3, merge_items: false });
  const l2 = await newLine(api, order.pk, data.supplierPartId, { quantity: 2, merge_items: false });
  await issue(api, order.pk);
  const receive = (line: number, quantity: string) =>
    must(api.post(`/api/order/po/${order.pk}/receive/`, { data: { items: [{ line_item: line, quantity }], location: data.warehouseId } }));

  await receive(l1.pk, '3');
  // spec: INV-R18
  expect((await getOrder(api, order.pk)).status_text).not.toMatch(/complete/i);
  await receive(l2.pk, '1');
  // spec: INV-R18
  expect((await getOrder(api, order.pk)).status_text).not.toMatch(/complete/i);
  await receive(l2.pk, '1');
  // spec: INV-R18; AC5
  expect((await getOrder(api, order.pk)).status_text).toMatch(/complete/i);
});

test('005-api-19 Hoàn tất tay đơn chưa nhận đủ với accept_incomplete', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const id = data.purchaseOrderId;
  await issue(api, id);
  await must(api.post(`/api/order/po/${id}/receive/`, { data: { items: [{ line_item: data.purchaseLineId, quantity: '10' }], location: data.warehouseId } }));

  const done = await api.post(`/api/order/po/${id}/complete/`, { data: { accept_incomplete: true } });
  // spec: INV-R18; INV-R36
  expect(done.status()).toBe(201);
  const order = await getOrder(api, id);
  // spec: INV-R18; INV-R36
  expect(order.status_text).toMatch(/complete/i);
  // spec: PurchaseOrder.complete_date
  expect(order.complete_date).toBeTruthy();
  // spec: INV-R18; INV-R13
  expect(num((await getLine(api, data.purchaseLineId)).received)).toBe(10);
  const stock = await stockOfOrder(api, id);
  // spec: INV-R18; INV-R13
  expect(stock.reduce((sum: number, s: any) => sum + num(s.quantity), 0)).toBe(10);
});

test('005-api-20 Đơn quá Target Date chưa hoàn tất thì overdue, hoàn tất rồi thì hết', async () => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newOrder(api, data.supplierId, { target_date: '2020-01-15' });
  const b = await newOrder(api, data.supplierId, { target_date: '2099-01-15' });
  await newLine(api, a.pk, data.supplierPartId);
  await newLine(api, b.pk, data.supplierPartId);
  await issue(api, a.pk);
  await issue(api, b.pk);
  const overdueIds = async () => (await must(api.get('/api/order/po/?overdue=true&limit=100'))).results.map((o: any) => o.pk);

  // spec: INV-R20
  expect((await getOrder(api, a.pk)).overdue).toBe(true);
  // spec: INV-R20
  expect((await getOrder(api, b.pk)).overdue).toBe(false);
  const listed = await overdueIds();
  // spec: INV-R20; order_po_list
  expect(listed).toContain(a.pk);
  // spec: INV-R20; order_po_list
  expect(listed).not.toContain(b.pk);

  await must(api.post(`/api/order/po/${a.pk}/complete/`, { data: { accept_incomplete: true } }));
  // spec: INV-R20
  expect((await getOrder(api, a.pk)).overdue).toBe(false);
  // spec: INV-R20
  expect(await overdueIds()).not.toContain(a.pk);
});

test('005-api-21 Nhân bản đơn giữ nhà cung cấp và dòng hàng, không sửa đơn gốc', async () => {
  // assumption: nhân bản qua API bằng trường duplicate; dòng phụ được chép theo mặc định của schema (Q-10)
  const data = await seedApp();
  const api = await apiAs('manager');
  const g = await newOrder(api, data.supplierId, { description: 'KB 005-api-21' });
  await newLine(api, g.pk, data.supplierPartId, { quantity: 50, purchase_price: '2', purchase_price_currency: 'USD' });
  await must(api.post('/api/order/po-extra-line/', { data: { order: g.pk, quantity: 1, price: '7', price_currency: 'USD' } }));
  const original = await getOrder(api, g.pk);

  const first = await api.post('/api/order/po/', { data: { supplier: data.supplierId, description: 'KB 005-api-21', duplicate: { original: g.pk } } });
  // spec: INV-R20; PurchaseOrder.duplicate
  expect(first.status()).toBe(201);
  const copy = await first.json();
  // spec: INV-R20
  expect(copy.pk).not.toBe(g.pk);
  // spec: INV-R20
  expect(copy.supplier).toBe(data.supplierId);
  // spec: INV-R02
  expect(copy.reference).not.toBe(original.reference);

  const second = await api.post('/api/order/po/', { data: { supplier: data.supplierId, description: 'KB 005-api-21', duplicate: { original: g.pk, copy_lines: false } } });
  // spec: INV-R20; PurchaseOrder.duplicate
  expect(second.status()).toBe(201);
  const bare = await second.json();

  const copyLines = await linesOf(api, copy.pk);
  // spec: INV-R20
  expect(copyLines.map((l: any) => [l.part, num(l.quantity), num(l.purchase_price)])).toContainEqual([data.supplierPartId, 50, 2]);
  const copyExtra = await extraLinesOf(api, copy.pk);
  // spec: PurchaseOrderDuplicateOptions.copy_extra_lines
  expect(copyExtra.map((l: any) => [num(l.quantity), num(l.price)])).toContainEqual([1, 7]);
  // spec: PurchaseOrderDuplicateOptions.copy_lines
  expect(await linesOf(api, bare.pk)).toHaveLength(0);

  const gLines = await linesOf(api, g.pk);
  // spec: INV-R20 (suy từ "tạo bản sao mới")
  expect(gLines.map((l: any) => num(l.quantity))).toEqual([50]);
  // spec: INV-R20 (suy từ "tạo bản sao mới")
  expect((await getOrder(api, g.pk)).status).toBe(original.status);
});

test('005-api-43 Hoàn tất đơn chưa nhận đủ mà thiếu accept_incomplete bị từ chối', async () => {
  // assumption: đóng đơn chưa đủ khi thiếu accept_incomplete bị từ chối, suy từ mô tả của cờ (Q-06)
  const data = await seedApp();
  const api = await apiAs('manager');
  const id = data.purchaseOrderId;
  await issue(api, id);
  await must(api.post(`/api/order/po/${id}/receive/`, { data: { items: [{ line_item: data.purchaseLineId, quantity: '10' }], location: data.warehouseId } }));
  const before = (await getOrder(api, id)).status;

  const res = await api.post(`/api/order/po/${id}/complete/`, { data: {} });
  // spec: INV-R36; PurchaseOrderComplete.accept_incomplete
  expect(String(res.status())).toMatch(/^4\d\d$/);
  const after = await getOrder(api, id);
  // spec: INV-R36; PurchaseOrderComplete.accept_incomplete
  expect(after.status).toBe(before);
  // spec: INV-R36; PurchaseOrderComplete.accept_incomplete
  expect(after.status_text).not.toMatch(/complete/i);
});
