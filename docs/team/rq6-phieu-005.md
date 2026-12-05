# Phiếu chấm RQ6: PBI 005

Bằng chứng gom bằng máy từ runs/20261205-144113/original và plan.json. **Máy không chấm.** Điền trạng thái vào cột "Trạng thái" của [rq6-mau.md](rq6-mau.md).

Danh sách assertion chỉ gồm những dòng **có dẫn mã quy tắc** trong chú thích `// spec:`. Assertion kiểm quy tắc mà dẫn mã khác không hiện ở đây: trước khi ghi "Chưa kiểm", đọc cả các ca liệt kê ở dòng "Ca nên đọc thêm".

## INV-R22 (AC6)

Remove Stock giảm số lượng tồn của mỗi stock item được chọn đúng bằng lượng đã nhập.

> «The in-stock quantity for each selected item is decreased by the given amount.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-22 | api/stock-adjust.spec.ts:43 | `expect(remove.status()).toBe(201)` | INV-R22; stock_remove_create |
| 005-api-22 | api/stock-adjust.spec.ts:47 | `expect(num(afterA.quantity)).toBe(12)` | INV-R22 |
| 005-api-22 | api/stock-adjust.spec.ts:49 | `expect(num(afterB.quantity)).toBe(22)` | INV-R22 |
| 005-api-22 | api/stock-adjust.spec.ts:51 | `expect(afterA.location).toBe(data.warehouseId)` | AC6; INV-R21; INV-R22 |
| 005-api-22 | api/stock-adjust.spec.ts:53 | `expect(afterB.location).toBe(data.warehouseId)` | AC6; INV-R21; INV-R22 |
| 005-api-23 | api/stock-adjust.spec.ts:80 | `expect(remove.status()).toBe(201)` | INV-R22 |
| 005-api-23 | api/stock-adjust.spec.ts:82 | `expect(num((await getStock(manager, item.pk)).quantity)).toBe(12)` | INV-R22 |
| 005-api-24 | api/stock-adjust.spec.ts:111 | `expect(still.status()).toBe(200)` | INV-R22; INV-R27 |
| 005-api-24 | api/stock-adjust.spec.ts:113 | `expect(num((await still.json()).quantity)).toBe(1)` | INV-R22; INV-R27 |
| 005-ui-11 | ui/stock.spec.ts:72 | `expect(removeDialog).toBeHidden()` | INV-R22 |
| 005-ui-11 | ui/stock.spec.ts:74 | `expect.poll(async () => num((await getStock(api, data.componentStockId)).quantity)).toBe(120)` | INV-R22 |
| 005-ui-17 | ui/stock.spec.ts:221 | `expect(dialog).toBeHidden()` | INV-R22 |

- Ca trong plan dẫn quy tắc: 005-api-22, 005-api-23, 005-api-24, 005-ui-11
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 005-ui-16

## INV-R20 (AC5)

Nhân bản đơn (Duplicate Order trong menu góc trên phải) tạo đơn mới dùng cùng nhà cung cấp và thông tin dòng hàng. Đơn tới Target Date mà chưa hoàn tất bị đánh dấu overdue.

> «Duplicating a Purchase Order allows the user to quickly create a new *copy* of an existing order, using the same supplier and line item information.» «select the *Duplicate Order* action from the menu in the top-right of the screen» «If the *Target Date* of the purchase order is reached but the order has not been completed, the order will be marked as *overdue*.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-20 | api/purchase-order.spec.ts:426 | `expect((await getOrder(api, a.pk)).overdue).toBe(true)` | INV-R20 |
| 005-api-20 | api/purchase-order.spec.ts:428 | `expect((await getOrder(api, b.pk)).overdue).toBe(false)` | INV-R20 |
| 005-api-20 | api/purchase-order.spec.ts:431 | `expect(listed).toContain(a.pk)` | INV-R20; order_po_list |
| 005-api-20 | api/purchase-order.spec.ts:433 | `expect(listed).not.toContain(b.pk)` | INV-R20; order_po_list |
| 005-api-20 | api/purchase-order.spec.ts:437 | `expect((await getOrder(api, a.pk)).overdue).toBe(false)` | INV-R20 |
| 005-api-20 | api/purchase-order.spec.ts:439 | `expect(await overdueIds()).not.toContain(a.pk)` | INV-R20 |
| 005-api-21 | api/purchase-order.spec.ts:453 | `expect(first.status()).toBe(201)` | INV-R20; PurchaseOrder.duplicate |
| 005-api-21 | api/purchase-order.spec.ts:456 | `expect(copy.pk).not.toBe(g.pk)` | INV-R20 |
| 005-api-21 | api/purchase-order.spec.ts:458 | `expect(copy.supplier).toBe(data.supplierId)` | INV-R20 |
| 005-api-21 | api/purchase-order.spec.ts:464 | `expect(second.status()).toBe(201)` | INV-R20; PurchaseOrder.duplicate |
| 005-api-21 | api/purchase-order.spec.ts:469 | `expect(copyLines.map((l: any) => [l.part, num(l.quantity), num(l.purchase_price)])).toContainEqual([data.supplierPartId, 50, 2])` | INV-R20 |
| 005-api-21 | api/purchase-order.spec.ts:478 | `expect(gLines.map((l: any) => num(l.quantity))).toEqual([50])` | INV-R20 (suy từ "tạo bản sao mới") |
| 005-api-21 | api/purchase-order.spec.ts:480 | `expect((await getOrder(api, g.pk)).status).toBe(original.status)` | INV-R20 (suy từ "tạo bản sao mới") |
| 005-ui-09 | ui/purchase-order.spec.ts:271 | `expect.poll(async () => (await added()).map((o: any) => o.supplier)).toEqual([data.supplierId])` | INV-R20 |
| 005-ui-09 | ui/purchase-order.spec.ts:275 | `expect.poll(async () => (await linesOf(api, copy.pk)).map((l: any) => [l.part, num(l.quantity)])).toContainEqual([data.supplierPartId, 50])` | INV-R20 |
| 005-ui-09 | ui/purchase-order.spec.ts:280 | `expect(originalLines.map((l: any) => [l.part, num(l.quantity)])).toEqual([[data.supplierPartId, 50]])` | INV-R20 (suy từ "tạo bản sao mới"); KB-I26 |
| 005-ui-09 | ui/purchase-order.spec.ts:283 | `expect([after.supplier, after.reference, after.status]).toEqual([original.supplier, original.reference, original.status])` | INV-R20 (suy từ "tạo bản sao mới"); KB-I26 |
| 005-ui-10 | ui/purchase-order.spec.ts:301 | `expect(page.getByText(/overdue/i).first()).toBeVisible()` | INV-R20 |
| 005-ui-10 | ui/purchase-order.spec.ts:305 | `expect(page.getByText(`Purchase Order: ${refB}`)).toBeVisible()` | INV-R20 (điều kiện: trang đơn B đã tải) |
| 005-ui-10 | ui/purchase-order.spec.ts:307 | `expect(statusCell(page)).toBeVisible()` | INV-R20 (điều kiện: trang đơn B đã tải) |
| 005-ui-10 | ui/purchase-order.spec.ts:309 | `expect(page.getByText(/overdue/i)).toHaveCount(0)` | INV-R20 |

- Ca trong plan dẫn quy tắc: 005-api-20, 005-api-21, 005-ui-09, 005-ui-10
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 005-api-18

## INV-R05 (AC2)

Khi tạo dòng đơn mua qua API, `merge_items` mặc định true: gộp các mục cùng part, destination và target date thành một dòng.

> «Merge items with the same part, destination and target date into one line item»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-07 | api/purchase-order.spec.ts:230 | `expect(merged).toHaveLength(1)` | INV-R05 |
| 005-api-07 | api/purchase-order.spec.ts:232 | `expect(num(merged[0].quantity)).toBe(5)` | INV-R05 |
| 005-api-07 | api/purchase-order.spec.ts:237 | `expect(await linesOf(api, order.pk)).toHaveLength(2)` | INV-R05 |
| 005-api-07 | api/purchase-order.spec.ts:240 | `expect(await linesOf(api, order.pk)).toHaveLength(3)` | INV-R05 |
| 005-api-07 | api/purchase-order.spec.ts:242 | `expect(num((await getLine(api, firstId)).quantity)).toBe(5)` | INV-R05 |
| 005-api-07 | api/purchase-order.spec.ts:246 | `expect(await linesOf(api, order.pk)).toHaveLength(4)` | INV-R05; PurchaseOrderLineItem.merge_items |

- Ca trong plan dẫn quy tắc: 005-api-07
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 005-api-06

## INV-R03 (AC1)

Dòng hàng thêm ở tab Order Items, nút Add Line Item; phải tham chiếu một supplier part, và chỉ supplier part của nhà cung cấp trên đơn mới chọn được.

> «Only parts from the supplier selected for the purchase order will be shown and can be selected» «While [line items](#add-line-items) must reference a particular supplier part»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-03 | api/purchase-order.spec.ts:83 | `expect(String(wrong.status())).toMatch(/^4\d\d$/)` | INV-R03; AC1 |
| 005-api-03 | api/purchase-order.spec.ts:85 | `expect(await linesOf(api, order.pk)).toHaveLength(0)` | INV-R03; AC1 |
| 005-api-03 | api/purchase-order.spec.ts:89 | `expect(String(noPart.status())).toMatch(/^4\d\d$/)` | INV-R03; PurchaseOrderLineItem.required |
| 005-api-03 | api/purchase-order.spec.ts:91 | `expect(await linesOf(api, order.pk)).toHaveLength(0)` | INV-R03; PurchaseOrderLineItem.required |
| 005-api-03 | api/purchase-order.spec.ts:95 | `expect(good.status()).toBe(201)` | INV-R03 |
| 005-api-03 | api/purchase-order.spec.ts:97 | `expect(await linesOf(api, order.pk)).toHaveLength(1)` | INV-R03 |
| 005-api-03 | api/purchase-order.spec.ts:102 | `expect(String(switched.status())).toMatch(/^4\d\d$/)` | INV-R03 |
| 005-api-03 | api/purchase-order.spec.ts:104 | `expect((await getLine(api, line.pk)).part).toBe(data.supplierPartId)` | INV-R03 |
| 005-ui-02 | ui/purchase-order.spec.ts:90 | `expect(wanted.first()).toBeVisible()` | INV-R03 |
| 005-ui-02 | ui/purchase-order.spec.ts:94 | `expect(page.getByRole('option').filter({ hasText: 'KB-SUP2-RES' })).toHaveCount(0)` | INV-R03 |
| 005-ui-02 | ui/purchase-order.spec.ts:100 | `expect.poll(async () => (await linesOf(api, order.pk)).map((l: any) => [l.part, num(l.quantity)])).toEqual([[data.supplierPartId, 7]])` | INV-R03 |

- Ca trong plan dẫn quy tắc: 005-api-03, 005-ui-02
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 005-api-01, 005-api-02, 005-api-04, 005-ui-01

## INV-R29 (AC7)

Supplier part và trạng thái tồn của các item gộp phải khớp, trừ khi người dùng chủ động cho phép khác nhau; hai tùy chọn này mặc định tắt.

> «supplier parts between all items have to match, unless user explicitly allows supplier parts to be different (see below)» «stock status between all items have to match, unless user explicitly allows stock status to be different (see below).» «user can decide to allow mismatched suppliers or status to be merged together (disabled by default).»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-30 | api/stock-merge.spec.ts:107 | `expect(String(noFlag.status())).toMatch(/^4\d\d$/)` | INV-R29; AC7 |
| 005-api-30 | api/stock-merge.spec.ts:109 | `expect([num((await getStock(api, a.pk)).quantity), num((await getStock(api, b.pk)).quantity)]).toEqual([4, 6])` | INV-R29; AC7 |
| 005-api-30 | api/stock-merge.spec.ts:113 | `expect(String(wrongFlag.status())).toMatch(/^4\d\d$/)` | INV-R29; AC7 |
| 005-api-30 | api/stock-merge.spec.ts:115 | `expect([num((await getStock(api, a.pk)).quantity), num((await getStock(api, b.pk)).quantity)]).toEqual([4, 6])` | INV-R29; AC7 |
| 005-api-30 | api/stock-merge.spec.ts:119 | `expect(allowed.status()).toBe(201)` | INV-R29; INV-R28 |
| 005-api-30 | api/stock-merge.spec.ts:121 | `expect(await quantitiesAt(api, data.componentId, data.shelfId)).toContain(10)` | INV-R29; INV-R28 |
| 005-api-31 | api/stock-merge.spec.ts:133 | `expect(String(noFlag.status())).toMatch(/^4\d\d$/)` | INV-R29; AC7 |
| 005-api-31 | api/stock-merge.spec.ts:135 | `expect([num((await getStock(api, a.pk)).quantity), num((await getStock(api, b.pk)).quantity)]).toEqual([4, 6])` | INV-R29; AC7 |
| 005-api-31 | api/stock-merge.spec.ts:139 | `expect(String(wrongFlag.status())).toMatch(/^4\d\d$/)` | INV-R29; AC7 |
| 005-api-31 | api/stock-merge.spec.ts:141 | `expect([num((await getStock(api, a.pk)).quantity), num((await getStock(api, b.pk)).quantity)]).toEqual([4, 6])` | INV-R29; AC7 |
| 005-api-31 | api/stock-merge.spec.ts:145 | `expect(allowed.status()).toBe(201)` | INV-R29; INV-R28 |
| 005-api-31 | api/stock-merge.spec.ts:147 | `expect(await quantitiesAt(api, data.componentId, data.shelfId)).toContain(10)` | INV-R29; INV-R28 |
| 005-ui-14 | ui/stock.spec.ts:139 | `expect(suppliers).toBeAttached()` | INV-R29 |
| 005-ui-14 | ui/stock.spec.ts:141 | `expect(suppliers).not.toBeChecked()` | INV-R29 |
| 005-ui-14 | ui/stock.spec.ts:143 | `expect(status).toBeAttached()` | INV-R29 |
| 005-ui-14 | ui/stock.spec.ts:145 | `expect(status).not.toBeChecked()` | INV-R29 |

- Ca trong plan dẫn quy tắc: 005-api-30, 005-api-31, 005-ui-14
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 005-api-27, 005-api-28, 005-api-29, 005-api-45

## INV-R36 (AC3, AC5)

API có thao tác riêng để phát hành, tạm giữ, hủy và hoàn tất đơn mua (`POST /order/po/{id}/issue/`, `hold/`, `cancel/`, `complete/`). Hoàn tất nhận cờ `accept_incomplete`, mặc định false, để cho phép đóng đơn còn dòng chưa nhận đủ.

> «API endpoint to 'place_order' the current item.» «API endpoint to 'hold_order' the current item.» «API endpoint to 'cancel_order' the current item.» «API endpoint to 'complete_order' the current item.» «Allow order to be closed with incomplete line items»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-10 | api/purchase-order.spec.ts:311 | `expect(issued.status()).toBe(201)` | INV-R12; INV-R36 |
| 005-api-10 | api/purchase-order.spec.ts:314 | `expect(afterIssue.status).not.toBe(s0)` | INV-R12; INV-R36 |
| 005-api-10 | api/purchase-order.spec.ts:320 | `expect(held.status()).toBe(201)` | INV-R36; order_po_hold_create |
| 005-api-10 | api/purchase-order.spec.ts:323 | `expect(afterHold.status_text).toMatch(/hold/i)` | INV-R36; order_po_hold_create |
| 005-api-10 | api/purchase-order.spec.ts:327 | `expect(cancelled.status()).toBe(201)` | INV-R19; INV-R36 |
| 005-api-10 | api/purchase-order.spec.ts:330 | `expect(afterCancel.status_text).toMatch(/cancel/i)` | INV-R19; INV-R36 |
| 005-api-10 | api/purchase-order.spec.ts:332 | `expect(afterCancel.status).not.toBe(afterHold.status)` | INV-R19; INV-R36 |
| 005-api-11 | api/purchase-order.spec.ts:350 | `expect(cancelDraft.status()).toBe(201)` | INV-R19; INV-R36 |
| 005-api-11 | api/purchase-order.spec.ts:353 | `expect(cancelPlaced.status()).toBe(201)` | INV-R19; INV-R36 |
| 005-api-11 | api/purchase-order.spec.ts:357 | `expect(draftAfter.status_text).toMatch(/cancel/i)` | INV-R19; INV-R36 |
| 005-api-11 | api/purchase-order.spec.ts:359 | `expect(draftAfter.status).not.toBe(draftBefore)` | INV-R19; INV-R36 |
| 005-api-11 | api/purchase-order.spec.ts:362 | `expect(placedAfter.status_text).toMatch(/cancel/i)` | INV-R19; INV-R36 |
| 005-api-11 | api/purchase-order.spec.ts:364 | `expect(placedAfter.status).not.toBe(placedBefore)` | INV-R19; INV-R36 |
| 005-api-19 | api/purchase-order.spec.ts:401 | `expect(done.status()).toBe(201)` | INV-R18; INV-R36 |
| 005-api-19 | api/purchase-order.spec.ts:404 | `expect(order.status_text).toMatch(/complete/i)` | INV-R18; INV-R36 |
| 005-api-43 | api/purchase-order.spec.ts:494 | `expect(String(res.status())).toMatch(/^4\d\d$/)` | INV-R36; PurchaseOrderComplete.accept_incomplete |
| 005-api-43 | api/purchase-order.spec.ts:497 | `expect(after.status).toBe(before)` | INV-R36; PurchaseOrderComplete.accept_incomplete |
| 005-api-43 | api/purchase-order.spec.ts:499 | `expect(after.status_text).not.toMatch(/complete/i)` | INV-R36; PurchaseOrderComplete.accept_incomplete |

- Ca trong plan dẫn quy tắc: 005-api-10, 005-api-11, 005-api-19, 005-api-43
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 005-api-18

## INV-R33 (AC9)

Mặc định serial phải duy nhất trong một part (gồm cả biến thể). Serial sửa được sau khi tạo (Edit trong menu actions của trang stock item) và chịu cùng quy tắc kiểm như lúc tạo.

> «By default, serial numbers must be unique across any given [Part](../part/index.md) instance (including any variants of that part).» «This can be achieved by navigating to the stock item's detail page, and selecting the "Edit" option from the actions menu.» «Note that any serial number adjustments are subject to the same validation rules as when the stock item was created.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-47 | api/receive.spec.ts:275 | `expect(String(res.status())).toMatch(/^4\d\d$/)` | INV-R33; INV-R17 |
| 005-api-47 | api/receive.spec.ts:277 | `expect(num((await getLine(api, line.pk)).received)).toBe(0)` | INV-R33; INV-R17 |
| 005-api-47 | api/receive.spec.ts:279 | `expect((await stockOfPart(api, part.pk)).map((s: any) => String(s.serial))).toEqual(['103'])` | INV-R33; INV-R17 |
| 005-api-35 | api/stock-status-serial.spec.ts:120 | `expect(String(dup.status())).toMatch(/^4\d\d$/)` | INV-R33; AC9 |
| 005-api-35 | api/stock-status-serial.spec.ts:122 | `expect((await serialsOf(api, first.pk)).filter((s: number) => s === 11)).toHaveLength(1)` | INV-R33; AC9 |
| 005-api-35 | api/stock-status-serial.spec.ts:126 | `expect(otherPart.status()).toBe(201)` | INV-R33 |
| 005-api-35 | api/stock-status-serial.spec.ts:130 | `expect(String(variantDup.status())).toMatch(/^4\d\d$/)` | INV-R33 |
| 005-api-35 | api/stock-status-serial.spec.ts:132 | `expect(await stockOfPart(api, variant.pk)).toHaveLength(0)` | INV-R33 |
| 005-api-35 | api/stock-status-serial.spec.ts:136 | `expect(variantOk.status()).toBe(201)` | INV-R33 |
| 005-api-36 | api/stock-status-serial.spec.ts:148 | `expect(String(dup.status())).toMatch(/^4\d\d$/)` | INV-R33 |
| 005-api-36 | api/stock-status-serial.spec.ts:150 | `expect(String((await getStock(api, item.pk)).serial)).toBe('13')` | INV-R33 |
| 005-api-36 | api/stock-status-serial.spec.ts:154 | `expect(free.status()).toBe(200)` | INV-R33 |
| 005-api-36 | api/stock-status-serial.spec.ts:156 | `expect(String((await getStock(api, item.pk)).serial)).toBe('20')` | INV-R33 |
| 005-api-46 | api/stock-status-serial.spec.ts:168 | `expect(String(overlap.status())).toMatch(/^4\d\d$/)` | INV-R33 |
| 005-api-46 | api/stock-status-serial.spec.ts:171 | `expect(String(repeated.status())).toMatch(/^4\d\d$/)` | INV-R33 |
| 005-api-46 | api/stock-status-serial.spec.ts:173 | `expect(await serialsOf(api, part.pk)).toEqual([10, 11, 12, 13])` | INV-R33 |

- Ca trong plan dẫn quy tắc: 005-api-35, 005-api-36, 005-api-46, 005-api-47
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): không có

## INV-R08 (AC2)

Mức giá (price break) áp dụng khi mua ít nhất số lượng đã ghi; giá là giá của một gói; được dùng để gợi ý giá mua.

> «Each price break defines the price of the supplier part when purchasing at least the specified quantity.» «The price entered for a supplier price break is the price of a *single pack*» «Suggest a purchase price when adding a supplier part to a [purchase order](./purchase_order.md)»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-08 | api/purchase-order.spec.ts:262 | `expect(num((await getLine(api, q9.pk)).purchase_price)).toBe(2)` | INV-R07; INV-R08 |
| 005-api-08 | api/purchase-order.spec.ts:264 | `expect(num((await getLine(api, q10.pk)).purchase_price)).toBe(1.5)` | INV-R07; INV-R08 |
| 005-api-08 | api/purchase-order.spec.ts:266 | `expect(num((await getLine(api, q20.pk)).purchase_price)).toBe(1.5)` | INV-R07; INV-R08 |
| 005-api-09 | api/purchase-order.spec.ts:292 | `expect(num((await getLine(api, b.pk)).purchase_price)).toBe(1.5)` | INV-R07; INV-R08 |

- Ca trong plan dẫn quy tắc: 005-api-08, 005-api-09
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 005-api-06

## INV-R11 (AC1)

Supplier part bị tắt (`active`) không còn được chọn cho đơn mua mới; đơn mua đã tham chiếu nó giữ nguyên.

> «By disabling the part in the InvenTree system, it will no longer be available for selection in new purchase orders. However, any existing purchase orders which reference the supplier part will remain intact.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-04 | api/purchase-order.spec.ts:123 | `expect(kept.part).toBe(off.pk)` | INV-R11 |
| 005-api-04 | api/purchase-order.spec.ts:125 | `expect(num(kept.quantity)).toBe(3)` | INV-R11 |
| 005-api-04 | api/purchase-order.spec.ts:130 | `expect(String(res.status())).toMatch(/^4\d\d$/)` | AC1; INV-R11 |
| 005-api-04 | api/purchase-order.spec.ts:132 | `expect(await linesOf(api, p2.pk)).toHaveLength(0)` | AC1; INV-R11 |
| 005-ui-02 | ui/purchase-order.spec.ts:92 | `expect(page.getByRole('option').filter({ hasText: 'KB-OFF' })).toHaveCount(0)` | INV-R11 |

- Ca trong plan dẫn quy tắc: 005-api-04, 005-ui-02
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 005-api-01, 005-api-02, 005-api-03, 005-ui-01

## INV-R15 (AC4)

Khi nhận phải chỉ định vị trí. Vị trí mặc định là destination của đơn; destination ghi ở dòng hàng thắng destination của đơn.

> «When receiving items from a purchase order, the location of the items must be specified.» «When receiving items, the location will default to the destination location.» «A destination specified at the line item level will override the destination specified at the order level.»

| TC-ID | Vị trí | Assertion | Chú thích nguồn |
|---|---|---|---|
| 005-api-12 | api/receive.spec.ts:54 | `expect(item.location).toBe(data.warehouseId)` | INV-R15 |
| 005-api-15 | api/receive.spec.ts:126 | `expect(res.status()).toBe(201)` | INV-R15; order_po_receive_create |
| 005-api-15 | api/receive.spec.ts:129 | `expect(stock.map((s: any) => [num(s.quantity), s.location]).sort((x: any, y: any) => x[0] - y[0])).toEqual([ [2, data.warehouseId], [3, data.shelfId], ])` | INV-R15; KB-I08 |
| 005-api-15 | api/receive.spec.ts:137 | `expect(stock2.map((s: any) => s.location)).toEqual([data.shelfId])` | INV-R15 |
| 005-api-16 | api/receive.spec.ts:150 | `expect(String(res.status())).toMatch(/^4\d\d$/)` | INV-R15 |
| 005-api-16 | api/receive.spec.ts:152 | `expect(num((await getLine(api, data.purchaseLineId)).received)).toBe(0)` | INV-R15 |
| 005-api-16 | api/receive.spec.ts:154 | `expect(await stockOfOrder(api, id)).toHaveLength(0)` | INV-R15 |
| 005-api-16 | api/receive.spec.ts:158 | `expect(control.status()).toBe(201)` | INV-R15; order_po_receive_create |
| 005-ui-05 | ui/purchase-order.spec.ts:169 | `expect(stock.map((s: any) => [num(s.quantity), s.location])).toEqual([[50, data.warehouseId]])` | INV-R13; INV-R15 |
| 005-ui-06 | ui/purchase-order.spec.ts:190 | `expect(dialog).toContainText('QA Shelf A')` | INV-R15 |
| 005-ui-06 | ui/purchase-order.spec.ts:198 | `expect(stock.map((s: any) => [num(s.quantity), s.location])).toEqual([[4, data.shelfId]])` | INV-R15; INV-R13 |

- Ca trong plan dẫn quy tắc: 005-api-12, 005-api-15, 005-api-16, 005-ui-05, 005-ui-06
- Ca nên đọc thêm (cùng AC hoặc plan dẫn, chưa hiện ở bảng trên): 005-api-17, 005-ui-07
