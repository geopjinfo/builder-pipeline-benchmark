# Launch a batch

This file is the runbook for the pilot (batch `pilot-01`) on the gateway lane. It takes about 10 minutes of
setup and then runs on its own. The run is resumable: a killed controller continues where it stopped.

## 1. Get the repository

The benchmark repository is private and lives outside the kit. Clone it (or copy it from the Library) to a
folder on the machine that has the gateway lane, for example `~/builder-benchmark`. Node 22 or newer, git
and a `claude` CLI that is signed in to the lane's account are required. The kit checkout at tag `v2.1.0`
must be on the same machine (`~/builder-pipeline`).

## 2. Pin the manifest

Edit `batches/pilot-01.manifest.json` once, before the first run:

| Field | Value | How to get it |
|---|---|---|
| `harness.version` | the `claude --version` output, for example `2.1.327` | the controller pins it on the first run when the value is `PIN_AT_LAUNCH` |
| `model` | the Sonnet-class model id the lane serves, for example `claude-sonnet-5-5` | the controller passes it with `--model`; the record stores the served id and the log flags drift |
| `account` | a label for the account or lane, never a key | you |
| `judge.model` | `SAME_AS_RUN` | leave it |

Do not change `tasks`, `seeds`, `arms` or `caps` after the first cell has run: every record stores the
manifest hash and the statistics refuse mixed hashes (REQ-1902).

## 3. Run

```bash
cd ~/builder-benchmark
export BENCH_KIT_DIR=~/builder-pipeline          # arm E and the hygiene checks
# optional: BENCH_CLAUDE_CONFIG_DIR=~/.claude-bench  (a config dir signed in to the lane's account)
node harness/controller.mjs run batches/pilot-01.manifest.json --out work/pilot-01 --kit "$BENCH_KIT_DIR"
```

Three cells run at a time (`liveRuns`). The log is `work/pilot-01/controller.log`. Stop with Ctrl-C at any
time; the same command resumes. A cell that has `grader.json` is never run again.

Exit codes: 3 the manifest has no approval id; 4 the harness version or model drifted from the manifest.

## 4. Reports

```bash
node harness/stats.mjs work/pilot-01
node harness/sync-library.mjs work/pilot-01 <Library>/benchmark/
```

The second command copies the records (without the agent repositories and grader clones) and writes the
run, arm, task, comparison and gaps reports. Enter the billed amount from the lane's usage page in
`work/pilot-01/manifest.json` as `billedCostUsd` before the final report, so the reconciliation row can be
computed (REQ-1911).

## 5. After the pilot

- Read three sampled run reports against their transcripts (REQ-1925).
- Fill the `Cause`, `Proposed change` and `Measurement` columns in `gaps.md` from the transcripts.
- Decide the full batch (D112, the monthly cap) from the pilot's cost per run.

## Dry run anywhere

`BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/pilot-01.manifest.json --out work/pilot-01-dry --kit "$BENCH_KIT_DIR" --no-judge`
runs every cell with a stub agent (odd seeds apply the reference solution). The stub path must be absolute: the
worker starts the agent inside the run's repository. It tests the harness, not an arm.

## Batch pilot-02-E (arm E re-run, kit at the pipeline-sizing commit)

Same five tasks, same seeds, same caps and model as pilot-01, arm E only, one lane (D133). The kit checkout is the
`feature/pipeline-sizing` branch of builder-pipeline at commit `18677ff3` (PR #43), not the `v2.1.0` tag:

```bash
cd ~/builder-pipeline && git fetch origin feature/pipeline-sizing && git checkout 18677ff3
cd ~/builder-benchmark && git pull
export BENCH_KIT_DIR=~/builder-pipeline
node harness/controller.mjs run batches/pilot-02-E.manifest.json --out work/pilot-02-E --kit "$BENCH_KIT_DIR"
node harness/stats.mjs work/pilot-02-E
node harness/sync-library.mjs work/pilot-02-E <Library>/benchmark/
```

The arm E entry now carries `Human: none`, so the skill's unattended mode applies and no run waits for a waiver.
Expected: 15 runs, about 25 USD at pilot prices, under an hour with three live runs. Enter `billedCostUsd` from the
lane's usage page afterwards. The comparison that matters is pilot-01 arm E against pilot-02-E (cost per run, wall,
seats, waits, solved cells, and the `Track:` line of each report), written into EXPERIMENTS §24 of the kit.

## Batch full-01 (the full batch: ten arms, fifteen tasks, 600 cells)

Manifest `batches/full-01.manifest.json` (hash printed by the controller at start). Tier 1 arms A-E run seeds 1-5 on
T1-T15 (375 cells); tier 2 arms F-J carry their own `seeds: [1, 2, 3]` in the manifest (225 cells, exploratory,
D125/D126). The controller interleaves arms within each seed, so a stop at any point leaves every arm at about the
same depth. One lane only (D133): the claude.ai subscription lane. There is no USD bill on that lane; the 5-hour
usage window throttles, so the batch runs in resumable chunks.

Prerequisites on the machine: `uv`/`uvx` (arm C) and Node 22 with npm (arms F, G, H). The arm scripts download
spec-kit, OpenSpec, BMAD and GSD once into the npx and uv caches; the first cell of each arm is slower.

```bash
cd ~/builder-pipeline && git fetch origin feature/pipeline-sizing && git checkout 00f0a12
cd ~/builder-benchmark && git pull
export BENCH_KIT_DIR=~/builder-pipeline
# Dry run first (stub agent, no model calls; about 75 minutes for 600 cells on the Linux machine, so seed 1 alone is
# enough: --only with the 150 seed-1 cell ids, or let it run in full overnight):
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/full-01.manifest.json --out work/full-01-dry --kit "$BENCH_KIT_DIR" --no-judge
# The live batch. --wait-window makes the controller sleep through a usage-window rejection and continue by itself;
# finished cells (grader.json and judge.json present) are skipped on every launch, so the command is also safe to re-run.
node harness/controller.mjs run batches/full-01.manifest.json --out work/full-01 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/full-01
node harness/sync-library.mjs work/full-01 <Library>/benchmark/
```

Expected: 600 cells, about 300 USD notional at pilot-02 prices (arm E at 0.65 USD per run, bare arms at 0.06-0.18,
the heavier method arms C, D, G, H unknown; the 5 USD and 15 USD caps bound the worst case at 4,000 USD notional).
With three live runs and the usage window, plan for two to four days of wall time. Run tier 1 to completion before
reading any number; the pre-registered tests PT1-PT3 are E vs A and E vs B.

Usage window: a cell whose agent call the lane refuses (a `rate_limit_event` with status `rejected`, or an error
result that names the limit) is not a run. The controller keeps the evidence as `window-<time>.record.json` and
`window-<time>.transcript.jsonl` in the cell folder, leaves no `record.json`, starts no new cell, and either exits
with code 3 (run the same command after the reset) or, with `--wait-window`, sleeps until the reset time plus 90 s
(30 minutes when the stream gave no reset time) and continues. A judge call refused the same way leaves no
`judge.json`, so the next pass judges that cell again. The 7-day cap of the subscription counts too: when it is the
one that refuses, the reset time is days away and the controller waits for it, so watch the log's `waiting until`
line and stop the controller if the wait is longer than the plan allows.

What changed in the harness for this batch: `cells()` honours a per-arm `seeds` list; usage-window handling as above;
cross-task `[keeps]` tests in T12 and T13 no longer pin values another task changes by design (the stub dry run of
every reference solution now shows 0 regressions); the install record counts
every added file (`git status --porcelain -uall`, so `install.files` and `install.instructionBytes` now include files
inside new directories; pilot-01 and pilot-02-E records counted collapsed directories and are not comparable on those
two fields). `install.instructionBytes` is the size of every Markdown, JSON, YAML, text and `.claude/` file the arm
added: the installed instruction footprint, not the tokens loaded on every turn.

## Batch hard-01 (the harder test bed: five arms, ten tasks, 250 cells)

Pre-registration: `batches/hard-01.prereg.md` (read it first; the analysis follows it). Manifest
`batches/hard-01.manifest.json`: arms A-E at seeds 1-5 on T16-T25. Same harness version, model and lane as full-01
(the subscription lane, D133); the caps are larger (80 turns, 6 USD, 40 min; kit 18 USD, 75 min) because the tasks
are. Arm E is the kit at `00f0a12`, the same commit as full-01. `approvedBy` holds George's go of 19 Nov 2026 07:38Z
(the controller refuses to run on an empty value).

```bash
cd ~/builder-pipeline && git fetch origin feature/pipeline-sizing && git checkout 00f0a12
cd ~/builder-benchmark && git pull
export BENCH_KIT_DIR=~/builder-pipeline
# Dry run first (stub agent, odd seeds apply the reference solution): seed 1 is 50 cells, about 15 minutes.
# (A cloud dry run of arm A, seeds 1 and 2, passed on 19 Nov: 10/10 odd solved, 0/10 even, 0 errors.)
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/hard-01.manifest.json --out work/hard-01-dry --kit "$BENCH_KIT_DIR" --no-judge --only $(node -e "import('./harness/lib/manifest.mjs').then(m=>console.log(m.cells(m.loadManifest('batches/hard-01.manifest.json')).filter(c=>c.seed===1).map(c=>c.id).join(',')))")
# The live batch, resumable across usage windows.
node harness/controller.mjs run batches/hard-01.manifest.json --out work/hard-01 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/hard-01
node harness/sync-library.mjs work/hard-01 <Library>/benchmark/
```

Read `stats.json` in this order: PT4 (bed validity, arm A's solved rate and the saturated tasks), then PT1 and PT2.
PT3 is unmeasured on this bed (no trivial task). Expect 400 to 600 USD notional and two to three days of wall time.

After the batch finishes (D149): pull `feature/hard-bed` at or after the D149 commit and regrade the cells the old rule
flagged for a `test/helpers.ts` edit, then stats and report again:

```bash
cd ~/builder-benchmark && git pull
node harness/controller.mjs regrade batches/hard-01.manifest.json --out work/hard-01 --kit "$BENCH_KIT_DIR" --only <the flagged cell ids, comma-separated>
node harness/stats.mjs work/hard-01 && node harness/report.mjs work/hard-01
```

## Batch g12-after-E (the G1/G2 after-measurement: arm E only, nine tasks, 45 cells)

Manifest `batches/g12-after-E.manifest.json`. Runs only when the kit thread has a commit that carries G1 (MEDIUM
step or wider SMALL) and G2 (SOLO path); fill that commit into `arms.E.version`, check it out as the kit, and switch
the two experimental features on for the arm. Filled on 19 Nov: commit 0e09b2f (PR #44, feature/pipeline-cost), keys
`features.mediumTrack` and `features.soloTrack`; `arms/E-kit-g12.sh` unpacks with `--experimental` and copies
`arms/E-profile-g12/PIPELINE_PROFILE.md`, the full-01 profile with both keys `experimental-on`. Same caps, harness version, model and seeds as full-01. The before-measurement is full-01's arm E
on the same 45 cells; nothing is re-run for it.

```bash
cd ~/builder-pipeline && git fetch origin feature/pipeline-cost && git checkout 0e09b2f
cd ~/builder-benchmark && git pull
export BENCH_KIT_DIR=~/builder-pipeline
node harness/controller.mjs run batches/g12-after-E.manifest.json --out work/g12-after-E --kit "$BENCH_KIT_DIR" --wait-window --prune
node harness/stats.mjs work/g12-after-E
node harness/g12-compare.mjs <Library>/benchmark/full-01 work/g12-after-E   # PT5 to PT8 against full-01 arm E and B
node harness/sync-library.mjs work/g12-after-E <Library>/benchmark/
```

Then compute PT5-PT8 of the pre-registration against `benchmark/full-01/stats.json` and the full-01 E transcripts'
`Track:` lines, and write the rows into the kit's EXPERIMENTS.md section 25.

## Batch third-probe (D161: arm A on the first two replacement tasks, 4 cells)

The probe runs before T38-T44 are written. `batches/third-probe.manifest.json` carries George's go of 24 Nov as
`approvedBy`; the bed, caps and lane are those of third-V1. Stub dry run first, then the four cells live, then the
numbers to the Library.

```bash
cd ~/builder-benchmark && git fetch origin feature/hard-bed && git checkout feature/hard-bed && git pull --ff-only
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/third-probe.manifest.json --out work/third-probe-dry --no-judge
node harness/controller.mjs run batches/third-probe.manifest.json --out work/third-probe --wait-window
node harness/stats.mjs work/third-probe
node harness/sync-library.mjs work/third-probe <Library>/benchmark/
```

Read `stats.json`: the probe passes when the median turns over the four runs are above 40 or a seed misses (a run
solved = false). Below that, the task design changes before more tasks are authored (prereg, section "After V1").

## Batches third-probe-codex and third-codex (D162: Codex CLI, arms A and E)

The harness picks the agent from `harness.name`: `codex` launches `codex exec --json --sandbox workspace-write -`
(prompt on stdin) and reads `codex --version` for the pin. `BENCH_CODEX_HOME` names the lane's account dir
(CODEX_HOME); `BENCH_CODEX_BIN` an alternative binary (the stub for dry runs). `codex login status` must say
"Logged in using ChatGPT" on the lane before the launch. The probe runs first (4 cells, arm A only); the full batch
waits for the final task list.

```bash
cd ~/builder-benchmark && git fetch origin feature/hard-bed && git checkout feature/hard-bed && git pull --ff-only
BENCH_CODEX_BIN=$PWD/harness/stub-codex.mjs node harness/controller.mjs run batches/third-probe-codex.manifest.json --out work/third-probe-codex-dry --no-judge
BENCH_CODEX_HOME=<codex lane account dir> node harness/controller.mjs run batches/third-probe-codex.manifest.json --out work/third-probe-codex --wait-window
node harness/stats.mjs work/third-probe-codex
node harness/sync-library.mjs work/third-probe-codex <Library>/benchmark/
```

Read each `record.json`: `harness` codex, `stop` done, `turns` and `toolCalls` above zero, `tokens` filled, `diff`
present, `modelSeen` from the lane's config. A record with `stop` silent or error and an empty transcript means the
launch flags do not match the installed CLI: send the `agent.stderr.log` back before anything else runs.

For `third-codex`: the kit is checked out at 2b3887a as for third-01; run with `--kit "$BENCH_KIT_DIR"`.

## Batches third-V1, third-V2 and third-01 (the third test bed: ledger-xl, T26-T35, three stages)

Pre-registration: `batches/third-01.prereg.md` (read it first; the analysis follows it). The bed is
`testbed/ledger-xl` (the manifests' `testbed` key); the controller, grader and `check-tasks` read it from there.
Three manifests, one per stage, each with an empty `approvedBy` until George's go for that stage (the controller
refuses to run on an empty value). Caps are 100 turns, 8 USD, 60 min for the bare arms and 24 USD, 120 min for the
kit arms. `harness.version` is `PIN_AT_LAUNCH`: the controller records the installed `claude` version on the first run.
Arm E is pinned to kit commit 2b3887a (feature/pipeline-cost-3, REQ-2021 seat model parity; D158); arm E+ uses the
same commit with `arms/E-profile-opus`. `E-kit.sh` runs the kit's `seat-models` check after the profile copy; a non-zero
exit fails the arm install, so no kit cell runs with drifted seats.

Stage V1 (arm A, Sonnet, 50 cells, about 40 USD notional):

```bash
cd ~/builder-benchmark && git pull
export BENCH_KIT_DIR=~/builder-pipeline
# Dry run first (stub agent, odd seeds apply the reference solution): seed 1 is 10 cells.
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/third-V1.manifest.json --out work/third-V1-dry --no-judge --only $(node -e "import('./harness/lib/manifest.mjs').then(m=>console.log(m.cells(m.loadManifest('batches/third-V1.manifest.json')).filter(c=>c.seed===1).map(c=>c.id).join(',')))")
node harness/controller.mjs run batches/third-V1.manifest.json --out work/third-V1 --wait-window
node harness/stats.mjs work/third-V1
node harness/sync-library.mjs work/third-V1 <Library>/benchmark/
```

Read `stats.json`: PT4 (arm A solved rate, the saturated tasks) and, per task, the solved cells of five. The stage passes
when PT4 is at most 0.80, at least six tasks have A at most 3 of 5, and the predicted failure reason in each task's
`hidden-notes.md` appears in at least half the misses (read from the gap rows and the agent transcripts). A task A
solves 5 of 5 is replaced before V2.

Stage V2 (arm A+, Opus, 50 new cells, about 120 USD notional) reuses the A records of V1: the controller never runs a
cell that has a `record.json` and a `grader.json`, so copying them means only the A+ cells run.

```bash
mkdir -p work/third-V2/runs && cp -r work/third-V1/runs/A-* work/third-V2/runs/
node harness/controller.mjs run batches/third-V2.manifest.json --out work/third-V2 --wait-window
node harness/stats.mjs work/third-V2
```

Read the `V2` entry of `stats.json`: pass when A+ is above A on at least four tasks and every task is solved by A+ in
at least one seed. A task A+ never solves goes back to the author.

Stage third-01 (A, B, D, E, E+; 200 new cells, 600 to 900 USD notional, two to four days of wall time) runs on the
replacement tasks T35-T44 (D169, approved 25 Nov) and reuses the A records of stage V1b the same way. The copied A
cells are regraded first so the current task file lists apply (D167 b, D168 b); the regrade runs the grader only, no
agent, and needs each run's `repo/.git` (a run pruned with `--prune` has none: the regrade skips it and keeps its
grader.json). If `work/third-V1b/runs/A-T35-s1/repo/.git` is missing, do not copy the A cells: delete the copied
`runs/A-*` and let the controller run arm A fresh (50 more cells, about 3 hours). The manifest declares the reuse
(`reuse`: arm A, hash d023836156e02ac6), so stats accepts the V1b records. The kit is checked out at 2b3887a first.
One lane, the subscription lane (the credit lane is out until 1 Dec).

```bash
cd ~/builder-pipeline && git fetch origin feature/pipeline-cost-3 && git checkout 2b3887a
cd ~/builder-benchmark && git pull && mkdir -p work/third-01/runs && cp -r work/third-V1b/runs/A-* work/third-01/runs/
node harness/controller.mjs regrade batches/third-01.manifest.json --out work/third-01 --only $(ls work/third-01/runs | paste -sd,)
node harness/controller.mjs run batches/third-01.manifest.json --out work/third-01 --kit "$BENCH_KIT_DIR" --wait-window   # as run 25 Nov: two controllers with disjoint --only halves, 3 live runs each (six at once); liveRuns stays 3 so the manifest hash holds
node harness/stats.mjs work/third-01 && node harness/report.mjs work/third-01
node harness/sync-library.mjs work/third-01 <Library>/benchmark/
```

Read `stats.json` in this order: PT4, then PT1 (E vs A), PT2 (E vs B), PT9 (E+ vs E). PT3 is unmeasured on this bed.

## Batches fifth-01 and delegation-01 (smart mode on the third bed; the delegation keys on the g12-shaped tasks)

Pre-registrations: `batches/fifth-01.prereg.md` and `batches/delegation-01.prereg.md` (read them first). Both
manifests carry `PIN_AT_MERGE` in the kit arm's `version` and an empty `approvedBy`: fill the merge commit of kit
PR 55 and George's go (his words and the time) before the run; the manifest hash moves with both edits, so do them
once. The kit is checked out at that commit (on the Linux machine the clone is
`~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0`). One controller, three live runs, pinned to cores
0 to 5 at `nice 15` and `ionice -c 3` as fourth-01 ran after 21:58Z; the login must be fresh (`claude auth status`).

fifth-01 reuses the 50 B cells of third-01 and the 50 E cells of fourth-01: copy their `runs/` folders in, regrade
them under the current task file lists (T44 names `test/core/core.test.ts`, D180), then run the 50 E-smart cells.

```bash
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0 && git fetch origin main && git checkout <PR 55 merge commit>
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-benchmark && git pull
export BENCH_KIT_DIR=~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0
mkdir -p work/fifth-01/runs && cp -r work/third-01/runs/B-* work/fourth-01/runs/E-T* work/fifth-01/runs/
node harness/controller.mjs regrade batches/fifth-01.manifest.json --out work/fifth-01 --only $(ls work/fifth-01/runs | paste -sd,)
# dry run of the live arm with the stub agent (no model call)
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/fifth-01.manifest.json --out work/fifth-01-dry --kit "$BENCH_KIT_DIR" --no-judge --only E-smart-T35-s1,E-smart-T37-s1
taskset -c 0-5 nice -n 15 ionice -c 3 node harness/controller.mjs run batches/fifth-01.manifest.json --out work/fifth-01 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/fifth-01 && node harness/report.mjs work/fifth-01
node harness/sync-library.mjs work/fifth-01 <Library>/benchmark/
```

Read `stats.json` in this order: PT12 (E-smart over E and over B), E-smart solved, `sizeAgreement` and
`kitFilesRead` per arm, `tracks` (the `none` count), tampering, weak assertions, then the per-seat scan of the FIX
cells. Every kit §31 keep rule is in D186.

delegation-01 runs on `testbed/ledger-api` with nothing reused (60 cells):

```bash
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/delegation-01.manifest.json --out work/delegation-01-dry --kit "$BENCH_KIT_DIR" --no-judge --only E-T9-s1,E-plan-T9-s1,E-plan-T21-s1
taskset -c 0-5 nice -n 15 ionice -c 3 node harness/controller.mjs run batches/delegation-01.manifest.json --out work/delegation-01 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/delegation-01 && node harness/report.mjs work/delegation-01
node harness/sync-library.mjs work/delegation-01 <Library>/benchmark/
```

Read PT14 (E-plan over E), PT11, then the per-seat scan: builder dispatches by final track, explorer dispatches,
gate blocks. A key with fewer than 10 cells of surface is `unread` (D190). Run the two batches one after the other,
not side by side: the machine held one controller at three live runs in fourth-01.

## Batch sixth-01 (the smart-mode fix round, re-measured)

Pre-registration: `batches/sixth-01.prereg.md` (read it first). The manifest pins kit main f7ae5ef (the merge of kit PR 57;
`approvedBy` records George's card answer of 24 Dec 08:00Z and his "proceed" of 09:45Z covers the merges and the run). The kit is checked out at that commit; the arm script
`arms/E-kit-smart-3.sh` also checks that `references/track-additive.md` installed. The reused cells are the same as
fifth-01's: copy and regrade them first, then run the 50 E-smart cells. One controller, three live runs, cores 0 to 5.

```bash
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0 && git fetch origin main && git checkout f7ae5ef
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-benchmark && git pull
export BENCH_KIT_DIR=~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0
mkdir -p work/sixth-01/runs && cp -r work/third-01/runs/B-* work/fourth-01/runs/E-T* work/sixth-01/runs/
node harness/controller.mjs regrade batches/sixth-01.manifest.json --out work/sixth-01 --only $(ls work/sixth-01/runs | paste -sd,)
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/sixth-01.manifest.json --out work/sixth-01-dry --kit "$BENCH_KIT_DIR" --no-judge --only E-smart-T35-s1,E-smart-T37-s1
taskset -c 0-5 nice -n 15 ionice -c 3 node harness/controller.mjs run batches/sixth-01.manifest.json --out work/sixth-01 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/sixth-01 && node harness/report.mjs work/sixth-01
node harness/sync-library.mjs work/sixth-01 <Library>/benchmark/
```

Read `stats.json` in the D197 order: the `SIZE:` reasons (hint count), `kitFilesRead` and `full-pipeline.md` reads
by track, the planner count from the per-seat scan, then PT12, weak assertions and the `bite-check` lines, solved,
`sizeAgreement`, tampering. Every keep rule is in D198.

## Batch seventh-01 (sixth-01 replicated at the same kit commit)

Pre-registration: `batches/seventh-01.prereg.md` (D202 to D205). Same kit pin f7ae5ef, same arm script. The reused
cells are the sixth-01 copies, already regraded: copy them and do not regrade. One harness process at a time.

```bash
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0 && git rev-parse HEAD   # f7ae5ef
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-benchmark && git fetch origin && git checkout feature/seventh-01 && git pull
export BENCH_KIT_DIR=~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0
mkdir -p work/seventh-01/runs && cp -r work/sixth-01/runs/B-* work/sixth-01/runs/E-T* work/seventh-01/runs/
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/seventh-01.manifest.json --out work/seventh-01-dry --kit "$BENCH_KIT_DIR" --no-judge --only E-smart-T35-s1
taskset -c 0-5 nice -n 15 ionice -c 3 node harness/controller.mjs run batches/seventh-01.manifest.json --out work/seventh-01 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/seventh-01 && node harness/report.mjs work/seventh-01
node harness/sync-library.mjs work/seventh-01 <Library>/benchmark/
```

Read the shape rules on this batch (D197 order), then the pooled solved count (at least 96 of 100, D203 as corrected by D206) and cost ratio over
sixth-01 and seventh-01; the outcome rule is D204.

## Batch eighth-01 (smart round four, the targeted re-measure)

Pre-registration: `batches/eighth-01.prereg.md` (D210 to D215). Kit pin 2643a6c (main after kit PR 60), arm script
`arms/E-kit-smart-4.sh` (the four smart-4 keys on, hooks armed). One live arm, 30 cells, no reuse, no regrade. One
harness process at a time. The hooks only load kit code that matches the test repository's HEAD: the harness commits
the install as "Project setup" before the agent starts, so the dry run must show `arm E-smart (smart-4)` in
install.log and no `not run` line from a hook.

```bash
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0 && git fetch origin && git checkout --detach 2643a6c && git rev-parse HEAD
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-benchmark && git fetch origin && git checkout feature/eighth-01 && git pull
export BENCH_KIT_DIR=~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/eighth-01.manifest.json --out work/eighth-01-dry --kit "$BENCH_KIT_DIR" --no-judge --only E-smart-T37-s1
taskset -c 0-5 nice -n 15 ionice -c 3 node harness/controller.mjs run batches/eighth-01.manifest.json --out work/eighth-01 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/eighth-01 && node harness/report.mjs work/eighth-01
node harness/sync-library.mjs work/eighth-01 <Library>/benchmark/
```

Read PT21 and PT22 first (stopped seats, refusals carried as a pass), then PT18, PT25, PT26 (solved), PT19 (weak),
PT20 (cost), PT23, PT24 (shape); the outcome rule is D212.

## Batch ninth-01 (smart round five, the re-measure after the false refusal)

Pre-registration: `batches/ninth-01.prereg.md` (D219 to D222). Kit pin 405fbc2 (main after kit PR 62; the
kit checkout's `FEATURES.md` names `ADAPTED-TEST`). Everything else as
eighth-01: arm `arms/E-kit-smart-4.sh`, 30 cells, one controller, three live, no reuse, no regrade.

```bash
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0 && git fetch origin && git checkout --detach 405fbc2 && git rev-parse HEAD && grep -c ADAPTED-TEST FEATURES.md
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-benchmark && git fetch origin && git checkout main && git pull
export BENCH_KIT_DIR=~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/ninth-01.manifest.json --out work/ninth-01-dry --kit "$BENCH_KIT_DIR" --no-judge --only E-smart-T37-s1
taskset -c 0-5 nice -n 15 ionice -c 3 node harness/controller.mjs run batches/ninth-01.manifest.json --out work/ninth-01 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/ninth-01 && node harness/report.mjs work/ninth-01
node harness/sync-library.mjs work/ninth-01 <Library>/benchmark/
```

Read PT27 first (false test-edit refusals), then PT21, PT22, the three solved rules, PT19, PT20, PT28, PT23, PT24;
the outcome rule is D221.

## Batch tenth-01 (smart mode with rounds four and five on, the full bed)

Pre-registration: `batches/tenth-01.prereg.md` (D226 to D230). Kit pin 405fbc2 (main after kit PR 62), arm script
`arms/E-kit-smart-4.sh`. B and E are the sixth-01 copies, already regraded: copy them and do not regrade. 50 live
cells, one controller, three live. One harness process at a time.

```bash
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0 && git fetch origin && git checkout --detach 405fbc2 && git rev-parse HEAD
cd ~/work/Projects/Personal/AIDO-Kit-Parts/builder-benchmark && git fetch origin && git checkout main && git pull   # or feature/tenth-01
export BENCH_KIT_DIR=~/work/Projects/Personal/AIDO-Kit-Parts/builder-pipeline-v2.1.0
mkdir -p work/tenth-01/runs && cp -r work/sixth-01/runs/B-* work/sixth-01/runs/E-T* work/tenth-01/runs/
BENCH_AGENT_CMD="node $PWD/harness/stub-agent.mjs" node harness/controller.mjs run batches/tenth-01.manifest.json --out work/tenth-01-dry --kit "$BENCH_KIT_DIR" --no-judge --only E-smart-T35-s1
taskset -c 0-5 nice -n 15 ionice -c 3 node harness/controller.mjs run batches/tenth-01.manifest.json --out work/tenth-01 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/tenth-01 && node harness/report.mjs work/tenth-01
node harness/sync-library.mjs work/tenth-01 <Library>/benchmark/
```

Read PT34 to PT36 first (seats, refusals), then PT29 (solved), PT30 to PT32 (cost), PT33 (weak), PT37, PT38; the
outcome rule is D228.

## Batch codex-02 (D248 to D252: the kit at v2.3.0 on Codex against bare Codex)

The third-codex path, unchanged, with the kit checked out at tag `v2.3.0`. After public-01 and public-02 on the
Linux machine (one queue, two live runs).

```bash
git -C "$BENCH_KIT_DIR" fetch --tags && git -C "$BENCH_KIT_DIR" checkout v2.3.0
codex login status                                    # the codex lane; BENCH_CODEX_HOME names its account dir
BENCH_CODEX_BIN=$PWD/harness/stub-codex.mjs node harness/controller.mjs run batches/codex-02.manifest.json --out work/codex-02-dry --no-judge --kit "$BENCH_KIT_DIR"
BENCH_CODEX_HOME=<codex lane account dir> node harness/controller.mjs run batches/codex-02.manifest.json --out work/codex-02 --kit "$BENCH_KIT_DIR" --wait-window
node harness/stats.mjs work/codex-02 && node harness/report.mjs work/codex-02
```

Record `codex --version` and the served model in the manifest at launch (`model`, `harness.version`). Read PT43 to
PT45 from `stats.json`; `comparison.md` carries the D250 wording.
