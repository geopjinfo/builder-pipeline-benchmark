# Launch: batch deepswe-01 (the kit against plain Claude Code on DeepSWE)

Read `deepswe-01.prereg.md` first. The machine needs Docker, Harbor 0.32 or later, Node 18 or later, about 60 GB of
free Docker disk (15 task images plus one verifier image per task) and 16 GB of RAM for two cells at a time. The
driver `harness/public/bench-deepswe-01.sh` runs every step below in order and is idempotent.

## 1. Tools and the bed (once)

```bash
uv tool install 'harbor>=0.31'
git clone https://github.com/datacurve-ai/deep-swe && git -C deep-swe checkout 0b9fabbb63b9104d678fe965e1632f2dd9eaa2ea
git clone https://github.com/geopjinfo/builder-benchmark && git -C builder-benchmark checkout feature/deepswe-bed
node builder-benchmark/harness/public/deepswe-draw.mjs --tasks deep-swe/tasks --source-commit 0b9fabbb63b9104d678fe965e1632f2dd9eaa2ea --check
```

## 2. Credentials (never in a file of this repository)

```bash
export CLAUDE_CODE_OAUTH_TOKEN="$(claude setup-token)"; export CLAUDE_FORCE_OAUTH=1   # the subscription lane
# or: export ANTHROPIC_API_KEY=...                                                    # the paid credit lane
```

Record the lane name, not the value, in `results/deepswe-01/lane.txt`.

## 3. Common flags

```bash
export PYTHONPATH=builder-benchmark/harness/harbor
IDS=$(sed 's/^/-i /' builder-benchmark/batches/deepswe-01.task-ids.txt)
COMMON="-p deep-swe/tasks -e docker -n 2 -m anthropic/claude-sonnet-5-5 -a builder_bench:BuilderBenchClaudeCode \
  --ak bed=deepswe --ak arms_dir=builder-benchmark/arms/deepswe --ak max_turns=300 \
  --ak disallowed_tools=WebFetch,WebSearch --allow-agent-host api.anthropic.com -o deepswe-01-jobs"
B="--ak arm=B --ak max_budget_usd=8 --agent-timeout-multiplier 0.5"
E="--ak arm=E --ak kit_ref=v2.5.0 --ak kit_flags=--assurance --ak max_budget_usd=16 --agent-timeout-multiplier 0.67"
P="--ak arm=E-plain --ak kit_ref=v2.5.0 --ak max_budget_usd=8 --agent-timeout-multiplier 0.5"
```

The task's own agent timeout is 10800 s, so 0.5 is 90 minutes and 0.67 is 120 minutes.

## 4. Dry cell (D271): arm E on the first task, about 3 to 8 USD

```bash
harbor run $COMMON $E -i $(head -1 builder-benchmark/batches/deepswe-01.task-ids.txt) --job-name dry-E
```

Check in `deepswe-01-jobs/dry-E/<trial>/agent/`: `kit-install.log` ends with the kit commit and has `seat models: in
step`; `installed-files.txt` lists `.claude/`, `PIPELINE_PROFILE.md`, `CLAUDE.md`; `commits.txt` is at least 1 when
the agent committed; `result.json` has `verifier_result.rewards.reward`.

## 5. The batch, in the pre-registered order

```bash
harbor run $COMMON $B $IDS --job-name B-s1
mkdir -p builder-benchmark/results/deepswe-01/jobs && cp builder-benchmark/batches/deepswe-01.manifest.json builder-benchmark/results/deepswe-01/manifest.json
ln -sfn ../../../../deepswe-01-jobs/B-s1 builder-benchmark/results/deepswe-01/jobs/B-s1
node builder-benchmark/harness/public/summarize.mjs builder-benchmark/results/deepswe-01 --json   # read PT41 first
harbor run $COMMON $E $IDS --job-name E-s1        # only when PT41 reads valid
harbor run $COMMON $P $IDS --job-name E-plain-s1  # only when the total after B and E is under 110 USD
```

Budget rule (D271): stop when the list total passes 150 USD; report the cells done as a deviation of count. There is
no regrade step: the bed's verifier already grades the committed diff in a pristine container.

## 6. Publication (D274)

Copy each job folder into `results/deepswe-01/jobs/` without `sessions/`, `*.jsonl` and `trajectory.json`, run
`summarize.mjs` again, write `RUN.md` (machine, Harbor and Claude Code versions, commits, spend), commit on the
branch, then mirror to the public copy.
