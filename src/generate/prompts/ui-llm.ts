import type { Scenario } from '../../ingest/scenario.js';
import type { Snapshot } from '../../ingest/ui-snapshot.js';

export const UI_SYSTEM = `You are a senior QA engineer writing end-to-end UI tests with Playwright Test (TypeScript, @playwright/test).
Tests must follow the scenario exactly and be strong enough to fail when the application misbehaves.
Output only code in fenced blocks, no commentary.`;

const steps = (s: Scenario) => s.steps.map((x) => `${x.keyword} ${x.text}`).join('\n');

function snapshotSection(snaps: Snapshot[]): string {
  if (!snaps.length) return '(No snapshots available: write robust role/label/text locators from the scenario wording.)';
  return snaps.map((s) => `### State: ${s.label}\n\`\`\`yaml\n${s.yaml}\n\`\`\``).join('\n\n');
}

export function uiGenerationPrompt(o: { scenario: Scenario; startUrl: string; snapshots: Snapshot[] }): string {
  return `### UI_GENERATE
Write ONE Playwright test for this scenario of a web application.

## Application
Start page: ${o.startUrl} (the base URL is configured: use \`await page.goto('${o.startUrl}')\`).
Before every test the application data is reset to empty by the harness. Do not write imports or beforeEach.
Accessibility snapshots of the real application (role "accessible name" [state]) - use them to choose locators:
${snapshotSection(o.snapshots)}

## Scenario: ${o.scenario.title}
${steps(o.scenario)}

## Rules
1. Output ONE \`\`\`ts block containing only: test(${JSON.stringify(o.scenario.title)}, async ({ page }) => { ... });  No imports, no beforeEach.
2. Locators: getByRole (with name), getByLabel, getByText, getByPlaceholder. Do not guess test ids or CSS classes.
3. Locators must be unambiguous (Playwright strict mode). When several elements can match, narrow them, e.g. \`page.getByRole('listitem').filter({ hasText: 'Dune' })\`, or use the accessible name exactly.
4. Given -> set up through the UI, When -> actions, Then -> web-first assertions (\`await expect(locator)...\`, which retry automatically). No waitForTimeout, no sleeps, no page.evaluate that changes state, no network mocking.
5. Assert exactly what the Then steps say, using the concrete values from the steps. Also assert what must NOT be there when a step implies it (e.g. an item that was removed). Do not add expectations the scenario does not imply.
6. Put a comment for each step (// Given ..., // When ..., // Then ...).
7. The code must compile under strict TypeScript.

Return the code now.`;
}

export function uiRepairPrompt(o: { scenario: Scenario; fileName: string; code: string; problems: string }): string {
  return `### REPAIR_UI
The Playwright test below was generated for a scenario but fails or does not compile when run against the application.

## Scenario: ${o.scenario.title}
${steps(o.scenario)}

## Current file: ${o.fileName}
\`\`\`ts
${o.code}
\`\`\`

## Problems found (the page snapshot is the real page at the moment of failure)
${o.problems}

## Instructions
- Fix compile errors, wrong or ambiguous locators, and timing problems, using the page snapshot to see the real accessible names and structure.
- Do NOT weaken or delete a "Then" assertion to make the test pass. If a Then assertion matches the scenario and the page shows different behaviour, keep the assertion.
- Keep the harness lines (imports and the reset in test.beforeEach) unchanged. Only import from '@playwright/test'. No absolute URLs.
Return the complete corrected file as one \`\`\`ts block whose first line is \`// FILE: ${o.fileName}\`.`;
}
