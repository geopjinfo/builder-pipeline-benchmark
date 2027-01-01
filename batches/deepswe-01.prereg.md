# Pre-registration: batch deepswe-01 (the kit against plain Claude Code on DeepSWE)

Written 1 Jan 2027, 10:00Z, before any cell of this batch has run. The analysis follows this document. A change to it
after the first cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: George's
approval of 28 Dec 2026, 08:19Z, for a hard public bed at 100 to 150 USD; his standing OK of 09:27Z; his "do all" of
1 Jan 2027, 09:27Z, to the open validation items (no bed where plain Claude Code fails, the assurance install not
re-measured since 2.4.0). Benchmark decision ids continue after eleventh-01 (D267).

## Why this batch

Every bed so far saturated. On the kit's own beds plain Claude Code solves 48 of 50. On SWE-Bench Pro V2 it resolved
25 of 27 (public-01), 22 of 26 on the maintainers' hard subset (public-03) and 191 of 200 in the failure screen
(public-04). A ceiling cannot show a solve-rate difference. DeepSWE v1.1 (Datacurve, 113 tasks) is built for this
question: every task is an original, never-merged feature request in an active repository, with a hand-written
verifier that tests behaviour through public interfaces. The maintainers' leaderboard (mini-swe-agent) reads Claude
Sonnet 5 at 54 percent, Claude Opus 5 at 74 percent and GPT-5.5 at 67 percent. Plain Claude Code on Sonnet 5.5 is
expected near 60 percent, under the 70 percent ceiling.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D268 | Bed: DeepSWE v1.1, `github.com/datacurve-ai/deep-swe` at commit `0b9fabbb63b9104d678fe965e1632f2dd9eaa2ea` (113 tasks; Harbor task format; images `public.ecr.aws/d3j8x8q7/swe-bench-202605:<ext_id>-v1.1`, pulled without login; task material Apache-2.0). Alternatives read and set aside: SWE-rebench (fresh issues, frontier 46 to 64 percent) needs the Harbor hub, which the cloud cannot reach and whose tasks are single-issue fixes; Terminal-Bench 2.1 is terminal tasks, not repository changes; SWE-Bench Pro V2 is saturated (public-01 to public-04). | Original tasks with behaviour verifiers are the kit's own shape (a brief with numbered expected outcomes) and the only public bed in reach where Sonnet-class agents read under 70 percent. |
| D269 | Sample: 15 tasks drawn with a seeded shuffle (seed 20270101) from the 74 tasks whose `language` is typescript, javascript or python, frozen in `batches/deepswe-01.tasks.json`; `harness/public/deepswe-draw.mjs --check` reproduces it. No task is replaced after the draw. Go and Rust tasks are out for the same reason as on the public beds: the arm files are written for Node and Python stacks. | 15 tasks times three arms times one seed is what 150 USD buys at the expected 2 to 4 USD per plain cell and 4 to 8 USD per kit cell; a seeded, filtered, frozen draw is the only honest way to pick 15 of 74. |
| D270 | Arms, all on `claude-sonnet-5-5`, one seed: B (`arms/deepswe/<language>/CLAUDE.md`, ten lines, the repository name filled from `task.toml`); E (kit tag `v2.5.0`, `unpack --tool claude-code --no-experimental --assurance`: the pipeline, the smart router, four hooks, Sonnet seats, the event channel on, with `arms/deepswe/<language>/PIPELINE_PROFILE.md` copied in and `seat-models --write`); E-plain (kit tag `v2.5.0`, `unpack --tool claude-code`: the plain default, the same profile copied over the blank one). The arm files are per language, not per repository: 15 tasks come from 13 repositories and a hand-written file per repository would be tuned to the sample. They name only what any repository of the language declares (package.json scripts, pytest) and say to read the repository's own configuration first. | Three arms answer the two open questions: does the pipeline solve more than plain Claude Code, and what does the assurance install cost after the slim-down; the plain install is read beside them because it is the default a user gets. |
| D271 | Runner and caps: Harbor (0.32.0 on the Linux machine), local Docker, two cells at a time, agent class `harness/harbor/builder_bench.py` with `--ak bed=deepswe`. Caps per cell: `maxTurns` 300; B and E-plain `maxBudgetUsd` 8 and 90 minutes (`--agent-timeout-multiplier 0.5` of the task's 10800 s); E `maxBudgetUsd` 16 and 120 minutes (0.67). Budget: the batch stops when the running list total passes 150 USD (a deviation of count, not of protocol); when the total after B and E passes 110 USD the E-plain job does not run. One dry cell of arm E on the first task runs first (job `dry-E`, about 3 to 8 USD, read for the install and excluded from every test). Order: B, then E, then E-plain. | The tasks are long-horizon (the maintainers allow three hours and Sonnet 5 took 268 steps under mini-swe-agent); 300 turns and 90 minutes give Claude Code room without open-ended spend. The order puts the bed-validity read and the primary comparison before the secondary arm. |
| D272 | Verdict: the task's own verifier, run by Harbor in a separate pristine container over the diff of the agent's commits past the base (`[[verifier.collect]]` in `task.toml`). There is no regrade step because the bed already grades a replayed patch. The task text asks the agent to work on a new branch and commit everything; an agent that leaves its work uncommitted fails the task under the bed's rule, for every arm alike. The agent class records the commit count and the uncommitted change count per cell (`agent/commits.txt`, `agent/uncommitted.txt`) and `summarize.mjs` reports them per arm. | The bed's grader is public and no arm can edit it; the commit rule is the bed's, stated and measured rather than patched over. |
| D273 | Planned tests and decision rules, read by `harness/public/summarize.mjs` from `keepRules` in the manifest. PT41 bed validity: B resolves at most 70 percent at seed 1 (10 of 15); over that the bed is saturated for this question, the report says so and no kit cell runs. PT39 resolved: the paired difference E minus B per task with a bootstrap 95 percent interval over the 15 tasks; a benefit is claimed only when the interval excludes 0. PT40 cost: the ratio E over B on the same tasks, list price from the transcripts; E reads `keep` on cost at most 1.5 times B (the assurance install is the high-assurance mode, not the default, so the bound is wider than the 1.3 of the default-install batches). PT43 (informative): E-plain minus B, paired, with its interval; no rule. PT42 secondary: cells with no commit, cells with changes left uncommitted, turns, tokens, errors, seats stopped and hand-backs from the kit transcripts. Outcome rule: PT39 excludes 0 in favour of E and PT40 met → kit EXPERIMENTS gains a row "DeepSWE: the assurance install solves more than plain Claude Code" with the figures, and the README evidence table gains the batch; PT39 includes 0 and PT40 met → "no measured solve-rate benefit on this bed, cost within bound", in those words; PT40 missed → the README states the cost ratio; PT39 excludes 0 against E → "loss", in that word. With 15 tasks the interval is wide: a difference under about 3 tasks reads "no evidence" by construction, and the report says so. | Written before the run so that the result, not the reader, decides what the README says. |
| D274 | Publication: `results/deepswe-01/` with `manifest.json`, `lane.txt`, `RUN.md`, `stats.json`, `comparison.md` and the job folders without `sessions/`, `*.jsonl` and `trajectory.json`, on a `feature/` branch of the working repository and mirrored to `geopjinfo/builder-pipeline-benchmark` within one day of the last cell, with the exact commands in `batches/deepswe-01.LAUNCH.md`. | A public result without a reproduction path reads as marketing. |

## Arms

| Arm | Install | Cells | Prompt |
|---|---|---|---|
| B | `arms/deepswe/<language>/CLAUDE.md` (ten lines, repository name filled) | 15 | the task's `instruction.md` as Harbor gives it |
| E | kit `v2.5.0`, `unpack --tool claude-code --no-experimental --assurance`, profile per language | 15 | the same text |
| E-plain | kit `v2.5.0`, `unpack --tool claude-code` (plain default), profile per language | 15 | the same text |

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT41 | Bed validity | B resolved of 15 at seed 1 | At most 10 → valid; over → saturated, no kit cells. |
| PT39 | Solved against B | Mean of (E resolved minus B resolved) per task, bootstrap 95 percent interval | Interval excludes 0 → benefit or loss; includes 0 → no evidence. |
| PT40 | Cost against B | Sum of E cost over sum of B cost on the same tasks, with a bootstrap interval | At most 1.5 → met. |
| PT43 | E-plain against B | Mean of (E-plain resolved minus B resolved) per task, with interval | Informative, no rule. |
| PT42 | Secondary | Per arm: no-commit cells, left-uncommitted cells, turns, tokens, errors; kit transcripts: seats stopped, hand-backs | Reported. |

## What this batch cannot say

One seed per arm: a cell's verdict carries its own run noise, and only the paired interval over 15 tasks is read.
One model, one harness version, one lane. Cost is list price from the transcripts; the subscription lane bills no
USD. The arm files are generic per language, so a kit reading here is a floor for a kit with a project-filled
profile, and the B reading is a floor for a developer's own conventions file. The bed's tasks are feature requests
with long specifications; a result here does not transfer to one-line bug fixes.

## Wording rules

As in public-01 (D240). Deviations go in `comparison.md`. Any task whose image fails to pull or whose verifier fails
to build for every arm is reported as an infrastructure error and dropped from the paired read, named.

## Status at launch (1 Jan 2027)

Prepared in the cloud; launched on the Linux machine from branch `feature/deepswe-bed` at 09:42Z while its PR
waited, under George's standing OK.

## Read (1 Jan 2027, 12:30Z, after the last cell)

No protocol deviation and no deviation of count: 45 cells ran, 32.18 USD at list of the 150 approved. The record
is `results/deepswe-01/` and the reading `results/deepswe-01/report.md`.

| Id | Decision | Reason |
|---|---|---|
| D275 | Outcome by D273: PT41 valid (B 5 of 15); PT39 E minus B -0.067 [-0.267, 0.133], no evidence; PT40 1.16 [1.11, 1.24], met; PT43 E-plain minus B +0.133 [-0.133, 0.400], no evidence. The kit ledgers say "no measured solve-rate benefit on this bed, cost within bound", in those words, and the README evidence table gains the batch. The eicrud task (0 of 14 new tests in every arm, a verifier setup hook that times out) stays in the record as the bed graded it, with the sensitivity stated; no regrade (D272). | The result, not the reader, decides the wording; the one defective task does not move a paired test. |
| D276 | Two harness fixes after the run, for the next batch, the records of this one left as run: the patch capture diffs the index against the bed's base commit when one is recorded (it diffed against HEAD, and the agents had committed, so `agent/model.patch` was empty in 44 of 45 cells; the verdict comes from the bed's own collect step and is unaffected); the B arm appends its lines under an existing CLAUDE.md and never writes through a link (optique's CLAUDE.md links to AGENTS.md, and the write replaced the repository's guidance in every arm's repository copy; all arms missed optique by one or two tests). | Both are secondary-reading defects found in the records; changing records after a read is not allowed, changing the harness for the next batch is. |
