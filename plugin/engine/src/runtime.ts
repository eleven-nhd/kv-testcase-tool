// Logic seed và đăng nhập dùng chung cho engine và helper trong tests/_qc.
// Viết thành một chuỗi JavaScript để file helper sinh ra chạy đúng cùng đoạn mã engine đã chạy.

export const RUNTIME = String.raw`
const WHOLE = /^\{\{\s*([\w-]+)\s*\}\}$/;
const PART = /\{\{\s*([\w-]+)\s*\}\}/g;

function valueOf(vars, name) {
  if (!Object.prototype.hasOwnProperty.call(vars, name)) throw new Error('không có giá trị "' + name + '"');
  return vars[name];
}

// Chuỗi chỉ gồm một chỗ thế thì giữ nguyên kiểu (số vẫn là số).
function fill(value, vars) {
  if (typeof value === 'string') {
    const whole = WHOLE.exec(value);
    return whole ? valueOf(vars, whole[1]) : value.replace(PART, (_, name) => String(valueOf(vars, name)));
  }
  if (Array.isArray(value)) return value.map((v) => fill(v, vars));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, vars)]));
  }
  return value;
}

// "token", "views[view_kind=list].id", "items[0].id", "[0].id"
function select(data, selector) {
  let current = data;
  for (const part of selector.match(/\[[^\]]*\]|[^.\[\]]+/g) || []) {
    if (current === null || typeof current !== 'object') return undefined;
    if (part[0] !== '[') current = current[part];
    else {
      const inner = part.slice(1, -1);
      const at = inner.indexOf('=');
      if (at < 0) current = current[inner];
      else if (!Array.isArray(current)) return undefined;
      else current = current.find((item) => item && String(item[inner.slice(0, at)]) === inner.slice(at + 1));
    }
  }
  return current;
}

async function call(send, step, vars, label) {
  const res = await send(
    step.method, fill(step.path, vars), fill(step.headers || {}, vars),
    step.body === undefined ? undefined : fill(step.body, vars));
  if (!res.ok) throw new Error(label + ' trả mã ' + res.status + ': ' + res.text.slice(0, 300));
  return res;
}

function pick(res, selector, label) {
  let data;
  try {
    data = JSON.parse(res.text);
  } catch {
    throw new Error(label + ': phản hồi không phải JSON');
  }
  const found = select(data, selector);
  if (found === undefined || found === null) throw new Error(label + ': phản hồi không có "' + selector + '"');
  return found;
}

async function runSeed(send, steps) {
  const vars = {};
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const label = 'bước ' + (i + 1) + ' (' + step.method + ' ' + step.path + ')';
    const res = await call(send, step, vars, label);
    for (const [name, selector] of Object.entries(step.save || {})) vars[name] = pick(res, selector, label);
  }
  return vars;
}

async function runLogin(send, login, user) {
  const label = 'đăng nhập ' + login.method + ' ' + login.path;
  const res = await call(send, { method: login.method, path: login.path, body: login.body }, user, label);
  const token = String(pick(res, login.token, label));
  return { token, headers: fill(login.headers || { Authorization: 'Bearer {{token}}' }, { ...user, token }) };
}

function locate(page, spec) {
  const options = spec.exact === undefined ? {} : { exact: spec.exact };
  if (spec.by === 'role') return page.getByRole(spec.role, spec.name === undefined ? options : { ...options, name: spec.name });
  if (spec.by === 'label') return page.getByLabel(spec.name, options);
  if (spec.by === 'placeholder') return page.getByPlaceholder(spec.name, options);
  if (spec.by === 'text') return page.getByText(spec.name, options);
  return page.getByTestId(spec.name);
}

async function uiLogin(page, ui, user) {
  await page.goto(ui.path);
  for (const step of ui.steps) {
    const target = locate(page, step);
    if (step.action === 'fill') await target.fill(String(fill(step.value, user)));
    else if (step.action === 'check') await target.check();
    else await target.click();
  }
  if (ui.done.url !== undefined) await page.waitForURL((u) => u.pathname === ui.done.url, { timeout: 15000 });
  if (ui.done.by !== undefined) await locate(page, ui.done).waitFor({ timeout: 15000 });
}
`;

export type Send = (method: string, path: string, headers: Record<string, string>, body: unknown)
  => Promise<{ ok: boolean; status: number; text: string }>;

export interface SeedStep {
  method: string;
  path: string;
  headers?: Record<string, string>;
  body?: unknown;
  save?: Record<string, string>;
}

export interface LoginApi {
  method: string;
  path: string;
  body?: unknown;
  token: string;
  headers?: Record<string, string>;
}

export interface Locate {
  by: 'role' | 'label' | 'placeholder' | 'text' | 'testid';
  role?: string;
  name?: string;
  exact?: boolean;
}

export interface LoginUi {
  path: string;
  steps: (Locate & { action: 'fill' | 'click' | 'check'; value?: string })[];
  done: { url?: string } & Partial<Locate>;
}

export interface Auth {
  users: Record<string, Record<string, string>>;
  login?: LoginApi;
  ui?: LoginUi;
}

interface Runtime {
  fill<T>(value: T, vars: Record<string, unknown>): T;
  select(data: unknown, selector: string): unknown;
  runSeed(send: Send, steps: SeedStep[]): Promise<Record<string, unknown>>;
  runLogin(send: Send, login: LoginApi, user: Record<string, string>): Promise<{ token: string; headers: Record<string, string> }>;
  uiLogin(page: unknown, ui: LoginUi, user: Record<string, string>): Promise<void>;
}

export const runtime = new Function(`${RUNTIME}\nreturn { fill, select, runSeed, runLogin, uiLogin };`)() as Runtime;
