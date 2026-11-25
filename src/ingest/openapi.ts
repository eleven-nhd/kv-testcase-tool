import SwaggerParser from '@apidevtools/swagger-parser';

export type Schema = Record<string, any>;

export interface ParamModel {
  name: string;
  in: 'path' | 'query' | 'header';
  required: boolean;
  schema: Schema;
}

export interface OperationModel {
  operationId: string;
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  path: string; // e.g. /books/{id}
  summary?: string;
  description?: string;
  pathParams: ParamModel[];
  queryParams: ParamModel[];
  requestSchema?: Schema;
  /** true when the operation REQUIRES authentication (security present and no anonymous alternative) */
  secured?: boolean;
  /** status code -> response body schema (if any) */
  responses: Record<string, { description?: string; schema?: Schema }>;
}

export interface ApiModel {
  title: string;
  operations: OperationModel[];
  /** path prefix of the API on its server (from servers[0].url), e.g. "/api"; "" when served at the root */
  basePath: string;
  /** true when tests need the pre-configured request fixture (base path and/or authentication) */
  needsHarness: boolean;
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

/** Merge `allOf` into a single object schema so downstream code sees flat properties. */
export function flatten(schema: Schema | undefined): Schema | undefined {
  if (!schema || typeof schema !== 'object') return schema;
  let out: Schema = { ...schema };
  if (Array.isArray(out.allOf)) {
    const parts = out.allOf.map((s: Schema) => flatten(s) ?? {});
    delete out.allOf;
    for (const p of parts) {
      out = {
        ...out,
        ...p,
        properties: { ...(out.properties ?? {}), ...(p.properties ?? {}) },
        required: [...new Set([...(out.required ?? []), ...(p.required ?? [])])],
      };
    }
    if (!Object.keys(out.properties).length) delete out.properties;
    if (!out.required.length) delete out.required;
  }
  if (out.properties) {
    out.properties = Object.fromEntries(
      Object.entries(out.properties).map(([k, v]) => [k, flatten(v as Schema)]),
    );
  }
  if (out.items) out.items = flatten(out.items);
  return out;
}

/** "https://api.example.com/api/" -> "/api"; "http://localhost:3100" -> "". */
function serverBasePath(url?: string): string {
  if (!url) return '';
  try {
    return new URL(url).pathname.replace(/\/+$/, '');
  } catch {
    return url.startsWith('/') ? url.replace(/\/+$/, '') : '';
  }
}

/** Authentication is required when every security alternative names at least one scheme (an empty {} means anonymous access works). */
function isSecured(sec: any): boolean {
  return Array.isArray(sec) && sec.length > 0 && sec.every((alt: any) => alt && Object.keys(alt).length > 0);
}

export async function loadOpenApi(file: string): Promise<ApiModel> {
  const api: any = await SwaggerParser.dereference(file);
  const operations: OperationModel[] = [];

  for (const [path, item] of Object.entries<any>(api.paths ?? {})) {
    for (const method of METHODS) {
      const op = item[method];
      if (!op) continue;
      const params: ParamModel[] = [...(item.parameters ?? []), ...(op.parameters ?? [])].map((p: any) => ({
        name: p.name,
        in: p.in,
        required: !!p.required || p.in === 'path',
        schema: flatten(p.schema) ?? {},
      }));
      const json = op.requestBody?.content?.['application/json']?.schema;
      const responses: OperationModel['responses'] = {};
      for (const [code, r] of Object.entries<any>(op.responses ?? {})) {
        responses[code] = { description: r.description, schema: flatten(r.content?.['application/json']?.schema) };
      }
      operations.push({
        operationId: op.operationId ?? `${method}_${path.replace(/\W+/g, '_')}`,
        method,
        path,
        summary: op.summary,
        description: op.description,
        pathParams: params.filter((p) => p.in === 'path'),
        queryParams: params.filter((p) => p.in === 'query'),
        requestSchema: flatten(json),
        ...(isSecured(op.security ?? api.security) ? { secured: true } : {}),
        responses,
      });
    }
  }
  const basePath = serverBasePath(api.servers?.[0]?.url);
  return { title: api.info?.title ?? 'api', operations, basePath, needsHarness: basePath !== '' || operations.some((o) => o.secured) };
}
