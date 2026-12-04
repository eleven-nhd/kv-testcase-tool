#!/usr/bin/env bash
# Freeze the experiment data for the write-up: copy the aggregated tables and every valid run summary
# from reports/ (git-ignored) into results/ (tracked). Waits up to 60 min for running batches.
# usage: bash scripts/freeze.sh
cd "$(dirname "$0")/.."

running() {
  local n
  n=$(powershell -NoProfile -Command "(Get-CimInstance Win32_Process | Where-Object { \$_.CommandLine -match 'scripts/exp(-st)?\.sh|src/cli\.ts (gen|eval)' -and \$_.CommandLine -notmatch 'Get-CimInstance' } | Measure-Object).Count" | tr -d '\r')
  [ "${n:-0}" -gt 0 ]
}
for i in $(seq 1 30); do running || break; echo "$(date +%H:%M) experiments still running, waiting..."; sleep 120; done
if running; then echo "WARNING: experiments still running after 60 min; freezing what is finished (running samples are excluded)"; fi

npm run --silent report > /dev/null 2>&1 || { echo "!!! report failed"; exit 1; }

OUT=results
rm -rf "$OUT"
mkdir -p "$OUT/runs"
cp reports/comparison.md reports/comparison.csv "$OUT/"
cp EXPERIMENTS.md "$OUT/EXPERIMENTS-snapshot.md"
bash scripts/exp.sh status > "$OUT/llm-progress.txt"
ls generated/_st 2>/dev/null > "$OUT/schemathesis-seeds-done.txt"

# valid runs only: not mock, not incomplete
for d in reports/*/; do
  s="$d/summary.json"
  [ -f "$s" ] || continue
  node -e "const s=require('./$s'); process.exit(s.generation?.WARNING || s.generation?.incomplete ? 1 : 0)" || continue
  name=$(basename "$d")
  mkdir -p "$OUT/runs/$name"
  cp "$s" "$OUT/runs/$name/summary.json"
done
echo "frozen at $(date '+%Y-%m-%d %H:%M')" > "$OUT/FROZEN.txt"
echo "FREEZE DONE: $(ls "$OUT/runs" | wc -l) runs -> $OUT/"
cat "$OUT/llm-progress.txt" | head -1
