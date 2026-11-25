import { test as baseTest, expect } from '@playwright/test';
import AjvModule from 'ajv';
import addFormatsModule from 'ajv-formats';

// ajv / ajv-formats are CJS; unwrap the default export under NodeNext.
const Ajv: any = (AjvModule as any).default ?? AjvModule;
const addFormats: any = (addFormatsModule as any).default ?? addFormatsModule;

const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);

/** Assert that a JSON value conforms to a (dereferenced) OpenAPI schema. */
export function expectSchema(body: unknown, schema: object): void {
  const validate = ajv.compile(schema);
  const ok = validate(body);
  expect(ok, `response does not match schema: ${JSON.stringify(validate.errors)}`).toBe(true);
}

export { expect };

/**
 * `test` with a pre-configured `request` fixture, used when the API needs a base path and/or authentication.
 * Env (set by the harness for the test process): APP_BASE (e.g. "/api"), APP_AUTH (JSON of the profile's auth block).
 * - paths starting with "/" get APP_BASE prepended, so tests are written against the paths in the spec;
 * - a fresh user is registered per test and its token is attached to every request (tests stay independent).
 * Without APP_BASE / APP_AUTH it is plain Playwright.
 */
export const test = baseTest.extend({
  request: async ({ request }, use) => {
    const base = process.env.APP_BASE ?? '';
    const auth = process.env.APP_AUTH ? JSON.parse(process.env.APP_AUTH) : null;
    if (!base && !auth) return use(request);

    let headers: Record<string, string> = {};
    if (auth) {
      const uniq = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const body = JSON.parse(JSON.stringify(auth.register.body).replace(/harness_user/g, `u${uniq}`));
      const res = await request.fetch(base + auth.register.path, { method: auth.register.method, data: body });
      expect(res.ok(), 'harness user registration').toBe(true);
      let token: any = await res.json();
      for (const k of String(auth.tokenPath).split('.')) token = token?.[k];
      headers = { [auth.header]: `${auth.prefix}${token}` };
    }
    const methods = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'fetch']);
    const wrapped = new Proxy(request, {
      get(target, prop, receiver) {
        if (typeof prop === 'string' && methods.has(prop)) {
          return (url: string, options: any = {}) =>
            (target as any)[prop](url.startsWith('/') ? base + url : url, { ...options, headers: { ...headers, ...(options.headers ?? {}) } });
        }
        return Reflect.get(target, prop, receiver);
      },
    });
    await use(wrapped);
  },
});
