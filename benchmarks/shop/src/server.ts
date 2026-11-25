import express, { type Request, type Response } from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * "Shop" - second benchmark target: products, orders with a status machine and stock rules.
 * Business rules (stock, totals, transitions) live in the OpenAPI descriptions, so a generator that
 * only reads schemas cannot find them. Correct behaviour is the default; seeded bugs (S1..S11) are
 * switched on with BUGS=S1,S3,... (see ../bugs.json).
 */

type Status = 'created' | 'paid' | 'shipped' | 'cancelled';
interface Product { id: number; name: string; price: number; stock: number }
interface Order { id: number; productId: number; quantity: number; status: Status; total: number; createdAt: string }

export function createApp(bugs: Set<string>) {
  const app = express();
  app.use(express.json());

  let products: Product[] = [];
  let orders: Order[] = [];
  let nextProductId = 1;
  let nextOrderId = 1;
  const has = (id: string) => bugs.has(id);
  const bad = (res: Response, msg: string) => res.status(400).json({ error: msg });
  const missing = (res: Response, what: string) => res.status(404).json({ error: `${what} not found` });
  const conflict = (res: Response, msg: string) => res.status(409).json({ error: msg });
  const round2 = (n: number) => Math.round(n * 100) / 100;

  // ---- ops ----
  app.get('/healthz', (_req, res) => res.json({ ok: true, bugs: [...bugs] }));
  app.post('/__reset', (_req, res) => {
    products = [];
    orders = [];
    nextProductId = 1;
    nextOrderId = 1;
    res.status(204).end();
  });

  // ---- API ----
  function validateProduct(b: any): string | null {
    if (typeof b !== 'object' || b === null) return 'body must be an object';
    if (typeof b.name !== 'string' || b.name.length < 1 || b.name.length > 80) return 'name must be 1..80 chars';
    const minPrice = has('S7') ? -1000000000 : 0.01; // S7: negative prices accepted
    if (typeof b.price !== 'number' || b.price < minPrice || b.price > 100000) return 'price must be a number in 0.01..100000';
    if (!Number.isInteger(b.stock) || b.stock < 0) return 'stock must be an integer >= 0';
    return null;
  }

  app.post('/products', (req: Request, res: Response) => {
    const err = validateProduct(req.body);
    if (err) return bad(res, err);
    const { name, price, stock } = req.body;
    const p: Product = { id: nextProductId++, name, price, stock };
    products.push(p);
    res.status(201).json(p);
  });

  app.get('/products', (req: Request, res: Response) => {
    const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
    const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return bad(res, 'limit must be 1..100');
    if (!Number.isInteger(offset) || offset < 0) return bad(res, 'offset must be >= 0');
    let list = products;
    if (req.query.maxPrice !== undefined) {
      const max = Number(req.query.maxPrice);
      if (Number.isNaN(max) || max < 0) return bad(res, 'maxPrice must be a number >= 0');
      list = has('S8') ? products.filter((p) => p.price >= max) : products.filter((p) => p.price <= max); // S8: inverted filter
    }
    res.json({ items: list.slice(offset, offset + limit), total: list.length });
  });

  app.get('/products/:id', (req: Request, res: Response) => {
    const p = products.find((x) => x.id === Number(req.params.id));
    if (!p) return missing(res, 'product');
    res.json(p);
  });

  app.put('/products/:id', (req: Request, res: Response) => {
    const p = products.find((x) => x.id === Number(req.params.id));
    if (!p) return missing(res, 'product');
    const err = validateProduct(req.body);
    if (err) return bad(res, err);
    Object.assign(p, { name: req.body.name, price: req.body.price, stock: req.body.stock });
    res.json(p);
  });

  app.delete('/products/:id', (req: Request, res: Response) => {
    const idx = products.findIndex((x) => x.id === Number(req.params.id));
    if (idx === -1) return missing(res, 'product');
    const active = orders.some((o) => o.productId === products[idx].id && o.status !== 'cancelled');
    if (active && !has('S9')) return conflict(res, 'product has active orders'); // S9: deleted despite active orders
    products.splice(idx, 1);
    res.status(204).end();
  });

  app.post('/orders', (req: Request, res: Response) => {
    const b = req.body;
    if (typeof b !== 'object' || b === null) return bad(res, 'body must be an object');
    const maxQty = has('S11') ? 99 : 100; // S11: off-by-one on the quantity bound
    if (!Number.isInteger(b.productId) || b.productId < 1) return bad(res, 'productId must be an integer >= 1');
    if (!Number.isInteger(b.quantity) || b.quantity < 1 || b.quantity > maxQty) return bad(res, 'quantity must be an integer in 1..100');
    const p = products.find((x) => x.id === b.productId);
    if (!p) return missing(res, 'product');
    if (p.stock < b.quantity && !has('S6')) return conflict(res, 'insufficient stock'); // S6: oversell
    if (!has('S2')) p.stock -= b.quantity; // S2: stock never decreases
    const total = has('S1') ? p.price : round2(p.price * b.quantity); // S1: total ignores quantity
    const o: Order = { id: nextOrderId++, productId: p.id, quantity: b.quantity, status: 'created', total, createdAt: new Date().toISOString() };
    orders.push(o);
    res.status(201).json(o);
  });

  const STATUSES = ['created', 'paid', 'shipped', 'cancelled'];
  app.get('/orders', (req: Request, res: Response) => {
    let list = orders;
    if (req.query.status !== undefined) {
      if (!STATUSES.includes(String(req.query.status))) return bad(res, 'status must be one of ' + STATUSES.join(','));
      list = orders.filter((o) => o.status === req.query.status);
    }
    res.json({ items: list, total: list.length });
  });

  app.get('/orders/:id', (req: Request, res: Response) => {
    const o = orders.find((x) => x.id === Number(req.params.id));
    if (!o) return missing(res, 'order');
    res.json(o);
  });

  app.post('/orders/:id/pay', (req: Request, res: Response) => {
    const o = orders.find((x) => x.id === Number(req.params.id));
    if (!o) {
      if (has('S10')) return res.status(500).json({ error: 'unexpected' }); // S10: 500 instead of 404
      return missing(res, 'order');
    }
    if (o.status !== 'created' && !(has('S4') && o.status === 'cancelled')) return conflict(res, 'only created orders can be paid'); // S4: cancelled orders can be paid
    o.status = 'paid';
    res.json(o);
  });

  app.post('/orders/:id/ship', (req: Request, res: Response) => {
    const o = orders.find((x) => x.id === Number(req.params.id));
    if (!o) return missing(res, 'order');
    if (o.status !== 'paid' && !(has('S5') && o.status === 'created')) return conflict(res, 'only paid orders can be shipped'); // S5: unpaid orders can be shipped
    o.status = 'shipped';
    res.json(o);
  });

  app.post('/orders/:id/cancel', (req: Request, res: Response) => {
    const o = orders.find((x) => x.id === Number(req.params.id));
    if (!o) return missing(res, 'order');
    if (o.status !== 'created' && o.status !== 'paid') return conflict(res, 'only created or paid orders can be cancelled');
    const p = products.find((x) => x.id === o.productId);
    if (p && !has('S3')) p.stock += o.quantity; // S3: cancelled quantity is not returned to stock
    o.status = 'cancelled';
    res.json(o);
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT ?? 3100);
  const bugs = new Set((process.env.BUGS ?? '').split(',').map((s) => s.trim()).filter(Boolean));
  createApp(bugs).listen(port, () => console.log(`shop on :${port} bugs=[${[...bugs]}]`));
}
