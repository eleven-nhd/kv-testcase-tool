# Experiment comparison

Generated 2026-12-05T05:30:56.458Z from 35 run(s) (2 mock run(s) excluded).

- **compile**: spec files without tsc errors. **executable**: tests that run to an assertion on the clean app (pass or assertion failure; no script error/timeout).
- **bugs found**: seeded bugs (bugs.json) caught by a test that passes on the clean app. **mutation score**: killed / valid automatic mutants (lower bound; equivalent mutants count as survivors).
- Cells with `±` are mean ± sample sd over `n` runs; with n = 1 there is no variance estimate.

| config (app/layer/label) | n | tests | compile | executable | pass (clean) | stable pass | bugs found | mutation score | LLM tokens in/out | repair: first → last pass |
|---|---|---|---|---|---|---|---|---|---|---|
| bookshelf/api/det | 1 | 44 | 100.0% | 100.0% | 100.0% | 100.0% | 4 / 5 | 92.5% | – | – |
| bookshelf/api/hybrid-repair0 | 1 | 55 | 100.0% | 100.0% | 92.7% | 92.7% | 5 / 5 | 92.5% | 0 / 0 | – |
| bookshelf/api/hybrid-repair2 | 3 | 54 ± 2 | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 5 ± 0 / 5 | 92.5% ± 0.0% | 5232 ± 3246 / 9325 ± 5758 | 87.9% ± 21.0% → 100.0% ± 0.0% |
| bookshelf/api/llm-only-repair2 | 3 | 11 ± 2 | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 4 ± 0 / 5 | 67.2% ± 10.4% | 2694 ± 0 / 6265 ± 457 | 100.0% ± 0.0% → 100.0% ± 0.0% |
| bookshelf/api/naive-repair0 | 2 | 17 ± 2 | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 3 ± 0 / 5 | 65.7% ± 8.4% | 2352 ± 0 / 5566 ± 887 | – |
| bookshelf/api/schemathesis | 1 | 6 | – | – | – | – | 3 / 5 | 79.1% | – | – |
| bookshelf/api/schemathesis-allchecks | 3 | 6 ± 0 | – | – | – | – | 3 ± 0 / 5 | 86.1% ± 12.5% | – | – |
| bookshelf/ui/ui-nosnapshot-repair2 | 2 | 11 ± 0 | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 2 ± 0 / 2 | – | 8554 ± 2621 / 39602 ± 17760 | 36.4% ± 0.0% → 100.0% ± 0.0% |
| bookshelf/ui/ui-snapshot-repair2 | 2 | 11 ± 0 | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 2 ± 0 / 2 | – | 3184 ± 1624 / 8580 ± 4572 | 72.7% ± 0.0% → 100.0% ± 0.0% |
| realworld/api/llm-only-repair2 | 2 | 45 ± 1 | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 100.0% ± 0.0% | 0 ± 0 / 0 | 52.0% ± 0.9% | 366 ± 517 / 1074 ± 1519 | 100.0% ± 0.0% → 100.0% ± 0.0% |
| realworld/api/schemathesis-allchecks | 3 | 20 ± 0 | – | – | – | – | 0 ± 0 / 0 | 35.1% ± 11.3% | – | – |
| shop/api/det | 1 | 63 | 100.0% | 100.0% | 93.7% | 93.7% | 1 / 11 | 77.5% | – | – |
| shop/api/hybrid-repair2 | 3 | 83 ± 2 | 100.0% ± 0.0% | 99.6% ± 0.7% | 94.8% ± 0.7% | 94.8% ± 0.7% | 6 ± 1 / 11 | 92.9% ± 1.4% | 14877 ± 8085 / 22345 ± 12362 | 56.0% ± 5.3% → 98.4% ± 2.7% |
| shop/api/llm-only-repair2 | 2 | 22 ± 2 | 100.0% ± 0.0% | 97.8% ± 3.1% | 67.3% ± 3.2% | 67.3% ± 3.2% | 3 ± 1 / 11 | 53.1% ± 8.0% | 19691 ± 437 / 32838 ± 8386 | 67.3% ± 3.2% → 67.3% ± 3.2% |
| shop/api/naive-repair0 | 2 | 37 ± 0 | 100.0% ± 0.0% | 100.0% ± 0.0% | 67.6% ± 3.8% | 67.6% ± 3.8% | 3 ± 1 / 11 | 55.6% ± 0.9% | 5698 ± 0 / 9724 ± 2062 | – |
| shop/api/schemathesis | 1 | 12 | – | – | – | – | 2 / 11 | 63.7% | – | – |
| shop/api/schemathesis-allchecks | 3 | 12 ± 0 | – | – | – | – | 1 ± 0 / 11 | 69.2% ± 13.4% | – | – |

## Seeded bugs caught (share of runs)

| config | B1 | B2 | B3 | B4 | B5 | B6 | B7 | S1 | S10 | S11 | S2 | S3 | S4 | S5 | S6 | S7 | S8 | S9 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| bookshelf/api/det | 1/1 | 1/1 | 1/1 | 0/1 | 1/1 | · | · | · | · | · | · | · | · | · | · | · | · | · |
| bookshelf/api/hybrid-repair0 | 1/1 | 1/1 | 1/1 | 1/1 | 1/1 | · | · | · | · | · | · | · | · | · | · | · | · | · |
| bookshelf/api/hybrid-repair2 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | · | · | · | · | · | · | · | · | · | · | · | · | · |
| bookshelf/api/llm-only-repair2 | 3/3 | 3/3 | 0/3 | 3/3 | 3/3 | · | · | · | · | · | · | · | · | · | · | · | · | · |
| bookshelf/api/naive-repair0 | 2/2 | 2/2 | 0/2 | 0/2 | 2/2 | · | · | · | · | · | · | · | · | · | · | · | · | · |
| bookshelf/api/schemathesis | 1/1 | 1/1 | 0/1 | 0/1 | 1/1 | · | · | · | · | · | · | · | · | · | · | · | · | · |
| bookshelf/api/schemathesis-allchecks | 1/3 | 3/3 | 1/3 | 1/3 | 3/3 | · | · | · | · | · | · | · | · | · | · | · | · | · |
| bookshelf/ui/ui-nosnapshot-repair2 | · | · | · | · | · | 2/2 | 2/2 | · | · | · | · | · | · | · | · | · | · | · |
| bookshelf/ui/ui-snapshot-repair2 | · | · | · | · | · | 2/2 | 2/2 | · | · | · | · | · | · | · | · | · | · | · |
| realworld/api/llm-only-repair2 | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| realworld/api/schemathesis-allchecks | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · | · |
| shop/api/det | · | · | · | · | · | · | · | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 | 1/1 | 0/1 | 0/1 |
| shop/api/hybrid-repair2 | · | · | · | · | · | · | · | 0/3 | 2/3 | 0/3 | 0/3 | 3/3 | 2/3 | 3/3 | 3/3 | 3/3 | 3/3 | 0/3 |
| shop/api/llm-only-repair2 | · | · | · | · | · | · | · | 0/2 | 2/2 | 0/2 | 0/2 | 0/2 | 0/2 | 0/2 | 0/2 | 1/2 | 2/2 | 0/2 |
| shop/api/naive-repair0 | · | · | · | · | · | · | · | 0/2 | 2/2 | 0/2 | 0/2 | 0/2 | 0/2 | 0/2 | 0/2 | 2/2 | 1/2 | 0/2 |
| shop/api/schemathesis | · | · | · | · | · | · | · | 1/1 | 1/1 | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 | 0/1 |
| shop/api/schemathesis-allchecks | · | · | · | · | · | · | · | 0/3 | 3/3 | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 |

## Mutants that survived (candidates for missing tests or equivalent mutants)

- L79-2 [CONST+] const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);   =>   const limit = req.query.limit === undefined ? 21 : Number(req.query.limit);  _(survived in 13/31 mutation run(s))_
- L79-3 [CONST-] const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);   =>   const limit = req.query.limit === undefined ? 19 : Number(req.query.limit);  _(survived in 13/31 mutation run(s))_
- L80-2 [CONST+] const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);   =>   const offset = req.query.offset === undefined ? 1 : Number(req.query.offset);  _(survived in 13/31 mutation run(s))_
- L55-3 [LOGIC] if (typeof body !== 'object' || body === null) return 'body must be an object';   =>   if (typeof body !== 'object' && body === null) return 'body must be an object';  _(survived in 12/31 mutation run(s))_
- L55-4 [STMT-DEL] if (typeof body !== 'object' || body === null) return 'body must be an object';   =>   /* removed */  _(survived in 12/31 mutation run(s))_
- L42-3 [LOGIC] if (typeof b !== 'object' || b === null) return 'body must be an object';   =>   if (typeof b !== 'object' && b === null) return 'body must be an object';  _(survived in 12/31 mutation run(s))_
- L60-2 [CONST+] const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);   =>   const limit = req.query.limit === undefined ? 21 : Number(req.query.limit);  _(survived in 11/31 mutation run(s))_
- L60-3 [CONST-] const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);   =>   const limit = req.query.limit === undefined ? 19 : Number(req.query.limit);  _(survived in 11/31 mutation run(s))_
- L61-2 [CONST+] const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);   =>   const offset = req.query.offset === undefined ? 1 : Number(req.query.offset);  _(survived in 11/31 mutation run(s))_
- L152-1 [EQ] const p = products.find((x) => x.id === o.productId);   =>   const p = products.find((x) => x.id !== o.productId);  _(survived in 10/31 mutation run(s))_
- L91-1 [EQ] const active = orders.some((o) => o.productId === products[idx].id && o.status !== 'cancelled');   =>   const active = orders.some((o) => o.productId !== products[idx].id && o.status !== 'cancelled');  _(survived in 9/31 mutation run(s))_
- L91-3 [LOGIC] const active = orders.some((o) => o.productId === products[idx].id && o.status !== 'cancelled');   =>   const active = orders.some((o) => o.productId === products[idx].id || o.status !== 'cancelled');  _(survived in 9/31 mutation run(s))_
- L43-9 [CONST-] if (typeof b.name !== 'string' || b.name.length < 1 || b.name.length > 80) return 'name must be 1..80 chars';   =>   if (typeof b.name !== 'string' || b.name.length < 1 || b.name.length > 79) return 'name must be 1..80 chars';  _(survived in 8/31 mutation run(s))_
- L45-2 [ROR] if (typeof b.price !== 'number' || b.price < minPrice || b.price > 100000) return 'price must be a number in 0.01..100000';   =>   if (typeof b.price !== 'number' || b.price < minPrice || b.price >= 100000) return 'price must be a number in 0.01..100000';  _(survived in 8/31 mutation run(s))_
- L58-2 [ROR] if (typeof title !== 'string' || title.length < 1 || title.length > 100)   =>   if (typeof title !== 'string' || title.length < 1 || title.length >= 100)  _(survived in 7/31 mutation run(s))_
- L58-9 [CONST-] if (typeof title !== 'string' || title.length < 1 || title.length > 100)   =>   if (typeof title !== 'string' || title.length < 1 || title.length > 99)  _(survived in 7/31 mutation run(s))_
- L149-1 [EQ] const o = orders.find((x) => x.id === Number(req.params.id));   =>   const o = orders.find((x) => x.id !== Number(req.params.id));  _(survived in 7/31 mutation run(s))_
- L151-1 [EQ] if (o.status !== 'created' && o.status !== 'paid') return conflict(res, 'only created or paid orders can be cancelled');   =>   if (o.status === 'created' && o.status !== 'paid') return conflict(res, 'only created or paid orders can be cancelled');  _(survived in 7/31 mutation run(s))_
- L151-2 [EQ] if (o.status !== 'created' && o.status !== 'paid') return conflict(res, 'only created or paid orders can be cancelled');   =>   if (o.status !== 'created' && o.status === 'paid') return conflict(res, 'only created or paid orders can be cancelled');  _(survived in 7/31 mutation run(s))_
- L151-3 [LOGIC] if (o.status !== 'created' && o.status !== 'paid') return conflict(res, 'only created or paid orders can be cancelled');   =>   if (o.status !== 'created' || o.status !== 'paid') return conflict(res, 'only created or paid orders can be cancelled');  _(survived in 7/31 mutation run(s))_
- L151-4 [STMT-DEL] if (o.status !== 'created' && o.status !== 'paid') return conflict(res, 'only created or paid orders can be cancelled');   =>   /* removed */  _(survived in 7/31 mutation run(s))_
- L45-1 [ROR] if (typeof b.price !== 'number' || b.price < minPrice || b.price > 100000) return 'price must be a number in 0.01..100000';   =>   if (typeof b.price !== 'number' || b.price <= minPrice || b.price > 100000) return 'price must be a number in 0.01..100000';  _(survived in 7/31 mutation run(s))_
- L46-3 [CONST+] if (!Number.isInteger(b.stock) || b.stock < 0) return 'stock must be an integer >= 0';   =>   if (!Number.isInteger(b.stock) || b.stock < 1) return 'stock must be an integer >= 0';  _(survived in 7/31 mutation run(s))_
- L101-4 [CONST-] if (!Number.isInteger(b.productId) || b.productId < 1) return bad(res, 'productId must be an integer >= 1');   =>   if (!Number.isInteger(b.productId) || b.productId < 0) return bad(res, 'productId must be an integer >= 1');  _(survived in 7/31 mutation run(s))_
- L61-5 [CONST-] if (typeof author !== 'string' || author.length < 1) return 'author is required';   =>   if (typeof author !== 'string' || author.length < 0) return 'author is required';  _(survived in 6/31 mutation run(s))_

## Excluded: mock-provider runs (plumbing tests only)

- 2026-11-19T16-12-02-509Z_mock-hybrid
- 2026-11-19T16-18-44-593Z_ui-mock
