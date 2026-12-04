#!/usr/bin/env bash
# Extra seeds for the Schemathesis baseline (no Gemini quota needed). Same protocol as the first run
# (clean noise floor from seeds [s, s+1], variants run with seed s, same mutant sample), only the tool seed differs.
# It shares ports and the RealWorld clone with the daily LLM batch, so it WAITS until no `exp.sh` batch is running.
# Resumable: a finished (app, seed) leaves generated/_st/<app>-seed<N>.done and is skipped.
# usage: bash scripts/exp-st.sh [--no-wait]
cd "$(dirname "$0")/.."
CLI="npx tsx src/cli.ts"
mkdir -p generated/_st

batch_running() {
  local n
  n=$(powershell -NoProfile -Command "(Get-CimInstance Win32_Process | Where-Object { \$_.CommandLine -match 'scripts/exp\.sh' -and \$_.CommandLine -notmatch 'Get-CimInstance' } | Measure-Object).Count" | tr -d '\r')
  [ "${n:-0}" -gt 0 ]
}

if [ "$1" != "--no-wait" ]; then
  while batch_running; do echo "$(date +%H:%M) waiting for the daily batch to finish..."; sleep 120; done
fi

st_sample() { # app seed mutants max-examples
  local app=$1 seed=$2 muts=$3 maxex=$4
  local marker=generated/_st/$app-seed$seed.done
  if [ -f "$marker" ]; then echo "skip $app seed $seed (done)"; return 0; fi
  echo; echo ">>> schemathesis $app seed=$seed"
  if $CLI eval-external --app $app --tool schemathesis --label schemathesis-allchecks --checks all --mutants $muts --seed 1 --st-seed $seed --max-examples $maxex; then
    touch "$marker"
  else
    echo "!!! FAILED: $app seed $seed"
  fi
}

for seed in 2 3; do
  st_sample bookshelf $seed 68 100
  st_sample shop $seed 80 100
  st_sample realworld $seed 76 50
done
echo "ST SEEDS DONE"
npm run --silent report > /dev/null 2>&1 && echo "report refreshed: reports/comparison.md"
