# Launch: batch public-01 (the kit against plain Claude Code on SWE-Bench Pro V2)

Read `public-01.prereg.md` first. These steps run on a machine with Docker and about 40 GB of free disk (each task
image is 2 to 6 GB; Docker keeps the 30 images between jobs). The Linux machine runs two cells at a time
(16 GB RAM, OOM at three on 26 Dec); a laptop with 32 GB can run three. Each step says what it writes.

## 1. Tools (once)

```bash
uv tool install 'harbor>=0.31'            # or: pipx install harbor
harbor --version                          # write it into results/public-01/RUN.md
git clone --depth 1 --filter=blob:none --sparse https://github.com/scaleapi/SWE-bench_Pro-os
cd SWE-bench_Pro-os && git sparse-checkout set v2 && git rev-parse HEAD   # expect 66f92766bba642462d4bbe5479e83f91f9211862
cd .. && git clone https://github.com/geopjinfo/builder-benchmark && cd builder-benchmark && git checkout feature/public-bed
node harness/public/draw.mjs --tasks ../SWE-bench_Pro-os/v2/tasks --check   # the sample reproduces
```

## 2. Credentials (never in a file of this repository)

One of the two lanes, exported in the shell that runs `harbor`:

```bash
export ANTHROPIC_API_KEY=...                              # paid credit lane
# or the claude.ai subscription lane:
export CLAUDE_CODE_OAUTH_TOKEN="$(claude setup-token)"    # prints a long-lived token once
export CLAUDE_FORCE_OAUTH=1
```

Harbor passes the variables to the agent. Record the lane name (not the value) in `results/public-01/lane.txt`.

## 3. Common flags

```bash
cd SWE-bench_Pro-os
export PYTHONPATH=../builder-benchmark/harness/harbor:v2/tooling
IDS=$(sed 's/^/-i /' ../builder-benchmark/batches/public-01.task-ids.txt)
COMMON="-p v2/tasks -e docker -n 2 -m anthropic/claude-sonnet-5-5 --ak arms_dir=../builder-benchmark/arms/public \
  --ak max_turns=150 --ak disallowed_tools=WebFetch,WebSearch --allow-agent-host api.anthropic.com -o ../public-01-jobs"
```

Arm B adds `--ak arm=B --ak max_budget_usd=6 --agent-timeout-multiplier 1.2` (60 minutes; the task's own agent
timeout is 50). Arm E adds `--ak arm=E --ak max_budget_usd=12 --agent-timeout-multiplier 1.8` (90 minutes).

## 4. Dry run (D242 step 3): one task, both arms, about 2 to 8 USD

```bash
ONE=$(head -1 ../builder-benchmark/batches/public-01.task-ids.txt)
harbor run $COMMON -i $ONE -a builder_bench:BuilderBenchClaudeCode --ak arm=B --ak max_budget_usd=6 --agent-timeout-multiplier 1.2 --job-name dry-B
harbor run $COMMON -i $ONE -a builder_bench:BuilderBenchClaudeCode --ak arm=E --ak max_budget_usd=12 --agent-timeout-multiplier 1.8 --job-name dry-E
```

Check before the batch, in `../public-01-jobs/dry-E/<trial>/`:

- `agent/kit-install.log` ends with the kit commit, `seat-models` printed no mismatch, `features` printed no problem;
- `agent/installed-files.txt` lists `.claude/`, `PIPELINE_PROFILE.md`, `CLAUDE.md`, `tasks/README.md` and the rest of the install;
- `agent/model.patch` holds only the task's change (no `.claude/`, no ledgers); `agent/full.patch` holds everything;
- `result.json` has `agent_result.cost_usd` and `verifier_result.rewards`.

Pull one Python image (ansible or qutebrowser) in the dry run too if the first id is a Node repository, so the Node
tarball path is exercised: `-i $(grep qutebrowser ../builder-benchmark/batches/public-01.task-ids.txt | head -1)`.

## 5. The batch: four jobs, about 100 to 150 USD

```bash
for s in 1 2; do
  harbor run $COMMON $IDS -a builder_bench:BuilderBenchClaudeCode --ak arm=B --ak max_budget_usd=6  --agent-timeout-multiplier 1.2 --job-name B-s$s
  harbor run $COMMON $IDS -a builder_bench:BuilderBenchClaudeCode --ak arm=E --ak max_budget_usd=12 --agent-timeout-multiplier 1.8 --job-name E-s$s
  mkdir -p ../builder-benchmark/results/public-01/jobs && ln -sfn ../../../../public-01-jobs/B-s$s ../builder-benchmark/results/public-01/jobs/B-s$s
  ln -sfn ../../../../public-01-jobs/E-s$s ../builder-benchmark/results/public-01/jobs/E-s$s
  node ../builder-benchmark/harness/public/summarize.mjs ../builder-benchmark/results/public-01   # running total per arm
done
```

Budget rule (D238): when the total USD over both arms passes 150 after a job, stop; report the cells done as a
deviation of count. A third seed runs only when the total after seed 2 is under 100.

## 6. Regrade (the authoritative verdict, D237) and the reading

```bash
for j in B-s1 E-s1 B-s2 E-s2; do
  harbor run -p v2/tasks -e docker -n 2 $IDS -a patch_replay:PatchReplayAgent -m replay \
    --ak source_job=../public-01-jobs/$j -o ../public-01-jobs --job-name $j-regrade
  ln -sfn ../../../../public-01-jobs/$j-regrade ../builder-benchmark/results/public-01/jobs/$j-regrade
done
cd ../builder-benchmark && node harness/public/summarize.mjs results/public-01 --json
```

`summarize.mjs` writes `results/public-01/stats.json` and `comparison.md` with the D240 wording. Then copy the job
folders into the repository without the symlinks and without `sessions/` (the raw Claude Code session files carry
the full prompts; keep `result.json`, `agent/*.patch`, `agent/*.txt`, `agent/*.log`, `agent/claude-code.txt`,
`verifier/`):

```bash
cd results/public-01 && for j in jobs/*; do t=$(readlink -f $j); rm $j; mkdir -p $j; \
  rsync -a --exclude 'sessions/' --exclude '*.jsonl' $t/ $j/; done
```

Commit `results/public-01/` on `feature/public-bed`, then mirror it to the public copy (D241) with `REPRODUCE.md`.

## 7. Batch public-02 (the low-tier auditors, D243 to D247): after §5, same machine

Both arms at kit `v2.3.0`; the E-low arm reads its profile from `arms/public-low`. About 60 to 90 USD; stop at 100.

```bash
LOW="--ak kit_ref=v2.3.0 --ak max_budget_usd=12 --agent-timeout-multiplier 1.8 -o ../public-02-jobs"
harbor run $COMMON $IDS -a builder_bench:BuilderBenchClaudeCode --ak arm=E     $LOW --job-name E-s1
harbor run $COMMON $IDS -a builder_bench:BuilderBenchClaudeCode --ak arm=E-low $LOW --ak arms_dir=../builder-benchmark/arms/public-low --job-name E-low-s1
for j in E-s1 E-low-s1; do
  harbor run -p v2/tasks -e docker -n 2 $IDS -a patch_replay:PatchReplayAgent -m replay --ak source_job=../public-02-jobs/$j -o ../public-02-jobs --job-name $j-regrade
done
mkdir -p ../builder-benchmark/results/public-02/jobs && for j in E-s1 E-low-s1 E-s1-regrade E-low-s1-regrade; do ln -sfn ../../../../public-02-jobs/$j ../builder-benchmark/results/public-02/jobs/$j; done
cp ../builder-benchmark/batches/public-02.manifest.json ../builder-benchmark/results/public-02/manifest.json
node ../builder-benchmark/harness/public/summarize.mjs ../builder-benchmark/results/public-02 --json
```

`$COMMON` carries `--ak arms_dir=.../arms/public`; the later `--ak arms_dir` on the E-low line wins. Before the batch,
check one E-low dry cell: `agent/kit-install.log` has the `low tier (features.lowTierAuditors)` line and `seat models:
in step ... low=claude-haiku-5-5`. PT42 (weak assertions) is read by hand: run `node harness/lib/grader.mjs` on each
`agent/full.patch` as the kit's beds do, and write the per-arm mean into `comparison.md`. Then copy the jobs as in §6.

## 8. Batch public-03 (HARD-51, D253 to D257): only if public-01's PT41 reads saturated

Same flags as §3 and §5 with the id list and job folder changed; the Proton images are five of the 31 tasks here.

```bash
IDS3=$(sed 's/^/-i /' ../builder-benchmark/batches/public-03.task-ids.txt)
COMMON3="${COMMON/-o ..\/public-01-jobs/-o ../public-03-jobs}"
for s in 1 2; do
  harbor run $COMMON3 $IDS3 -a builder_bench:BuilderBenchClaudeCode --ak arm=B --ak max_budget_usd=6  --agent-timeout-multiplier 1.2 --job-name B-s$s
  harbor run $COMMON3 $IDS3 -a builder_bench:BuilderBenchClaudeCode --ak arm=E --ak max_budget_usd=12 --agent-timeout-multiplier 1.8 --job-name E-s$s
done
```

Run B-s1 first and read PT41 (`summarize.mjs` on `results/public-03` with `public-03.manifest.json` copied in as
`manifest.json`) before any E cell. Regrade, reading and publication as §6 under `results/public-03/`.

## 9. Batch public-04 (failure-drawn sample, D258 to D262): only on George's card answer

Screen with the plain arm as seed 0 in the frozen order, in slices, until `screen-pick.mjs` freezes the sample:

```bash
ORDER=../builder-benchmark/batches/public-04.screen-order.txt
mkdir -p ../builder-benchmark/results/public-04 && cp ../builder-benchmark/batches/public-04.manifest.json ../builder-benchmark/results/public-04/manifest.json
for slice in 1 2 3 4; do                                   # 50 tasks a slice; stop when the pick freezes
  IDS4=$(sed -n "$(( (slice-1)*50+1 )),$(( slice*50 ))p" $ORDER | sed 's/^/-i /')
  harbor run ${COMMON/-o ..\/public-01-jobs/-o ../public-04-jobs} $IDS4 -a builder_bench:BuilderBenchClaudeCode --ak arm=B --ak max_budget_usd=6 --agent-timeout-multiplier 1.2 --job-name B-s0
  ln -sfn ../../../../public-04-jobs/B-s0 ../builder-benchmark/results/public-04/jobs/B-s0
  node ../builder-benchmark/harness/public/screen-pick.mjs ../builder-benchmark/results/public-04 --order $ORDER --out ../builder-benchmark/batches/public-04.tasks.json && break
done
node -e "const d=require('../builder-benchmark/batches/public-04.tasks.json'); require('fs').writeFileSync('../builder-benchmark/batches/public-04.task-ids.txt', d.tasks.map(t=>t.id).join('\n')+'\n')"
```

Harbor skips a task whose trial is already in the job folder, so the slices accumulate under one job name `B-s0`.
Then both arms, seeds 1 and 2, as §5 with `public-04.task-ids.txt` and `-o ../public-04-jobs`; regrade and reading as
§6 under `results/public-04/`. The screen's regrade (`B-s0-regrade`) runs before the freeze when time allows, else the
run verdicts stand and the report says so.
