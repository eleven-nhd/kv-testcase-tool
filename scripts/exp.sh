#!/usr/bin/env bash
# Reproducible experiment batches. Samples differ by --salt (sample 1 = no salt, matching earlier runs).
# usage: bash scripts/exp.sh <gen-api | eval-api <dir>:<label>... | ui | ui-nosnap | daily | status>
#
# `daily` is RESUMABLE, built for a daily-quota LLM plan:
#   - a finished sample leaves generated/<dir>/.evaluated and is skipped next time;
#   - successful LLM calls are cached (.cache/llm), so a re-run only pays for what is still missing;
#   - when a generation stops early (quota/outage) the whole batch stops and the next run continues from there;
#   - at most MAX_PER_RUN samples are evaluated per run (default 3), so one day's job stays bounded.
# Order is SAMPLE-MAJOR: every configuration gets its sample 1 before any gets sample 2, then 3. Whenever the batch stops
# (quota, outage), the comparison table is balanced across configurations. Within a round the research-critical ones
# (RQ1/RQ2: Shop and RealWorld LLM runs) come first, then the naive-prompt baselines (RQ5), then UI (RQ4).
cd "$(dirname "$0")/.."
SPEC=benchmarks/bookshelf/openapi.yaml
SC=benchmarks/bookshelf/scenarios
CLI="npx tsx src/cli.ts"
MAX_PER_RUN=${MAX_PER_RUN:-3}
EVALUATED_THIS_RUN=0

step() { echo; echo ">>> $*"; "$@" || echo "!!! FAILED: $*"; }
salt() { [ -n "$1" ] && echo "--salt $1"; }
budget_left() { [ "$EVALUATED_THIS_RUN" -lt "$MAX_PER_RUN" ]; }
incomplete() { [ ! -f "$1/manifest.json" ] || grep -q '"incomplete"' "$1/manifest.json"; }

# ui_sample <out-dir-name> <label> <salt|""> [extra gen-ui args...]  -> returns 1 if the batch must stop
ui_sample() {
  local out=$1 label=$2 s=$3; shift 3
  local d=generated/$out
  if [ -f "$d/.evaluated" ]; then echo "skip $out (already evaluated)"; return 0; fi
  budget_left || { echo "run budget reached ($MAX_PER_RUN evaluations) - will resume on the next run"; return 1; }
  step $CLI gen-ui --app bookshelf --scenarios $SC --out $d --repair 2 $(salt "$s") "$@"
  if incomplete "$d"; then
    echo "!!! $out incomplete (LLM quota/outage?) - will resume on the next run"
    rm -f "$d/.evaluated"
    return 1
  fi
  if $CLI eval --app bookshelf --tests $d --layer ui --label $label; then touch "$d/.evaluated"; EVALUATED_THIS_RUN=$((EVALUATED_THIS_RUN+1)); fi
  return 0
}

# api_sample <app> <openapi file> <out-dir-name> <label> <mutants> <mode llm|hybrid> <salt|""> [extra gen-api args...]
api_sample() {
  local app=$1 spec=$2 out=$3 label=$4 muts=$5 mode=$6 s=$7; shift 7
  local d=generated/$out
  if [ -f "$d/.evaluated" ]; then echo "skip $out (already evaluated)"; return 0; fi
  budget_left || { echo "run budget reached ($MAX_PER_RUN evaluations) - will resume on the next run"; return 1; }
  step $CLI gen-api --app $app --spec $spec --out $d --mode $mode $(salt "$s") "$@"
  if incomplete "$d"; then
    echo "!!! $out incomplete (LLM quota/outage?) - will resume on the next run"
    rm -f "$d/.evaluated"
    return 1
  fi
  if $CLI eval --app $app --tests $d --label $label --mutants $muts --seed 1; then touch "$d/.evaluated"; EVALUATED_THIS_RUN=$((EVALUATED_THIS_RUN+1)); fi
  return 0
}

# Every sample of the plan, in order. Returns at the first one that cannot be completed.
run_all() {
  local s sfx
  for s in "" s2 s3; do
    sfx=${s:+-$s}
    # RQ1/RQ2: where deterministic tools and Schemathesis are weak (business rules, auth, state machines)
    api_sample shop benchmarks/shop/openapi.yaml "shop-hybrid$sfx" hybrid-repair2 80 hybrid "$s" --repair 2 || return
    api_sample shop benchmarks/shop/openapi.yaml "shop-llm$sfx" llm-only-repair2 80 llm "$s" --repair 2 || return
    api_sample realworld benchmarks/realworld/openapi.yaml "realworld-llm$sfx" llm-only-repair2 76 llm "$s" --repair 2 || return
    # RQ5: prompt-engineering ablation (one call per group, no repair)
    api_sample shop benchmarks/shop/openapi.yaml "shop-naive$sfx" naive-repair0 80 llm "$s" --prompt naive --repair 0 || return
    api_sample bookshelf $SPEC "bookshelf-naive$sfx" naive-repair0 68 llm "$s" --prompt naive --repair 0 || return
    # RQ4: UI grounding (the most expensive in Gemini calls); sample 1 of both is already done
    ui_sample "bookshelf-ui$sfx" ui-snapshot-repair2 "$s" || return
    ui_sample "bookshelf-ui-nosnap$sfx" ui-nosnapshot-repair2 "$s" --no-snapshot || return
  done
  echo "ALL SAMPLES DONE"
}

# Names of all samples in the plan (for the progress line).
plan_names() {
  local s sfx
  for s in "" s2 s3; do sfx=${s:+-$s}; echo "bookshelf-ui$sfx bookshelf-ui-nosnap$sfx bookshelf-naive$sfx shop-hybrid$sfx shop-llm$sfx shop-naive$sfx realworld-llm$sfx"; done | tr ' ' '\n'
}

progress() {
  local total=0 done_n=0 n
  for n in $(plan_names); do total=$((total+1)); [ -f "generated/$n/.evaluated" ] && done_n=$((done_n+1)); done
  echo "PROGRESS: $done_n/$total samples evaluated"
  echo "remaining: $(for n in $(plan_names); do [ -f "generated/$n/.evaluated" ] || echo -n "$n "; done)"
}

case "$1" in
  gen-api)
    for s in "" s2 s3; do
      sfx=${s:+-$s}
      [ "$s" != "" ] && step $CLI gen-api --spec $SPEC --out generated/bookshelf-hybrid$sfx --mode hybrid --repair 2 --salt $s
      step $CLI gen-api --spec $SPEC --out generated/bookshelf-llm$sfx --mode llm --repair 2 $(salt $s)
    done ;;
  eval-api) # usage: exp.sh eval-api <dir>:<label> [<dir>:<label> ...]
    shift
    for pair in "$@"; do
      step $CLI eval --app bookshelf --tests generated/${pair%%:*} --label ${pair##*:} --mutants 68 --seed 1
    done ;;
  ui)
    for s in "" s2 s3; do ui_sample "bookshelf-ui${s:+-$s}" ui-snapshot-repair2 "$s" || break; done ;;
  ui-nosnap)
    for s in "" s2 s3; do ui_sample "bookshelf-ui-nosnap${s:+-$s}" ui-nosnapshot-repair2 "$s" --no-snapshot || break; done ;;
  daily)
    run_all
    echo; echo "=== daily batch finished ==="
    progress
    npm run --silent report > /dev/null 2>&1 && echo "report refreshed: reports/comparison.md" ;;
  status)
    progress ;;
  *) echo "usage: exp.sh gen-api | eval-api <dir>:<label>... | ui | ui-nosnap | daily | status"; exit 1 ;;
esac
