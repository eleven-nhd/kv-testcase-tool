import { readFileSync } from 'node:fs';
import path from 'node:path';
import { AstBuilder, GherkinClassicTokenMatcher, Parser } from '@cucumber/gherkin';
import { IdGenerator } from '@cucumber/messages';
import type { LlmProvider } from '../llm/index.js';

/** Common intermediate form: both Gherkin and free-text scenarios end up here. */
export interface Scenario {
  id: string; // stable slug, used for file and test names
  title: string;
  steps: { keyword: string; text: string }[];
  source: 'gherkin' | 'nl';
  sourceFile: string;
  tags: string[];
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'scenario';

function uniqueIds(list: Scenario[]): Scenario[] {
  const seen = new Map<string, number>();
  return list.map((s) => {
    const n = (seen.get(s.id) ?? 0) + 1;
    seen.set(s.id, n);
    return n === 1 ? s : { ...s, id: `${s.id}-${n}` };
  });
}

/** Gherkin -> Scenarios. Backgrounds are prepended, Scenario Outlines are expanded per Examples row. */
export function parseGherkin(text: string, sourceFile: string): Scenario[] {
  const doc = new Parser(new AstBuilder(IdGenerator.uuid()), new GherkinClassicTokenMatcher()).parse(text);
  const out: Scenario[] = [];
  const feature = doc.feature;
  if (!feature) return out;

  const bgSteps = feature.children
    .flatMap((c) => (c.background ? c.background.steps : []))
    .map((s) => ({ keyword: s.keyword.trim(), text: s.text }));

  for (const child of feature.children) {
    const sc = child.scenario;
    if (!sc) continue;
    const base = sc.steps.map((s) => ({ keyword: s.keyword.trim(), text: s.text }));
    const tags = sc.tags.map((t) => t.name);

    if (sc.examples.length && base.some((s) => /<[^>]+>/.test(s.text))) {
      for (const ex of sc.examples) {
        const header = ex.tableHeader?.cells.map((c) => c.value) ?? [];
        for (const row of ex.tableBody) {
          const vals: Record<string, string> = {};
          row.cells.forEach((c, i) => (vals[header[i]] = c.value));
          const fill = (t: string) => t.replace(/<([^>]+)>/g, (_, k) => vals[k] ?? `<${k}>`);
          const title = `${fill(sc.name)} [${Object.values(vals).join(', ')}]`;
          out.push({
            id: slug(title),
            title,
            steps: [...bgSteps, ...base.map((s) => ({ ...s, text: fill(s.text) }))],
            source: 'gherkin',
            sourceFile,
            tags,
          });
        }
      }
    } else {
      out.push({ id: slug(sc.name), title: sc.name, steps: [...bgSteps, ...base], source: 'gherkin', sourceFile, tags });
    }
  }
  return uniqueIds(out);
}

/** Pull the first JSON object/array out of an LLM answer (it may be wrapped in a code fence). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*\n([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : text).trim();
  const start = body.search(/[[{]/);
  if (start < 0) throw new Error('no JSON in response');
  return JSON.parse(body.slice(start));
}

const NORMALIZE_SYSTEM =
  'You convert informal user-journey descriptions into structured test scenarios. Output only JSON.';

/** Free-text -> Scenarios via the LLM. Steps keep the user's own wording; nothing is invented. */
export async function parseNaturalLanguage(text: string, sourceFile: string, provider: LlmProvider): Promise<Scenario[]> {
  const res = await provider.generate({
    system: NORMALIZE_SYSTEM,
    prompt: `### NORMALIZE
Split the text below into separate user scenarios and rewrite each as ordered steps.
Rules: keep the author's wording and all concrete values (names, numbers, messages); do not add steps, data or expectations that are not in the text; every expected outcome stays an explicit "Then" step; use keywords Given, When, Then, And.
Return JSON exactly like: {"scenarios":[{"title":"...","steps":[{"keyword":"Given","text":"..."}]}]}

TEXT:
"""
${text}
"""`,
    temperature: 0,
    tag: `normalize:${path.basename(sourceFile)}`,
  });
  const data = extractJson(res.text) as { scenarios?: { title: string; steps: { keyword: string; text: string }[] }[] };
  if (!Array.isArray(data.scenarios) || !data.scenarios.length) throw new Error('normalizer returned no scenarios');
  return uniqueIds(
    data.scenarios.map((s) => ({
      id: slug(s.title),
      title: s.title,
      steps: s.steps.map((x) => ({ keyword: x.keyword, text: x.text })),
      source: 'nl' as const,
      sourceFile,
      tags: [],
    })),
  );
}

/** *.feature (or text starting with Feature:) is Gherkin; anything else is free text. */
export async function loadScenarios(file: string, provider?: LlmProvider): Promise<Scenario[]> {
  const text = readFileSync(file, 'utf8');
  const isGherkin = file.endsWith('.feature') || /^\s*(#.*\n|@.*\n|\s*)*Feature:/.test(text);
  if (isGherkin) return parseGherkin(text, file);
  if (!provider) throw new Error(`${file} is free text: an LLM provider is needed to normalize it`);
  return parseNaturalLanguage(text, file, provider);
}
