import type { ApiModel, OperationModel } from '../ingest/openapi.js';
import type { LlmProvider } from '../llm/index.js';
import { generationPrompt, naiveGenerationPrompt, SYSTEM } from './prompts/api-llm.js';

export interface GeneratedFile {
  name: string;
  content: string;
}
export interface Rejected {
  name: string;
  reason: string;
}

/** Operations are sent to the model one resource group at a time (first path segment) to bound prompt size. */
export function groupOperations(model: ApiModel): Map<string, OperationModel[]> {
  const groups = new Map<string, OperationModel[]>();
  for (const op of model.operations) {
    const g = op.path.split('/').filter(Boolean)[0] ?? 'root';
    groups.set(g, [...(groups.get(g) ?? []), op]);
  }
  return groups;
}

/** Extract ```ts blocks; the file name comes from a leading `// FILE: x.spec.ts` comment. */
export function parseFiles(text: string, fallbackPrefix: string): { files: GeneratedFile[]; truncated: boolean } {
  const files: GeneratedFile[] = [];
  const re = /```(?:ts|typescript)?\s*\n([\s\S]*?)```/g;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    let code = m[1];
    const first = code.match(/^\s*\/\/\s*FILE:\s*(\S+)/);
    let name = first?.[1] ?? `${fallbackPrefix}_${i}.spec.ts`;
    name = name.replace(/[^\w.-]/g, '_');
    if (!name.endsWith('.spec.ts')) name = name.replace(/\.ts$/, '') + '.spec.ts';
    if (!name.startsWith('llm_')) name = 'llm_' + name;
    code = code.replace(/^\s*\/\/\s*FILE:.*\n/, '');
    files.push({ name, content: code.trimEnd() + '\n' });
    i++;
  }
  const fences = (text.match(/```/g) ?? []).length;
  return { files, truncated: fences % 2 === 1 };
}

const FORBIDDEN: Array<[RegExp, string]> = [
  [/child_process|node:fs|\bfrom\s+['"]fs['"]|\brequire\s*\(|\beval\s*\(|new\s+Function|\bprocess\./, 'uses Node APIs / dynamic code'],
  [/(?<![.\w])fetch\s*\(/, 'uses global fetch instead of the request fixture'],
];

// Absolute URLs: never as a request target, and only reserved example domains (RFC 2606) as plain data
// (e.g. an avatar/image URL in a JSON body). Anything else could make a test talk to a real host.
const URL_AS_TARGET = /\.(?:get|post|put|patch|delete|head|fetch|goto)\s*\(\s*[`'"]https?:\/\//;
const ANY_ABS_URL = /https?:\/\/[^\s'"`)\\]+/g;
const RESERVED_HOST = /^https?:\/\/(?:[\w-]+\.)*example\.(?:com|org|net)(?:[/:?#]|$)/i;

function absoluteUrlProblem(code: string): string | null {
  if (URL_AS_TARGET.test(code)) return 'absolute URL used as a request target (tests must only talk to the baseURL)';
  for (const m of code.matchAll(ANY_ABS_URL)) if (!RESERVED_HOST.test(m[0])) return `contains an absolute URL to a non-reserved host (${m[0].slice(0, 40)})`;
  return null;
}

/** Static guard: generated code is executed on this machine, so only allow what the prompt allows. */
export function guard(code: string, helperImport: string): string | null {
  const imports = [...code.matchAll(/^\s*import\s[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  for (const imp of imports) if (imp !== '@playwright/test' && imp !== helperImport) return `forbidden import "${imp}"`;
  if (/^\s*import\s+['"]/m.test(code)) return 'side-effect import';
  for (const [re, why] of FORBIDDEN) if (re.test(code)) return why;
  const urlProblem = absoluteUrlProblem(code);
  if (urlProblem) return urlProblem;
  if (!/\btest\s*\(/.test(code)) return 'contains no test()';
  return null;
}

export async function generateApiTestsLlm(
  model: ApiModel,
  opts: {
    provider: LlmProvider;
    helperImport: string;
    /** title list per group of what the deterministic generator already covers (hybrid mode) */
    baselineTitles?: (ops: OperationModel[]) => string[];
    temperature?: number;
    salt?: string;
    /** 'naive' = ablation baseline without prompt engineering (no system prompt, no rules) */
    promptStyle?: 'structured' | 'naive';
  },
): Promise<{ files: GeneratedFile[]; rejected: Rejected[]; groupOf: Record<string, string> }> {
  const files: GeneratedFile[] = [];
  const rejected: Rejected[] = [];
  const groupOf: Record<string, string> = {};

  for (const [group, ops] of groupOperations(model)) {
    const naive = opts.promptStyle === 'naive';
    const res = await opts.provider.generate({
      system: naive ? undefined : SYSTEM,
      prompt: naive
        ? naiveGenerationPrompt({ group, operations: ops })
        : generationPrompt({
            group,
            operations: ops,
            helperImport: opts.helperImport,
            baselineTitles: opts.baselineTitles?.(ops) ?? [],
            harness: model.needsHarness ? { basePath: model.basePath, auth: model.operations.some((x) => x.secured) } : undefined,
          }),
      temperature: opts.temperature ?? 0.2,
      salt: opts.salt,
      tag: `gen:${group}`,
    });
    const parsed = parseFiles(res.text, `${group}`);
    if (parsed.truncated || res.finishReason === 'MAX_TOKENS')
      rejected.push({ name: `${group} (response)`, reason: 'response truncated' });
    for (const f of parsed.files) {
      const why = guard(f.content, opts.helperImport);
      if (why) {
        rejected.push({ name: f.name, reason: why });
        continue;
      }
      // Two groups producing the same name must not overwrite each other.
      let name = f.name;
      while (files.some((x) => x.name === name)) name = name.replace(/\.spec\.ts$/, `_${group}.spec.ts`);
      files.push({ name, content: f.content });
      groupOf[name] = group;
    }
  }
  return { files, rejected, groupOf };
}
