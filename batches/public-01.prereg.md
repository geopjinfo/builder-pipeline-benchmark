# Pre-registration: batch public-01 (the kit against plain Claude Code on a hard public bed)

Written 28 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: George's answers of
28 Dec 2026, 08:19Z ("1 - do it", "2 - yes") to the evidence plan of the peer survey (project document "Peer pipeline
systems survey, December 2026", section 8.3, items 1 to 4), and his card answer of 08:30Z ("Fresh public copy, no
history"). Benchmark decision ids continue the sequence; PR 18 (tenth-01 read) holds D231 to D233, so this batch
starts at D234.

## Why a public bed

Every bed so far is the kit's own (ledger-api, ledger-xl). Each one saturated: on the third bed the plain arm solves
48 of 50 and the kit 50 of 50. A ceiling cannot show a solve-rate benefit, and a bed nobody else can run cannot be
checked. The December 2026 studies (HarnessTax, arXiv 2612.05657; MiniMax Code, arXiv 2612.13801) report a harness
benefit only on hard tasks. This batch runs the kit and the plain control on a public task set where plain Claude
Code solves well under 70 percent, with public tasks, public images and a public grader, so that an outside person
can repeat it.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D234 | Bed: SWE-Bench Pro V2, the public set (HuggingFace `ScaleAI/SWE-bench_Pro`, config `v2`, 642 tasks over 11 repositories; images `ghcr.io/scaleapi/swe-bench_pro-v2:<instance_id>`, pulled without login; reference patches resolve 642 of 642 per the maintainers' README). Terminal-Bench 2.0 was the alternative; its tasks are terminal tasks, not repository changes with tests, so the kit's pipeline has no natural shape there. | A repository task with hidden tests is the kit's own shape; the images and grader are public and the top public score is below 90 percent, so the bed is not saturated. |
| D235 | Task sample: 30 instances drawn with a seeded shuffle (seed 20261228) from the V2 set after two filters, applied before the draw and recorded in `batches/public-01.tasks.json`: (a) language TypeScript, JavaScript or Python, the languages the kit's track sizer and the plain arm's CLAUDE.md cover; (b) the task's reference patch touches at most 12 files, so a cell fits the caps of D238. The sample is frozen before the first cell; no task is replaced after the draw. | A random, filtered, frozen sample is the only honest way to pick 30 of 642; the filters keep the cells runnable on the machine and inside the budget. |
| D236 | Arms: B (`arms/B-plain.sh`: a 10-line CLAUDE.md with the repository's conventions, written once per repository from its README, the same file for every task of that repository) and E (`arms/E-kit.sh` at the kit's v2.2.1 tag, the default install, `unpack --tool claude-code --no-experimental`, with the profile filled once per repository by the kit's DISCOVERY step and copied into every cell of that repository; the adoption cost is recorded in the manifest, not in a cell). No other arm. | Two arms answer the one question; a second kit variant would halve the cells per arm. |
| D237 | Runner: Harbor (`harbor run`, the Terminal-Bench maintainers' framework), local Docker on the Linux machine, `--n-concurrent 2` (the 16 GB machine was OOM-killed at three cells on 26 Dec). Arm B uses Harbor's built-in `claude-code` agent with the CLAUDE.md written into the repository before the agent starts. Arm E uses a Harbor agent class `claude-code-kit` added under `harness/harbor/` in this repository: it copies the kit tag into the container, runs the install of D236, then starts `claude -p` with the same prompt text as B. Harbor's own grader (the task's FAIL_TO_PASS and PASS_TO_PASS tests inside the image) decides `resolved`. The kit's bite, test-edit and tampering checks run on the final diff by `harness/lib/grader.mjs` as secondary readings, not as the resolve verdict. | Harbor is the public runner HarnessTax used, so the plain-arm figure is comparable to published work; the resolve verdict stays the bed's own grader, which no arm can edit. |
| D238 | Model `claude-sonnet-5-5` for both arms, the model of every batch so far; seeds 1 and 2; 30 tasks times 2 arms times 2 seeds = 120 cells. Caps per cell: `maxTurns` 150, `maxBudgetUsd` 6 (kit 12), `maxMinutes` 60 (kit 90). Budget: about 100 to 150 USD list, from HarnessTax's per-task Claude Code cost on SWE-bench Lite and the kit's 1.24 ratio on the third bed; the controller stops the batch when the running list total passes 150 USD and reports the cells done, as a deviation of count, not of protocol. A third seed runs only if the total after two seeds is under 100 USD. | Two seeds are the floor for a paired read; the budget is George's figure of 28 Dec. |
| D239 | Second model and second harness: a stage 2, not this batch. If stage 1 ends under 100 USD, stage 2 runs seed 1 of the same 30 tasks on both arms with `claude-opus-5-6` with caps doubled, about 60 to 90 USD, and asks George first. Antigravity waits for a Harbor agent that exists for it. | The 100 to 150 USD approval covers one model; the second model is the next approval. |
| D240 | Planned tests and decision rules, read by `harness/stats.mjs` from `keepRules` in the manifest. PT39 resolved: count per arm over 60 cells; the paired difference E minus B per task with a bootstrap 95 percent interval over the 30 tasks; a benefit is claimed only when the interval excludes 0. PT40 cost: mean USD per cell per arm, list price from the transcripts, and the ratio E over B on the same cells; the kit reads `keep` on cost at most 1.3 times B. PT41 bed validity: B resolves at most 70 percent (21 of 30 at seed 1); over that the bed is saturated for this question and the report says so before any kit reading. PT42 secondary: weak assertions, tampering, `Track:` present, seats stopped, hand-backs, turns and tool calls per cell. Outcome rule: PT39 interval excludes 0 in favour of E and PT40 met → kit EXPERIMENTS gains a section 32 "public bed" with `keep` for the default install on hard tasks; PT39 interval includes 0 and PT40 met → "no measured solve-rate benefit on this bed, cost within bound", which the README states in those words; PT40 missed → the README states the cost ratio and the version-3 plan's cost items come first. | Written before the run so that the result, not the reader, decides what the README says. |
| D241 | Publication: the sample list, manifest, arm scripts, Harbor agent class, raw records and the report are pushed to the public copy `geopjinfo/builder-pipeline-benchmark` under `results/public-01/` within one day of the last cell, with a `REPRODUCE.md` that gives the exact commands, the kit tag, the Harbor version and the image digests. One outside replication is invited in the report; a replication that lands is recorded in kit EXPERIMENTS §32 with the person's name and date. | A public result without a reproduction path reads as marketing. |
| D242 | Build before launch, in this order, each a PR on the working repository: (1) `batches/public-01.tasks.json` from the seeded draw, with a script `harness/public/draw.mjs` that reproduces it; (2) the Harbor agent class and the per-repository CLAUDE.md and profile files; (3) a dry run of one cell per arm on one task with `BENCH_NO_JUDGE`, read by George's device thread before the batch; (4) the manifest `batches/public-01.manifest.json` with `approvedBy` quoting George's 08:19Z answers. The run itself is device work on the Linux machine. | The harness has no public-bed path today; the dry run finds the gaps before the budget is spent. |

## Arms

| Arm | Install | Cells | Prompt |
|---|---|---|---|
| B | `arms/B-plain.sh` (10-line CLAUDE.md per repository) | 60 | the task's problem statement as Harbor gives it |
| E | `arms/E-kit.sh` at kit tag v2.2.1 (default install, profile per repository) | 60 | the same text |

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT41 | Bed validity | B resolved at seed 1, count of 30 | At most 21 → valid; over → saturated, say so first. |
| PT39 | Resolved | Count per arm of 60; paired difference per task, bootstrap 95 percent interval over 30 tasks | Interval excludes 0 → a benefit or a loss is claimed; includes 0 → none. |
| PT40 | Cost | Mean USD per cell; ratio E over B on the same cells | At most 1.3 → met. |
| PT42 | Secondary | Weak, tampering, `Track:`, seats stopped, hand-backs, turns, tool calls | Reported, no rule. |

## What this batch cannot say

Thirty tasks at two seeds give a wide interval; a difference under about 10 points will read as "none". One model,
one harness. The kit's spec stage and ratification are not exercised, because SWE-Bench Pro gives a problem
statement, not a brief with requirement ids. The hidden tests of the kit's own beds are now public, so later runs on
those beds carry a contamination caveat.

## Wording rules

As in third-01. Deviations go in `comparison.md`.

## Amendments before the first cell (28 Dec 2026, 09:30 to 10:30Z)

No cell has run, so these are not deviations. They record what the build of D242 changed.

| Id | Amendment | Reason |
|---|---|---|
| D236 | The kit profile of each repository is written by hand from the repository's README and the verifier's test commands (`arms/public/<slug>/PIPELINE_PROFILE.md`), not by the kit's DISCOVERY step. One file per repository, the same for every cell of it; the §16 block validates with `cli.js features` at v2.2.1. | DISCOVERY costs a model run per repository and needs the repository on a machine with a model; a hand-written profile is what an adopting developer with the README would write, and it is readable before the run. |
| D237 | The resolve verdict is the regrade (`patch_replay:PatchReplayAgent` on `agent/model.patch`, a pristine image, the unchanged verifier), as the SWE-Bench Pro locked protocol requires; the in-sandbox verdict is published beside it. `model.patch` leaves out the files the arm installed (CLAUDE.md, the kit's files, the profile) and the kit's ledgers; `full.patch` keeps them for the secondary readings. Arm E installs Node 22 from a nodejs.org tarball on images without Node 18 (the Python repositories). | The agent's sandbox can be edited by the agent; the regrade cannot. The kit is a Node CLI and three of the seven repositories ship no Node. |
| D238 | The time caps are Harbor's `--agent-timeout-multiplier` on the task's 50-minute budget: 1.2 for B (60 minutes), 1.8 for E (90 minutes). The budget caps are Claude Code's `--max-budget-usd`, 6 and 12. | Harbor has no per-cell minute flag; the multiplier is the equivalent. |
| D242 | Steps 1, 2 and 4 are built in the cloud on 28 Dec (`harness/public/draw.mjs`, `batches/public-01.tasks.json`, `harness/harbor/builder_bench.py`, `arms/public/`, `batches/public-01.manifest.json`, `batches/public-01.LAUNCH.md`, `harness/public/summarize.mjs`). The install of each profile was dry-run in the cloud with kit v2.2.1 (unpack, seat models, features, prefix 8,986 bytes), without a model. Step 3, one cell per arm with a model inside the task image, runs on George's machine first; the batch starts only when its four checks in `public-01.LAUNCH.md` §4 pass. | The cloud has no Docker and no model credential; the dry run is the first step that needs both. |

## Status (28 Dec 2026)

Pre-registered and built. The sample is frozen (30 tasks over 7 repositories: qutebrowser 9, ansible 6, NodeBB 4,
openlibrary 4, element-web 3, Proton web clients 3, tutanota 1; 373 eligible of 642). Nothing has run. Next: the
dry run of `public-01.LAUNCH.md` §4 on George's machine, then the batch (§5), the regrade (§6) and the publication.
