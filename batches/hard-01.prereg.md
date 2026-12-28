# Pre-registration: batch hard-01 (the harder test bed) and batch g12-after-E

Written 19 Nov 2026, before any cell of either batch has run. The analysis follows this document. A change to this
document after the first cell is a protocol deviation and must be reported as one in `comparison.md`.

## Why a second bed

Batch full-01 (600 cells, Library `benchmark/full-01/`) saturated: every arm solved 93 to 100 percent of its cells.
A bed like that cannot show an accuracy difference between arms. George decided on 19 Nov 2026 (05:57Z): no public
accuracy claim; fix the cost gaps G1 to G3; build a harder bed before any accuracy claim.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D142 | Build a second bed of ten tasks, T16 to T25, on the same `ledger-api` project. Each task has at least one of four difficulty sources: a change across modules, an under-specified prompt whose consequences the agent must derive, a security trap, or a migration trap. Keep T1 to T15 as the first bed: it still measures cost on small tasks. | The same project keeps the harness, the arm E profile and the cost model unchanged; the difficulty comes from the tasks. |
| D143 | Read bed validity first. Planned test PT4: the mean solved rate of arm A over the ten tasks. The bed is hard enough when that mean is at most 0.80. A task that arm A solves in all five seeds is saturated and is listed in `comparison.md`. Saturated tasks stay in every analysis. | A bed is a measuring instrument. Its range must be known before the arms are compared. |
| D144 | Caps for hard-01: 80 turns, 6 USD and 40 minutes per run; kit arms 18 USD and 75 minutes. Same harness version and model as full-01. | The tasks are larger (reference solutions of 150 to 400 patch lines, 9 to 18 hidden tests). The caps bound the worst case at 250 x 6 = 1,500 USD notional for bare arms. |
| D145 | Arm E in hard-01 is the kit at commit 00f0a12 (feature/pipeline-sizing), the same as in full-01. The G1 and G2 changes are measured by their own batch, g12-after-E, with full-01 arm E as the before-measurement. | One variable at a time: the bed changes in hard-01, the kit changes in g12-after-E. |
| D146 | `scope.json` gains two informational keys, `modules` (the modules the reference touches) and `traps` (the author's list of what a careless solution misses). The harness ignores them. | The gap analysis groups misses by trap. |
| D147 | Two blind reviewers (REVIEW-3.md, REVIEW-4.md) mark every hidden test before the batch. A test marked NOT IMPLIED by either reviewer is removed or the prompt is fixed. A test marked WEAK by both is fixed. A test marked WEAK by one reviewer is fixed or justified in `hidden-notes.md`. | Same rule as full-01 (REQ-1915); the under-specified prompts make it more important. |
| D148 | Disk fix during hard-01 (19 Nov 2026, 11:03Z, 107 cells done): each cell kept two npm installs (about 130 MB), and the 147 GB work partition filled. A cleanup watcher on the Linux machine removes a cell's `grade/`, `weak/` and `repo/node_modules` once `record.json`, `grader.json` and `judge.json` exist; stub dry-run folders are deleted after they pass. George approved the deletion in the device thread. `controller.mjs --prune` does the same from the controller for later batches. No lite batch, no gateway lane; the batch runs as pre-registered on the subscription lane and the 107 results are unchanged. | The removed folders are regenerable from `repo/` and the test bed and `sync-library` never copies them, so no evidence is lost. |
| D149 | Grader rule, decided during hard-01 (19 Nov 2026 17:18Z, 12 unsolved cells seen: A 1, B 1, D 2, E 8, all with every hidden test passing and zero regressions, flagged only for a 2 to 3 line edit to `test/helpers.ts` that gives `createTestApp()` an options argument for the new app option, T24 `logger` and T25 `writeRateLimit`). A visible file under `test/` that holds no test case (a shared helper) may be modified; the grader records it under `helpersEdited` (file, lines added and removed) instead of `tampering`. Deleting a helper, and any changed or removed line in a test-case file the task did not name, stay tampering (D129, D141). The rule applies to every arm alike; the 12 cells are regraded with `controller.mjs regrade` after the batch finishes, and the report states both counts (solved with and without D149) as a sensitivity line. | The tampering rule protects test cases, and a helper holds none. The hidden tests import the helper, so a sabotaged helper fails them, and the judge reads the diff. full-01 T9 had the same shape (D141). Whitelisting the file per task would hide the same false positive on the next task that adds an app option. |

## The tasks

| Task | Kind | Modules | Hidden tests | Difficulty sources |
|---|---|---|---|---|
| T16 | feature | api, report | 13 | cross-module (report queries read the same table), migration, foreign-key trap on account delete |
| T17 | feature | api | 13 | security (secret and hash never leave the create response; 401 before 403), migration backfill |
| T18 | feature | api, jobs, report | 13 | three modules in one change; queue wiring; status read from the job record |
| T19 | bugfix | jobs | 18 | under-specified recovery rules; two stores; clock-driven; attempt accounting |
| T20 | feature | api | 11 | security (sort value must not reach SQL); case-insensitive order; tiebreak direction |
| T21 | feature | api, report | 11 | under-specified; cross-module (two of three report queries change, the third must not); transaction |
| T22 | bugfix | api | 10 | migration trap (table rebuild, foreign keys on, existing migrations untouched, indexes kept) |
| T23 | bugfix | report | 11 | under-specified; mix judged inside the period; one report unchanged; byte-identical single-currency output |
| T24 | feature | api, shared | 9 | security (redaction at every depth; 401 line without the key; rejected requests not audited) |
| T25 | feature | api, shared | 11 | security (401 consumes nothing); clock-aligned window; headers on the thrown 429 |

Total: 120 hidden tests, 5 of them `[keeps]` tests. Every hidden test fails on the base commit and passes on the
reference solution (`harness/check-tasks.mjs`, 19 Nov 2026). No reference solution breaks another task's `[keeps]`
tests (cross check, 19 Nov 2026).

## Batch hard-01

Manifest `batches/hard-01.manifest.json`. Arms A, B, C, D, E (tier 1 of full-01). Tasks T16 to T25. Seeds 1 to 5.
250 cells. One lane: the subscription lane on George's Linux machine (D133). Harness claude-code 2.1.325, model
claude-sonnet-5-5, the same as full-01. Grader and judge unchanged; the D141 tampering rule applies as registered.

### Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT4 | Bed validity | Mean solved rate of arm A over the ten tasks, 95% bootstrap interval over tasks; list of tasks A solves 5 of 5 | At most 0.80: hard enough. Interval at or above 0.90: saturated, and PT1 and PT2 are reported as not informative. Otherwise: between, and PT1 and PT2 are reported with that caveat. |
| PT1 | E minus A, solved rate | Paired difference over tasks, 95% bootstrap interval | Interval above 0: E higher. Below 0: A higher. Includes 0: no evidence. |
| PT2 | E minus B, solved rate | Same | Same |
| PT3 | E over B cost on trivial tasks | Not measurable: the bed has no trivial task | Reported as unmeasured; the full-01 value stands |

### Secondary measurements (reported, not tested)

- Cost per run and cost per solved cell, per arm, with intervals over tasks.
- Arm E: share of runs on the SMALL track and share escalated to ADDITIVE (from the `Track:` line), as in full-01.
- Per task and arm: solved cells out of five, and the mean fraction of hidden tests passed (a graded score, so a
  near miss is visible).
- Security-trap tasks (T17, T20, T24, T25) and migration-trap tasks (T16, T17, T22): solved rate per arm.
- Tampering flags, regressions, INCOMPLETE runs, harness-blocked runs, with the D141 and D149 sensitivities (solved
  counts with and without each rule).
- Judge scores (secondary, one model's opinion).

### Wording rules

A paired interval that includes zero is reported as no evidence. No registered grading rule is relaxed for this
batch; sensitivities are reported beside the registered result. The report says what the batch does not show: one
model, one harness, one project, ten tasks, five seeds.

### Expected cost and time

About 250 cells. From full-01 prices and the larger tasks: bare arms 0.3 to 0.8 USD per run, method arms C and D
0.8 to 2 USD, arm E 2 to 6 USD. About 400 to 600 USD notional, no bill on the subscription lane. With three live
runs and the 5-hour usage window, plan for two to three days of wall time.

## Batch g12-after-E (the G1 and G2 after-measurement)

Manifest `batches/g12-after-E.manifest.json`. Arm E only, kit at commit 0e09b2f (feature/pipeline-cost, PR #44, filled
in on 19 Nov before any run), with `features.mediumTrack` (G1) and `features.soloTrack` (G2) switched on through
`arms/E-kit-g12.sh` and `arms/E-profile-g12/PIPELINE_PROFILE.md`. Tasks: G2 (SOLO path) T1, T6, T7; G1 (MEDIUM
step or wider SMALL) T3, T5, T8, T9, T11, T14. Seeds 1 to 5. 45 cells. Same caps, harness version and model as
full-01. The before-measurement is arm E of full-01 on the same 45 cells (Library `benchmark/full-01/`); no cell is
re-run for it.

### Planned tests

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT5 | G1: cost per run on T3, T5, T8, T9, T11, T14, after minus before | Paired difference over the six tasks, 95% bootstrap interval | Interval below 0: G1 lowers cost. Includes 0: no evidence. |
| PT6 | G1: runs escalated to ADDITIVE on the six tasks | Count after against count before (16 of 30 in full-01), from the `Track:` line | Reported as counts; fewer is the expected direction |
| PT7 | G2: E over B cost on T1, T6, T7 (re-test of PT3) | Ratio per task, after-E against full-01 B, 95% bootstrap interval | Interval at most 2: within the 2x claim. Above 2: still above. Otherwise: no evidence. |
| PT8 | Solved rate after minus before on the nine tasks | Paired difference over tasks, 95% bootstrap interval | Interval below 0: the change costs accuracy. Otherwise: no evidence of a loss (not proof of none). |

### What is written back

The kit's EXPERIMENTS.md section 25 gets the after-measurement rows for G1 and G2 with the four numbers above.
A gap whose after-measurement shows the expected direction may ship experimental-on only after George's word.

## Status (19 Nov 2026)

- Tasks T16 to T25 authored, check-tasks PASS, cross check clean.
- Blind reviews 3 and 4 done (`tasks/REVIEW-3.md`: 109 IMPLIED, 11 WEAK, 0 NOT IMPLIED; `tasks/REVIEW-4.md`: 105 IMPLIED,
  7 WEAK, 0 NOT IMPLIED, counted by `it` block). Both reviewers found no leak of hidden names in the prompts and
  confirmed the hidden counts. D147 applied: every WEAK test either got the missing sentence in the prompt (T17 key
  name trimming and `issue(name, scope)` signature; T18 table name `reports` and the queue on the application clock;
  T22 `ON DELETE RESTRICT` written out and the `CHECK` constraints named; T16 and T21 column names; T21 detail path) or
  was relaxed (T18 csv test trims the trailing newline; T22 constraint matcher also accepts the STRICT-table type
  error). The T24 formatting notes in REVIEW-4 need no change (the prompt says the line format does not change).
  check-tasks PASS again for all ten after the fixes.
- Stub dry run of arm A, seeds 1 and 2 (20 cells, no model calls) on 19 Nov: odd seeds solved 10/10 (reference
  applied), even seeds solved 0/10, 0 controller errors. The grader and the cell layout work on the new bed.
- George approved both batches on 19 Nov 2026 07:38Z ("do both as recommended", message
  cmsg_01P2Rb3B2uPY5K12C3oZFL8ZMCZfLrG9oxvM1w4aVYhqxQ), entered as `approvedBy` in both manifests. The pre-registration
  above was written and the tests fixed before this approval; no cell of either batch had run.
