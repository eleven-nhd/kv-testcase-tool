import express, { type Request, type Response } from 'express';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

/**
 * "Bookshelf" – a tiny REST + UI app used as the benchmark target.
 * The correct behaviour is the default. Seeded bugs are enabled through the
 * BUGS env var (e.g. BUGS=B1,B3); see ../bugs.json for the manifest.
 * The same bug ids are the ground truth for the "bugs detected" metric.
 */

export interface Book {
  id: number;
  title: string;
  author: string;
  year?: number;
  createdAt: string;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(here, '..', 'public');

export function createApp(bugs: Set<string>) {
  const app = express();
  app.use(express.json());

  let books: Book[] = [];
  let nextId = 1;
  const has = (id: string) => bugs.has(id);
  const bad = (res: Response, msg: string) => res.status(400).json({ error: msg });

  // ---- UI ----
  app.get('/', (_req, res) => {
    const html = readFileSync(path.join(publicDir, 'index.html'), 'utf8').replace(
      '/*__BUGS__*/',
      `window.__BUGS__ = ${JSON.stringify([...bugs])};`,
    );
    res.type('html').send(html);
  });
  app.get('/openapi.yaml', (_req, res) => {
    res.type('text/yaml').send(readFileSync(path.join(here, '..', 'openapi.yaml'), 'utf8'));
  });

  // ---- ops ----
  app.get('/healthz', (_req, res) => res.json({ ok: true, bugs: [...bugs] }));
  app.post('/__reset', (_req, res) => {
    books = [];
    nextId = 1;
    res.status(204).end();
  });

  // ---- API ----
  function validate(body: any, partial = false): string | null {
    if (typeof body !== 'object' || body === null) return 'body must be an object';
    const { title, author, year } = body;
    if (!(has('B1') && !partial)) {
      if (typeof title !== 'string' || title.length < 1 || title.length > 100)
        return 'title must be a string of 1..100 chars';
    }
    if (typeof author !== 'string' || author.length < 1) return 'author is required';
    if (year !== undefined) {
      const max = has('B3') ? 2099 : 2100; // B3: off-by-one on upper bound
      if (!Number.isInteger(year) || year < 1000 || year > max) return 'year must be an integer in 1000..2100';
    }
    return null;
  }

  app.post('/books', (req: Request, res: Response) => {
    const err = validate(req.body);
    if (err) return bad(res, err);
    const { title, author, year } = req.body;
    const book: Book = { id: nextId++, title, author, year, createdAt: new Date().toISOString() };
    books.push(book);
    res.status(201).json(book);
  });

  app.get('/books', (req: Request, res: Response) => {
    const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
    const offset = req.query.offset === undefined ? 0 : Number(req.query.offset);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) return bad(res, 'limit must be 1..100');
    if (!Number.isInteger(offset) || offset < 0) return bad(res, 'offset must be >= 0');
    const items = has('B4') ? books.slice(offset) : books.slice(offset, offset + limit); // B4: limit ignored
    res.json({ items, total: books.length });
  });

  app.get('/books/:id', (req: Request, res: Response) => {
    const book = books.find((b) => b.id === Number(req.params.id));
    if (!book) return res.status(404).json({ error: 'not found' });
    res.json(book);
  });

  app.put('/books/:id', (req: Request, res: Response) => {
    const book = books.find((b) => b.id === Number(req.params.id));
    if (!book) {
      if (has('B5')) return res.status(500).json({ error: 'unexpected' }); // B5: 500 instead of 404
      return res.status(404).json({ error: 'not found' });
    }
    const err = validate(req.body);
    if (err) return bad(res, err);
    Object.assign(book, { title: req.body.title, author: req.body.author, year: req.body.year });
    res.json(book);
  });

  app.delete('/books/:id', (req: Request, res: Response) => {
    const idx = books.findIndex((b) => b.id === Number(req.params.id));
    if (idx === -1) return res.status(404).json({ error: 'not found' });
    if (!has('B2')) books.splice(idx, 1); // B2: delete reports success but keeps the book
    res.status(204).end();
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT ?? 3100);
  const bugs = new Set((process.env.BUGS ?? '').split(',').map((s) => s.trim()).filter(Boolean));
  createApp(bugs).listen(port, () => console.log(`bookshelf on :${port} bugs=[${[...bugs]}]`));
}
