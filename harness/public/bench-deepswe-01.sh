#!/usr/bin/env bash
# Batch deepswe-01 (batches/deepswe-01.prereg.md, D268 to D274) on the Linux machine.
# Idempotent: Harbor skips trials that exist; every stage checks its own output. Log: $LOG. Never prints the token.
# WORK is the folder that holds builder-benchmark/ (deep-swe/ is cloned beside it).
set -u
WORK="${WORK:-$HOME/work/Projects/Personal/AIDO-Kit-Parts}"
LOCK="$HOME/bench-deepswe-01.lock"
LOG="$HOME/bench-deepswe-01.log"
TOKEN_FILE="${TOKEN_FILE:-$HOME/.config/builder-benchmark/public-01.oauth-token}"
BRANCH="${BRANCH:-feature/deepswe-bed}"
DEEPSWE_COMMIT=0b9fabbb63b9104d678fe965e1632f2dd9eaa2ea
KIT_REF="${KIT_REF:-v2.5.0}"
BUDGET_STOP=150; DROP_SECONDARY_OVER=110; CONC="${CONC:-2}"
export PATH="$HOME/.local/bin:$PATH"

trap 'pkill -P $$ 2>/dev/null' TERM INT EXIT
log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >> "$LOG"; }
exec 9>"$LOCK"; flock -n 9 || { echo "deepswe-01 already running"; exit 0; }
log "deepswe-01 driver start (pid $$)"
if pgrep -f 'harbor run' >/dev/null; then log "another harbor run is active; stop"; exit 1; fi

cd "$WORK" || { log "WORK $WORK missing"; exit 1; }
BB="$WORK/builder-benchmark"; DS="$WORK/deep-swe"; JOBS="$WORK/deepswe-01-jobs"; RES="$BB/results/deepswe-01"
git -C "$BB" fetch -q origin "$BRANCH" && git -C "$BB" checkout -q "$BRANCH" && git -C "$BB" pull -q --ff-only origin "$BRANCH" || { log "git update of builder-benchmark failed"; exit 1; }
log "benchmark at $(git -C "$BB" rev-parse --short HEAD)"
if [ ! -d "$DS/.git" ]; then git clone -q https://github.com/datacurve-ai/deep-swe "$DS" || { log "clone of deep-swe failed"; exit 1; }; fi
git -C "$DS" fetch -q origin && git -C "$DS" checkout -q "$DEEPSWE_COMMIT" || { log "deep-swe commit $DEEPSWE_COMMIT not found"; exit 1; }
node "$BB/harness/public/deepswe-draw.mjs" --tasks "$DS/tasks" --source-commit "$DEEPSWE_COMMIT" --out "$BB/batches/deepswe-01.tasks.json" --check >> "$LOG" 2>&1 || { log "the sample does not reproduce; stop"; exit 1; }

export CLAUDE_CODE_OAUTH_TOKEN="$(cat "$TOKEN_FILE")"; export CLAUDE_FORCE_OAUTH=1
[ -n "$CLAUDE_CODE_OAUTH_TOKEN" ] || { log "token file empty"; exit 1; }
export PYTHONPATH="$BB/harness/harbor"
COMMON="-p $DS/tasks -e docker -n $CONC -m anthropic/claude-sonnet-5-5 -a builder_bench:BuilderBenchClaudeCode --ak bed=deepswe --ak arms_dir=$BB/arms/deepswe --ak max_turns=300 --ak disallowed_tools=WebFetch,WebSearch --allow-agent-host api.anthropic.com -o $JOBS"
ARM_B="--ak arm=B --ak max_budget_usd=8 --agent-timeout-multiplier 0.5"
ARM_E="--ak arm=E --ak kit_ref=$KIT_REF --ak kit_flags=--assurance --ak max_budget_usd=16 --agent-timeout-multiplier 0.67"
ARM_P="--ak arm=E-plain --ak kit_ref=$KIT_REF --ak max_budget_usd=8 --agent-timeout-multiplier 0.5"
mkdir -p "$RES/jobs" "$JOBS"; cp "$BB/batches/deepswe-01.manifest.json" "$RES/manifest.json"
grep -q subscription "$RES/lane.txt" 2>/dev/null || echo "subscription (CLAUDE_CODE_OAUTH_TOKEN)" > "$RES/lane.txt"
mapfile -t IDS < "$BB/batches/deepswe-01.task-ids.txt"
IDARGS=(); for i in "${IDS[@]}"; do IDARGS+=(-i "$i"); done

# clean_unverified <job>: drop trials that ended without a verdict (a reboot, a cancelled run) so Harbor runs them again
clean_unverified() { local d="$JOBS/$1"; [ -d "$d" ] || return 0
  python3 -I - "$d" <<'PY' >> "$LOG"
import json,sys,os,shutil,glob
d=sys.argv[1]
for f in glob.glob(d+'/*/result.json'):
    try: r=json.load(open(f))
    except Exception: r={}
    if not (r.get('verifier_result') or {}).get('rewards'):
        shutil.rmtree(os.path.dirname(f)); print('removed unverified trial', os.path.dirname(f))
for t in glob.glob(d+'/*/'):
    if not os.path.exists(t+'result.json'): shutil.rmtree(t); print('removed trial without result', t)
PY
}
spent() { python3 -I - "$JOBS" <<'PY'
import json,sys,glob
t=0.0
for f in glob.glob(sys.argv[1]+'/*/*/result.json'):
    try: t+=float((json.load(open(f)).get('agent_result') or {}).get('cost_usd') or 0)
    except Exception: pass
print(round(t,2))
PY
}
run_job() { local job="$1"; shift
  harbor run $COMMON "$@" --job-name "$job" >> "$HOME/bench-deepswe-01.harbor.log" 2>&1 || log "harbor exit $? on $job (continuing)"
  ln -sfn "$JOBS/$job" "$RES/jobs/$job"; }
summarize() { (cd "$BB" && node harness/public/summarize.mjs results/deepswe-01 --json) >> "$LOG" 2>&1; }
over() { python3 -I -c "import sys; sys.exit(0 if float(sys.argv[1]) > float(sys.argv[2]) else 1)" "$(spent)" "$1"; }

# Stage 0: one dry cell of arm E on the first task (D271): the install must read `in step` and the kit commit
if [ ! -d "$JOBS/dry-E" ]; then
  log "dry cell: arm E on ${IDS[0]}"
  harbor run $COMMON $ARM_E -i "${IDS[0]}" --job-name dry-E >> "$HOME/bench-deepswe-01.harbor.log" 2>&1 || log "harbor exit $? on dry-E"
  ln -sfn "$JOBS/dry-E" "$RES/jobs/dry-E"
fi
KL=$(ls "$JOBS"/dry-E/*/agent/kit-install.log 2>/dev/null | head -1)
if [ -z "$KL" ] || ! grep -q "seat models: in step" "$KL"; then log "dry cell: no kit-install.log with 'in step'; stop and report"; exit 2; fi
log "dry cell ok: $(tail -1 "$KL"); reward $(python3 -I -c "import json,glob,sys; f=glob.glob(sys.argv[1]+'/dry-E/*/result.json'); print((json.load(open(f[0])).get('verifier_result') or {}).get('rewards') if f else 'none')" "$JOBS"); spent $(spent) USD"

# Stage 1: arm B, then the bed-validity read (D273 PT41)
clean_unverified B-s1; run_job B-s1 $ARM_B "${IDARGS[@]}"; summarize
log "B-s1 done; spent $(spent) USD"
PT41=$(python3 -I -c "import json,sys; s=json.load(open(sys.argv[1])); p=[x for x in s['planned'] if x['id']=='PT41'][0]; print(p['verdict'], p['resolved'], p['graded'])" "$RES/stats.json")
log "PT41: $PT41"
case "$PT41" in
  saturated*) log "bed saturated: no kit cells (D273)";;
  incomplete*) log "B-s1 incomplete: $PT41; stop and report"; exit 3;;
  *)
    # Stage 2: arm E, then E-plain unless the budget rule drops it (D271)
    clean_unverified E-s1; run_job E-s1 $ARM_E "${IDARGS[@]}"; summarize; log "E-s1 done; spent $(spent) USD"
    if over $DROP_SECONDARY_OVER; then log "over $DROP_SECONDARY_OVER USD after B and E: E-plain does not run (D271)"
    else clean_unverified E-plain-s1; run_job E-plain-s1 $ARM_P "${IDARGS[@]}"; summarize; log "E-plain-s1 done; spent $(spent) USD"; fi
    ;;
esac

# Stage 3: copy the jobs into the repository (no sessions, no jsonl, no trajectory), read, commit, push
cd "$RES" && for j in jobs/*; do [ -L "$j" ] || continue; t=$(readlink -f "$j"); rm "$j"; mkdir -p "$j"; rsync -a --exclude 'sessions/' --exclude '*.jsonl' --exclude 'trajectory.json' "$t/" "$j/"; done
summarize
{ echo "# deepswe-01 run"; echo; echo "Machine: $(hostname); Harbor $(harbor --version 2>/dev/null | head -1); Claude Code in the container: $(cat "$JOBS"/B-s1/*/agent/claude-code.txt 2>/dev/null | head -1)"; echo "Benchmark commit: $(git -C "$BB" rev-parse HEAD); deep-swe commit: $DEEPSWE_COMMIT; kit ref: $KIT_REF"; echo "Spent (agent_result.cost_usd, list price, the dry cell included): $(spent) USD"; echo "Docker: $(docker --version 2>/dev/null)"; } > "$RES/RUN.md"
cd "$BB" && git add results/deepswe-01 && git -c user.name="George Joseph" -c user.email="info@georgepj.ae" commit -q -m "deepswe-01 results: the kit against plain Claude Code on DeepSWE" && git push -q origin "$BRANCH" || log "results push failed"
docker image prune -af >> "$LOG" 2>&1 || true
log "deepswe-01 done: $(grep -m1 -A2 '^## Outcome' "$RES/comparison.md" | tail -1)"
