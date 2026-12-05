# Experiment plan (Phase 5)

Fixed in advance so that results are not tuned after the fact. Update the *Status* column, not the hypotheses.

## Research questions and hypotheses

| # | Question | Hypothesis |
|---|---|---|
| RQ1 | Does LLM generation add defect-finding power over a schema-driven deterministic generator? | Hybrid > deterministic on bugs that need business rules or multi-step setup (Shop S1-S6, S8, S9). Little or no gain on schema/status bugs. |
| RQ2 | Is the LLM alone enough? | No: LLM-only has lower mutation score and misses boundary bugs the deterministic layer finds (seen on Bookshelf: B3 missed in 3/3 samples). |
| RQ3 | How much does the self-repair loop matter for "executable rate"? | Large for UI tests, small for API tests. |
| RQ4 | Does grounding UI generation on accessibility snapshots help? | Yes: higher executable/pass rate without a repair loop; smaller gap after repair. |
| RQ5 | Does prompt engineering matter? | Naive prompt (same information) < structured prompt on mutation score. |

## Metrics (see src/eval/evaluate.ts)

- compile rate, executable rate (pass or assertion failure on the clean app), pass rate, stable pass rate (2 clean runs), flaky count.
- bugs found: seeded bugs (`benchmarks/<app>/bugs.json`) caught by a test that **passes on the clean app**.
- mutation score: killed / valid automatic mutants (sample size and seed recorded; lower bound, survivors may be equivalent).
- cost: LLM tokens in/out, calls.
- Repair history per run (first -> last pass rate) in the generation manifest.

A failing test on the clean app is counted against the test, never as a found bug. Runs whose generation stopped early (`incomplete` in the manifest) are excluded from tables.

## Configuration matrix

Samples differ by `--salt` (sample 1 = no salt); n = 3 per LLM configuration; temperature 0.2; model recorded in every manifest (currently `gemini-3.6-flash`).

| Config | Bookshelf API | Shop API | Bookshelf UI | Status |
|---|---|---|---|---|
| det (no LLM) | done (n=1, deterministic) | done (n=1): 1/11 bugs, mutation 77.5% | - | done |
| llm-only + repair 2 | done n=3 | todo | - | Bookshelf done |
| hybrid + repair 2 | done n=3 | n=1 done: **6/11 bugs, mutation 91.3%** (det 1/11, 77.5%; Schemathesis 1/11, 76.3%) | - | Bookshelf done; Shop n=1 of 3 (misses S1 total, S2 stock, S9, S10, S11: no test was written for them, repair did not remove any test) |
| hybrid, repair 0 (RQ3) | regenerated from cache; only `hybrid-s2` differs from repaired suite (5/6 suites byte-identical) | todo | - | Bookshelf done on s2 (92.7% pass vs 100% after repair; same bugs and mutation score) |
| naive prompt, repair 0 (RQ5) | todo (`--prompt naive --repair 0`) | todo | - | not started (needs new Gemini calls) |
| Schemathesis 4.33.4, default checks (external baseline) | done n=1: 3/5 bugs, mutation 79.1% | done n=1: 2/11, 63.7% | - | done (`eval-external`, seed 1, 100 examples) |
| Schemathesis 4.33.4, `--checks all` (its strongest setting) | done n=1: 3/5 bugs, **mutation 94.0%** | done n=1: 1/11, 76.3% | - | done |
| RealWorld (third-party), Schemathesis `--checks all`, 50 examples | - | - | - | done n=1: mutation 25.0% (19/76); LLM configs on RealWorld not run yet |
| UI + snapshot + repair 2 (RQ4) | - | - | scheduled daily batch | in progress (quota) |
| UI no snapshot + repair 2 (RQ4) | - | - | scheduled daily batch | in progress (quota) |
| UI repair 0 | - | - | from cache once the above generate | todo |

Gemini quota (free tier): 20 requests/day for `gemini-3.6-flash` (quota id `GenerateRequestsPerDayPerProjectPerModel-FreeTier`). The daily window appears to reset around local midnight (UTC+7), inferred from when runs started failing and succeeding again; not documented. The client now reads the structured 429 body: per-day/zero quota stops the batch, per-minute limits wait for the server's retry delay. Successful calls are cached, so a re-run only pays for missing calls. Running order: finish UI samples first (scheduled task), then Shop LLM configurations.

## Commands

```
bash scripts/exp.sh daily                    # UI samples, resumable
npx tsx src/cli.ts gen-api --app shop --spec benchmarks/shop/openapi.yaml --out generated/shop-hybrid --mode hybrid --repair 2 [--salt s2]
npx tsx src/cli.ts eval --app shop --tests generated/shop-hybrid --label hybrid-repair2 --mutants 80 --seed 1
npm run report                                # reports/comparison.md
```

## Third-party app: RealWorld (Nitro + Prisma + Zod backend)

Cloned (shallow, git hooks off) to `external/realworld-nitro`, dependencies installed with `npm --ignore-scripts`, Prisma client generated explicitly, run on Node (the repo's own scripts expect Bun; server code has no Bun-only APIs). Spec: `benchmarks/realworld/openapi.yaml` (official OpenAPI 3.1, 19 operations, 12 need the `Token` auth header, served under `/api`). Profile: `benchmarks/realworld/app.json`.

- **Ground truth:** no seeded bugs (`bugs.json` is empty); the clean app is correct by definition. Defects = automatic mutants of `server/routes/api/**` only (76 mutants, seed 1; operators EQ, LOGIC, NEG, CONST±, `new HttpException(status)` swap, `throw` deletion). Mutants are applied in place and the clone is restored from git before and after, so an interrupted run cannot leave a mutated source behind (checked: pristine after the run).
- **State:** every server start copies a template SQLite DB, so each run begins from the same data. Authenticated tests register their own user (`test` fixture in `src/run/helpers.ts`).
- **Deterministic baseline: not applicable** (needs JSON envelope handling like `{article: {...}}` and uniqueness handling for emails/usernames/titles). LLM generation for RealWorld is wired up (`--mode llm`, harness-aware prompt) but **not run yet** (Gemini quota).
- **Result so far:** Schemathesis 4.33.4, `--checks all`, 50 examples, auth attached: noise floor 32 failure signatures on the clean app; **mutation 25.0% (19/76)**. The noise floor hides many differences (any check already failing on the clean app cannot signal a change), so this number is a pessimistic reading of the tool on this app.

## External tool protocol (Schemathesis)

Same ground truth, different detection rule: a variant (seeded bug or mutant) counts as detected when the tool reports a failure signature (`operation | check code`) that did not appear in any of 2 clean runs (seeds 1, 2). Reliability probe (`probe-external`): 4 extra clean seeds produced 0 new signatures on both apps, so the rule did not create false kills in those 8 runs. Blind spot: a bug that only changes a check already failing on the clean app is invisible. Default checks understate the tool (79.1% vs 94.0% mutation on Bookshelf), so report `--checks all`. n = 1 per cell (fixed seed): no variance estimate yet.

## Known limitations of the baselines (state them in any write-up)

- The deterministic generator has no support for action sub-resources (`POST /orders/{id}/pay`) or for chains that need data from another resource (an order needs an existing product). It does not reflect what a mature tool such as RESTler would cover.
- Both benchmark apps were written by the tool's author; bug types may favour what the tool targets. RealWorld (third-party) and Schemathesis are now included; Juice Shop and EvoMaster are not.
- The repair loop treats the clean app as correct, so on a system with real bugs it may "repair away" a true finding.
- Mutants are generated for the server code only, and mutants on lines carrying a seeded-bug hook are skipped.
- n = 3 per configuration gives only a rough spread; report mean ± sd and per-sample values, avoid significance claims.

## Incidents that invalidated or changed results (keep for the write-up)

- 2026-11-25: the code guard rejected a whole generated file (`/user` operations of RealWorld) because it contained `https://example.com/avatar_*.png` as *data* in a JSON body. The guard now forbids absolute URLs as request targets and any non-reserved host, but allows RFC 2606 example domains as plain data. The first RealWorld LLM-only result (46.1% mutation, built without the `/user` group) was discarded and is being redone from the LLM cache. No other suite had a rejected file.
- 2026-11-20: a UI generation that stopped at the quota limit left an unrepaired suite that was evaluated and labelled `repair2`; discarded, and incomplete generations are now marked and excluded from reports.
