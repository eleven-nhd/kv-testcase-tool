import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi } from '../_qc/helpers';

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
const stockOfOrder = async (api: any, order: number) =>
  (await must(api.get(`/api/stock/?purchase_order=${order}&limit=100`))).results;
const newOrder = (api: any, supplier: number, extra: Record<string, any> = {}) =>
  must(api.post('/api/order/po/', { data: { supplier, description: 'KB ui order', ...extra } }));
const newLine = (api: any, order: number, part: number, extra: Record<string, any> = {}) =>
  must(api.post('/api/order/po-line/', { data: { order, part, quantity: 1, ...extra } }));
const issue = (api: any, id: number) => must(api.post(`/api/order/po/${id}/issue/`, { data: {} }));

const orderUrl = (id: number, tab: string) => `/web/purchasing/purchase-order/${id}/${tab}`;
const selectField = (scope: any, name: RegExp) =>
  scope.getByRole('combobox', { name }).or(scope.getByRole('textbox', { name })).first();
const quantityField = (scope: any) =>
  scope.getByRole('textbox', { name: /quantity/i }).or(scope.getByRole('spinbutton', { name: /quantity/i })).first();
const submitButton = (scope: any) => scope.getByRole('button', { name: /submit/i });
const statusCell = (page: any) => page.getByRole('row', { name: /^Status\b/ }).getByRole('cell').nth(1);
const lineRow = (page: any) => page.getByRole('row').filter({ hasText: 'QA Resistor 10k' });
const receiveControls = (page: any) =>
  page
    .getByRole('menuitem', { name: /receive(?!d)/i, disabled: false })
    .or(page.getByRole('button', { name: /receive(?!d)/i, disabled: false }));

async function openReceiveForm(page: any): Promise<void> {
  await lineRow(page).getByRole('button', { name: /row-action-menu/ }).click();
  await page.getByRole('menuitem', { name: /receive(?!d)/i }).first().click();
}

async function orderAction(page: any, name: RegExp): Promise<void> {
  await page.getByRole('button', { name: 'action-menu-order-actions' }).click();
  await page.getByRole('menuitem', { name }).first().click();
}

test('005-ui-01 Form đơn mua mới chỉ cho chọn nhà cung cấp', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  await loginUi(page, 'manager');
  await page.goto('/web/purchasing/index/purchaseorders');
  await page.getByRole('button', { name: 'action-button-add-purchase-order' }).click();
  const dialog = page.getByRole('dialog');

  await selectField(dialog, /supplier/i).click();
  const supplier = page.getByRole('option').filter({ hasText: 'QA Supplier' });
  // spec: INV-R01
  await expect(supplier.first()).toBeVisible();
  // spec: INV-R01
  await expect(page.getByRole('option').filter({ hasText: 'QA Customer' })).toHaveCount(0);

  await supplier.first().click();
  await dialog.getByRole('textbox', { name: /description/i }).first().fill('KB 005-ui-01');
  await submitButton(dialog).click();
  // spec: INV-R01; AC1
  await expect
    .poll(async () => (await allOrders(api)).filter((o: any) => o.description === 'KB 005-ui-01').map((o: any) => o.supplier))
    .toEqual([data.supplierId]);
});

test('005-ui-02 Thêm dòng: danh sách chỉ có supplier part đúng nhà cung cấp và còn hoạt động', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const off = await must(api.post('/api/company/part/', { data: { part: data.componentId, supplier: data.supplierId, SKU: 'KB-OFF' } }));
  await must(api.patch(`/api/company/part/${off.pk}/`, { data: { active: false } }));
  const supplier2 = await must(api.post('/api/company/', { data: { name: 'KB Supplier 2', is_supplier: true } }));
  await must(api.post('/api/company/part/', { data: { part: data.componentId, supplier: supplier2.pk, SKU: 'KB-SUP2-RES' } }));
  const order = await newOrder(api, data.supplierId);

  await loginUi(page, 'manager');
  await page.goto(orderUrl(order.pk, 'line-items'));
  await page.getByRole('button', { name: 'action-menu-add-line-item' }).click();
  await page.getByRole('menuitem', { name: /add[\s-]line[\s-]item/i }).first().click();
  const dialog = page.getByRole('dialog');
  await selectField(dialog, /part/i).click();

  const wanted = page.getByRole('option').filter({ hasText: 'QA-SUP-RES' });
  // spec: INV-R03
  await expect(wanted.first()).toBeVisible();
  // spec: INV-R11
  await expect(page.getByRole('option').filter({ hasText: 'KB-OFF' })).toHaveCount(0);
  // spec: INV-R03
  await expect(page.getByRole('option').filter({ hasText: 'KB-SUP2-RES' })).toHaveCount(0);

  await wanted.first().click();
  await quantityField(dialog).fill('7');
  await submitButton(dialog).click();
  // spec: INV-R03
  await expect
    .poll(async () => (await linesOf(api, order.pk)).map((l: any) => [l.part, num(l.quantity)]))
    .toEqual([[data.supplierPartId, 7]]);
});

test('005-ui-03 Phát hành đơn từ trang chi tiết', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const before = (await getOrder(api, data.purchaseOrderId)).status;
  await loginUi(page, 'manager');
  await page.goto(orderUrl(data.purchaseOrderId, 'details'));

  await page.getByRole('button', { name: 'Issue Order' }).click();
  const dialog = page.getByRole('dialog');
  await submitButton(dialog).click();
  // spec: INV-R12
  await expect(dialog).toBeHidden();

  const order = await getOrder(api, data.purchaseOrderId);
  // spec: INV-R12; PurchaseOrder.issue_date
  expect(order.issue_date).toBeTruthy();
  // spec: INV-R12
  expect(order.status).not.toBe(before);
});

test('005-ui-04 Hủy đơn từ trang chi tiết', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  await loginUi(page, 'manager');
  await page.goto(orderUrl(data.purchaseOrderId, 'details'));

  await orderAction(page, /cancel/i);
  const dialog = page.getByRole('dialog');
  await submitButton(dialog).click();
  // spec: INV-R19
  await expect(dialog).toBeHidden();

  // spec: INV-R19
  expect((await getOrder(api, data.purchaseOrderId)).status_text).toMatch(/cancel/i);
  // spec: INV-R19; KB-I24
  await expect(statusCell(page)).toContainText(/cancel/i);
});

test('005-ui-05 Nhận đủ một dòng: có hàng đã nhận và đơn tự hoàn tất', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  await issue(api, data.purchaseOrderId);
  await loginUi(page, 'manager');
  await page.goto(orderUrl(data.purchaseOrderId, 'line-items'));

  await openReceiveForm(page);
  const dialog = page.getByRole('dialog');
  await quantityField(dialog).fill('50');
  await selectField(dialog, /location/i).fill('QA Warehouse');
  await page.getByRole('option').filter({ hasText: 'QA Warehouse', hasNotText: 'QA Shelf A' }).first().click();
  await submitButton(dialog).click();
  // spec: INV-R13
  await expect(dialog).toBeHidden();

  await page.getByRole('tab', { name: 'Received Stock' }).click();
  const received = page
    .getByRole('tabpanel', { name: 'Received Stock' })
    .getByRole('row')
    .filter({ hasText: 'QA Resistor 10k' })
    .filter({ has: page.getByRole('cell', { name: '50', exact: true }) });
  // spec: INV-R13
  await expect(received).toHaveCount(1);
  const stock = await stockOfOrder(api, data.purchaseOrderId);
  // spec: INV-R13; INV-R15
  expect(stock.map((s: any) => [num(s.quantity), s.location])).toEqual([[50, data.warehouseId]]);
  // spec: INV-R18
  expect((await getOrder(api, data.purchaseOrderId)).status_text).toMatch(/complete/i);

  await page.goto(orderUrl(data.purchaseOrderId, 'details'));
  // spec: INV-R18
  await expect(statusCell(page)).toHaveText(/^\s*Complete\s*$/i);
});

test('005-ui-06 Form nhận hàng mặc định vị trí theo destination của dòng; nhận một phần', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const order = await newOrder(api, data.supplierId, { destination: data.warehouseId });
  await newLine(api, order.pk, data.supplierPartId, { quantity: 10, destination: data.shelfId });
  await issue(api, order.pk);
  await loginUi(page, 'manager');
  await page.goto(orderUrl(order.pk, 'line-items'));

  await openReceiveForm(page);
  const dialog = page.getByRole('dialog');
  // spec: INV-R15
  await expect(dialog).toContainText('QA Shelf A');
  await quantityField(dialog).fill('4');
  await submitButton(dialog).click();
  // spec: INV-R13
  await expect(dialog).toBeHidden();

  const stock = await stockOfOrder(api, order.pk);
  // spec: INV-R15; INV-R13
  expect(stock.map((s: any) => [num(s.quantity), s.location])).toEqual([[4, data.shelfId]]);
  // spec: INV-R18
  expect((await getOrder(api, order.pk)).status_text).not.toMatch(/complete/i);
});

test('005-ui-07 Người chỉ xem không nhận được hàng trên giao diện', async ({ page, browser }) => {
  // assumption: tài liệu không nói giao diện ẩn hay vô hiệu thao tác nhận với người không có quyền
  const data = await seedApp();
  const api = await apiAs('manager');
  await issue(api, data.purchaseOrderId);

  await loginUi(page, 'manager');
  await page.goto(orderUrl(data.purchaseOrderId, 'line-items'));
  await lineRow(page).getByRole('button', { name: /row-action-menu/ }).click();
  // spec: INV-R13
  await expect(receiveControls(page).first()).toBeEnabled();

  const context = await browser.newContext();
  const viewer = await context.newPage();
  await loginUi(viewer, 'viewer');
  await viewer.goto(orderUrl(data.purchaseOrderId, 'line-items'));
  // spec: INV-R14 (điều kiện: trang đã tải dòng hàng)
  await expect(lineRow(viewer)).toBeVisible();
  for (const menu of await lineRow(viewer).getByRole('button', { name: /row-action-menu/ }).all()) {
    await menu.click();
  }
  // spec: INV-R14; AC4
  await expect(receiveControls(viewer)).toHaveCount(0);
  await context.close();
});

test('005-ui-08 Hoàn tất tay đơn chưa nhận hàng', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  await issue(api, data.purchaseOrderId);
  await loginUi(page, 'manager');
  await page.goto(orderUrl(data.purchaseOrderId, 'details'));

  await page.getByRole('button', { name: /\bcomplete\b/i }).first().click();
  const dialog = page.getByRole('dialog');
  // spec: INV-R18
  await expect(submitButton(dialog)).toBeVisible();
  const accept = dialog
    .getByRole('switch', { name: /incomplete/i, checked: false })
    .or(dialog.getByRole('checkbox', { name: /incomplete/i, checked: false }));
  for (const toggle of await accept.all()) {
    await toggle.press('Space');
  }
  await submitButton(dialog).click();
  // spec: INV-R18
  await expect(dialog).toBeHidden();

  // spec: INV-R18
  expect((await getOrder(api, data.purchaseOrderId)).status_text).toMatch(/complete/i);
  // spec: INV-R18
  await expect(statusCell(page)).toHaveText(/^\s*Complete\s*$/i);
  // spec: INV-R18
  expect(num((await getLine(api, data.purchaseLineId)).received)).toBe(0);
});

test('005-ui-09 Nhân bản đơn từ menu đơn giữ nhà cung cấp và dòng hàng', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const original = await getOrder(api, data.purchaseOrderId);
  const known = (await allOrders(api)).map((o: any) => o.pk);
  await loginUi(page, 'manager');
  await page.goto(orderUrl(data.purchaseOrderId, 'details'));

  await orderAction(page, /duplicate/i);
  const dialog = page.getByRole('dialog');
  await submitButton(dialog).click();
  const added = async () => (await allOrders(api)).filter((o: any) => !known.includes(o.pk));
  // spec: INV-R20
  await expect.poll(async () => (await added()).map((o: any) => o.supplier)).toEqual([data.supplierId]);

  const copy = (await added())[0];
  // spec: INV-R20
  await expect
    .poll(async () => (await linesOf(api, copy.pk)).map((l: any) => [l.part, num(l.quantity)]))
    .toContainEqual([data.supplierPartId, 50]);
  const originalLines = await linesOf(api, data.purchaseOrderId);
  // spec: INV-R20 (suy từ "tạo bản sao mới"); KB-I26
  expect(originalLines.map((l: any) => [l.part, num(l.quantity)])).toEqual([[data.supplierPartId, 50]]);
  const after = await getOrder(api, data.purchaseOrderId);
  // spec: INV-R20 (suy từ "tạo bản sao mới"); KB-I26
  expect([after.supplier, after.reference, after.status]).toEqual([original.supplier, original.reference, original.status]);
});

test('005-ui-10 Đơn quá Target Date được đánh dấu overdue trên giao diện', async ({ page }) => {
  // assumption: giao diện dùng chữ "Overdue" để đánh dấu
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newOrder(api, data.supplierId, { target_date: '2020-01-15' });
  const b = await newOrder(api, data.supplierId, { target_date: '2099-01-15' });
  await newLine(api, a.pk, data.supplierPartId);
  await newLine(api, b.pk, data.supplierPartId);
  await issue(api, a.pk);
  await issue(api, b.pk);
  const refB = (await getOrder(api, b.pk)).reference;
  await loginUi(page, 'manager');

  await page.goto(orderUrl(a.pk, 'details'));
  // spec: INV-R20
  await expect(page.getByText(/overdue/i).first()).toBeVisible();

  await page.goto(orderUrl(b.pk, 'details'));
  // spec: INV-R20 (điều kiện: trang đơn B đã tải)
  await expect(page.getByText(`Purchase Order: ${refB}`)).toBeVisible();
  // spec: INV-R20 (điều kiện: trang đơn B đã tải)
  await expect(statusCell(page)).toBeVisible();
  // spec: INV-R20
  await expect(page.getByText(/overdue/i)).toHaveCount(0);
});
