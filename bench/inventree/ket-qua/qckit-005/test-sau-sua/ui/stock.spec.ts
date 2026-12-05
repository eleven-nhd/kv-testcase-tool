import { test, expect } from '@playwright/test';
import { seedApp, apiAs, loginUi, userOf } from '../_qc/helpers';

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

const stockTable = '/web/stock/location/index/stock-items';
const selectField = (scope: any, name: RegExp) =>
  scope.getByRole('combobox', { name }).or(scope.getByRole('textbox', { name })).first();
const quantityField = (scope: any) =>
  scope.getByRole('textbox', { name: /quantity/i }).or(scope.getByRole('spinbutton', { name: /quantity/i })).first();
const submitButton = (scope: any) => scope.getByRole('button', { name: /submit/i });
const resistorRow = (page: any, quantity: string) =>
  page
    .getByRole('row')
    .filter({ hasText: 'QA Resistor 10k' })
    .filter({ has: page.getByRole('cell', { name: quantity, exact: true }) });

async function selectRow(page: any, quantity: string): Promise<void> {
  await resistorRow(page, quantity).getByRole('checkbox').check();
}

async function stockAction(page: any, name: RegExp): Promise<void> {
  await page.getByRole('button', { name: 'action-menu-stock-actions' }).click();
  await page.getByRole('menuitem', { name }).first().click();
}

async function pickShelf(page: any, scope: any): Promise<void> {
  await selectField(scope, /location/i).fill('QA Shelf A');
  await page.getByRole('option').filter({ hasText: 'QA Shelf A' }).first().click();
}

async function pickWarehouse(page: any, scope: any): Promise<void> {
  await selectField(scope, /location/i).fill('QA Warehouse');
  await page.getByRole('option').filter({ hasText: 'QA Warehouse', hasNotText: 'QA Shelf A' }).first().click();
}

test('005-ui-11 Thêm và bớt tồn từ bảng stock', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  await loginUi(page, 'manager');

  await page.goto(stockTable);
  await selectRow(page, '100');
  await stockAction(page, /add[\s-]?stock/i);
  const addDialog = page.getByRole('dialog');
  await quantityField(addDialog).fill('25');
  await submitButton(addDialog).click();
  // spec: INV-R21
  await expect(addDialog).toBeHidden();
  // spec: INV-R21
  await expect.poll(async () => num((await getStock(api, data.componentStockId)).quantity)).toBe(125);

  await page.goto(stockTable);
  await selectRow(page, '125');
  await stockAction(page, /remove[\s-]?stock/i);
  const removeDialog = page.getByRole('dialog');
  await quantityField(removeDialog).fill('5');
  await submitButton(removeDialog).click();
  // spec: INV-R22
  await expect(removeDialog).toBeHidden();
  // spec: INV-R22
  await expect.poll(async () => num((await getStock(api, data.componentStockId)).quantity)).toBe(120);
});

test('005-ui-12 Đếm tồn: ô điền sẵn số hiện tại, lưu số mới và vị trí mới', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  await loginUi(page, 'manager');
  await page.goto(stockTable);
  await selectRow(page, '100');
  await stockAction(page, /count[\s-]?stock/i);
  const dialog = page.getByRole('dialog');

  // spec: INV-R23
  await expect(quantityField(dialog)).toHaveValue(/^100(\.0+)?$/);
  await quantityField(dialog).fill('90');
  await pickShelf(page, dialog);
  await submitButton(dialog).click();
  // spec: INV-R23
  await expect(dialog).toBeHidden();

  // spec: INV-R23
  await expect.poll(async () => num((await getStock(api, data.componentStockId)).quantity)).toBe(90);
  // spec: INV-R24
  expect((await getStock(api, data.componentStockId)).location).toBe(data.shelfId);
});

test('005-ui-13 Chuyển nhiều item cùng lúc sang vị trí mới', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const a = await newItem(api, data.componentId, 4, data.warehouseId);
  const b = await newItem(api, data.componentId, 6, data.warehouseId);
  await loginUi(page, 'manager');
  await page.goto(stockTable);
  await selectRow(page, '4');
  await selectRow(page, '6');
  await stockAction(page, /\b(transfer|move)\b/i);
  const dialog = page.getByRole('dialog');
  await pickShelf(page, dialog);
  await submitButton(dialog).click();
  // spec: INV-R25
  await expect(dialog).toBeHidden();

  // spec: INV-R25
  await expect
    .poll(async () => [(await getStock(api, a.pk)).location, (await getStock(api, b.pk)).location])
    .toEqual([data.shelfId, data.shelfId]);
  // spec: INV-R25
  expect([num((await getStock(api, a.pk)).quantity), num((await getStock(api, b.pk)).quantity)]).toEqual([4, 6]);
});

test('005-ui-14 Gộp hai item từ bảng stock; tùy chọn cho phép khác biệt mặc định tắt', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  await newItem(api, data.componentId, 4, data.shelfId);
  await newItem(api, data.componentId, 6, data.shelfId);
  await loginUi(page, 'manager');
  await page.goto(stockTable);
  await selectRow(page, '4');
  await selectRow(page, '6');
  await stockAction(page, /merge/i);
  const dialog = page.getByRole('dialog');

  const suppliers = dialog.getByRole('switch', { name: /supplier/i }).or(dialog.getByRole('checkbox', { name: /supplier/i }));
  const status = dialog.getByRole('switch', { name: /status/i }).or(dialog.getByRole('checkbox', { name: /status/i }));
  // spec: INV-R29
  await expect(suppliers).toBeAttached();
  // spec: INV-R29
  await expect(suppliers).not.toBeChecked();
  // spec: INV-R29
  await expect(status).toBeAttached();
  // spec: INV-R29
  await expect(status).not.toBeChecked();

  await pickWarehouse(page, dialog);
  await submitButton(dialog).click();
  // spec: INV-R28
  await expect(dialog).toBeHidden();
  // spec: INV-R28
  await expect
    .poll(async () =>
      (await stockOfPart(api, data.componentId))
        .filter((s: any) => s.location === data.warehouseId && s.pk !== data.componentStockId)
        .map((s: any) => num(s.quantity)),
    )
    .toContain(10);
});

test('005-ui-15 Đổi trạng thái item sang Quarantined', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  await loginUi(page, 'manager');
  await page.goto(`/web/stock/item/${data.componentStockId}/details`);

  await page.getByRole('button', { name: 'action-menu-stock-item-actions' }).click();
  await page.getByRole('menuitem', { name: /edit/i }).first().click();
  const dialog = page.getByRole('dialog');
  await selectField(dialog, /status/i).click();
  await page.getByRole('option', { name: /Quarantined/ }).first().click();
  await submitButton(dialog).click();
  // spec: INV-R31
  await expect(dialog).toBeHidden();

  // spec: INV-R31
  await expect(page.getByText('Quarantined').first()).toBeVisible();
  const item = await getStock(api, data.componentStockId);
  // spec: Status2a7Enum; KB-I30
  expect(item.status).toBe(75);
  // spec: INV-R31
  expect(num(item.quantity)).toBe(100);
  const available = (await must(api.get(`/api/stock/?part=${data.componentId}&available=true&limit=100`))).results;
  // spec: INV-R32
  expect(available.map((s: any) => s.pk)).not.toContain(data.componentStockId);
});

test('005-ui-16 Panel History của item ghi thao tác thêm, bớt và người thực hiện', async ({ page }) => {
  // assumption: audit log bật (Q-20); panel mang tên History
  const data = await seedApp();
  const api = await apiAs('manager');
  await must(api.post('/api/stock/add/', { data: { items: [{ pk: data.componentStockId, quantity: '25' }] } }));
  await must(api.post('/api/stock/remove/', { data: { items: [{ pk: data.componentStockId, quantity: '5' }] } }));
  await loginUi(page, 'manager');
  await page.goto(`/web/stock/item/${data.componentStockId}/details`);

  await page.getByRole('tab', { name: 'History' }).click();
  const rows = page
    .getByRole('tabpanel', { name: 'History' })
    .getByRole('row')
    .filter({ hasText: userOf('manager').username });
  // spec: INV-R26; AC6
  await expect(rows.filter({ hasText: /(?<![\d.-])(?<!\d:)25(?![\d.:-])/ }).first()).toBeVisible();
  // spec: INV-R26; AC6
  await expect(rows.filter({ hasText: /(?<![\d.-])(?<!\d:)5(?![\d.:-])/ }).first()).toBeVisible();
});

test('005-ui-17 Bớt hết số lượng trên giao diện thì item Delete on Deplete bị xóa', async ({ page }) => {
  const data = await seedApp();
  const api = await apiAs('manager');
  const item = await newItem(api, data.componentId, 5, data.shelfId);
  await must(api.patch(`/api/stock/${item.pk}/`, { data: { delete_on_deplete: true } }));
  await loginUi(page, 'manager');
  await page.goto(stockTable);
  await selectRow(page, '5');
  await stockAction(page, /remove[\s-]?stock/i);
  const dialog = page.getByRole('dialog');
  await quantityField(dialog).fill('5');
  await submitButton(dialog).click();
  // spec: INV-R22
  await expect(dialog).toBeHidden();

  // spec: INV-R27; AC6
  await expect.poll(async () => (await api.get(`/api/stock/${item.pk}/`)).status()).toBe(404);

  await page.goto(stockTable);
  // spec: INV-R27 (điều kiện: bảng đã tải)
  await expect(page.getByRole('row').filter({ hasText: 'QA Sensor Board' })).toBeVisible();
  // spec: INV-R27
  await expect(page.getByRole('row').filter({ hasText: 'QA Resistor 10k' }).filter({ hasText: 'QA Shelf A' })).toHaveCount(0);
});
