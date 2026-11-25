import type { Scenario } from '../ingest/scenario.js';
import type { AppProfile, Snapshot } from '../ingest/ui-snapshot.js';
import type { LlmProvider } from '../llm/index.js';
import { guard, parseFiles, type Rejected } from './api-llm.js';
import { UI_SYSTEM, uiGenerationPrompt } from './prompts/ui-llm.js';

export interface UiFile {
  name: string;
  content: string;
  scenario: Scenario;
}

const resetLines = (p: AppProfile) =>
  p.reset
    ? `test.beforeEach(async ({ request }) => {\n  await request.fetch(${JSON.stringify(p.reset.path)}, { method: ${JSON.stringify(p.reset.method)} });\n});\n\n`
    : '';

/** The tool - not the model - owns imports and state reset, so every test starts from the same state. */
export function harness(p: AppProfile, s: Scenario, body: string): string {
  const cleaned = body.replace(/^\s*import\s[^;]*from\s+['"]@playwright\/test['"];?\s*$/gm, '').trim();
  return (
    `// GENERATED UI test for scenario "${s.title.replace(/\s+/g, ' ')}" (${s.source}: ${s.sourceFile.replace(/\\/g, '/')})\n` +
    `import { test, expect } from '@playwright/test';\n\n` +
    resetLines(p) +
    cleaned +
    '\n'
  );
}

/** After a repair the model returns a whole file; make sure the reset hook was not dropped. */
export function ensureHarness(p: AppProfile, content: string): string {
  if (!p.reset || content.includes(p.reset.path)) return content;
  const lines = content.split('\n');
  let at = 0;
  lines.forEach((l, i) => { if (/^\s*import\s/.test(l)) at = i + 1; });
  lines.splice(at, 0, '', resetLines(p).trimEnd());
  return lines.join('\n');
}

export const uiFileName = (s: Scenario) => `ui_${s.id}.spec.ts`;

export async function generateUiTests(
  scenarios: Scenario[],
  o: {
    provider: LlmProvider;
    profile: AppProfile;
    snapshots: Snapshot[];
    temperature?: number;
    salt?: string;
  },
): Promise<{ files: UiFile[]; rejected: Rejected[] }> {
  const files: UiFile[] = [];
  const rejected: Rejected[] = [];

  for (const scenario of scenarios) {
    const res = await o.provider.generate({
      system: UI_SYSTEM,
      prompt: uiGenerationPrompt({ scenario, startUrl: o.profile.startUrl, snapshots: o.snapshots }),
      temperature: o.temperature ?? 0.2,
      salt: o.salt,
      tag: `ui:${scenario.id}`,
    });
    const parsed = parseFiles(res.text, 'ui');
    const name = uiFileName(scenario);
    if (parsed.truncated || res.finishReason === 'MAX_TOKENS') {
      rejected.push({ name, reason: 'response truncated' });
      continue;
    }
    const block = parsed.files[0];
    if (!block) {
      rejected.push({ name, reason: 'no code block in response' });
      continue;
    }
    const content = harness(o.profile, scenario, block.content);
    const why = guard(content, '');
    if (why) {
      rejected.push({ name, reason: why });
      continue;
    }
    files.push({ name, content, scenario });
  }
  return { files, rejected };
}
