# Pre-registration: batch seventh-01 (the smart-mode fix round, replicated)

Written 24 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: the sixth-01 read
(`batches/sixth-01.prereg.md` D200, D201; kit `EXPERIMENTS.md` §31, kit D200) and George's answer of 24 Dec 2026
22:04Z on the decision card "Remove the smart router and flag, or keep the flag as an experimental option?": "One
more 50-cell run" (about 70 USD). Benchmark decision ids continue the benchmark's own sequence (sixth-01 ends at
D201).

## Why a seventh batch

sixth-01 read the fixed smart arm (kit f7ae5ef) at 47 of 50 and 0.89 USD per run: every cost and shape rule met
(0.85 times E with the interval inside, weak 0.88, planner 0, `full-pipeline.md` 0), the solved rule (at least 49)
missed by two cells, both on T37's hidden viewer-refusal test, plus one T42 cell with three visible regressions. The
pre-registered rule removes the router and the flag on a solved miss. George chose a replicate before that step.
One batch of 50 reads the solved rate with a wide interval (47 of 50 is 0.94 [0.86, 1.00]); a second 50 at the same
commit halves it. The rule is read once, on the pooled 100 cells, and that reading is final for this bed.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D202 | Arms as sixth-01 (D195): B and E are the sixth-01 copies, already regraded under the current file lists, copied again and not regraded; E-smart is `arms/E-kit-smart-3.sh` at kit f7ae5ef, the same commit as sixth-01, same tasks T35 to T44 and seeds 1 to 5, same caps, model, lane and `liveRuns`. 50 live cells, 150 with the reused arms. | A replicate reads the same arm twice; any kit change would make it a new arm. The regrade is done: the sixth-01 copies carry it. |
| D203 | Reading: the solved rule and the cost rules are read on the pooled 100 E-smart cells of sixth-01 and seventh-01 (hash `bea6df4e41ca7189` and this manifest), each cell once: solved at least 96 of 100 (sixth-01 holds 47, so seventh-01 needs 49 or more: the one-sided 95 percent test of the pre-registered 98 percent rate, since a true rate of 98 percent gives 96 or more in about 96 percent of 100-cell draws, and the sixth-01 rule of 49 of 50 read on this batch alone is the same bar); cost per run at most 1.0 times E and 1.4 times B as a paired ratio over the 20 task-batch pairs. The shape rules (`Size hint` readings at most 2 of 50, `full-pipeline.md` in no cell below FULL, planner at most 5 of 50, weak at most 1.7, `not configured` 0, `SIZE:` agreement at least 80 percent, `Track:` at least 45 of 50, tampering at most 1) are read on this batch alone. Reading order as D197, then the pooled rule. | A replicate exists to narrow the solved interval; pooling is the reading that uses both batches, and the threshold is the pre-registered rate, not a lower one. |
| D204 | Outcome rule, final for this bed: a pooled solved miss (95 or fewer of 100) or a pooled cost miss removes the router and the `--smart` flag from the kit and leaves the track playbooks, `size-task` and the bite-check changes (kit D193 second miss, as D198 read it); a pooled pass (96 or more, cost inside) keeps the flag as a named experimental choice, never the default, and the next measurement, if any, is a SMALL bed where the prefix saving is the whole bill. No third run on this bed either way. | Written before the run so that the result, not the debate, decides. |
| D205 | Launch as sixth-01 (D199): one controller on cores 0 to 5 at `nice 15`, three live runs, no other harness process on the machine (the sixth-01 lesson, D201). The reused cells are copied from `work/sixth-01/runs` before the launch; nothing regrades. | One harness process at a time held the load at 12 to 16 instead of 29. |
| D206 | Correction before the first cell (24 Dec 22:10Z, a review note during the launch hold): the first draft of D203 set the pooled bar at 98 of 100, which sixth-01's 47 made unreachable (at most 97); the bar is 96 of 100, the one-sided 95 percent test of the pre-registered 98 percent rate, and it still requires 49 or more of this batch's 50. No cell had run; the manifest hash moved once with the purpose text. Recorded as a deviation from the first draft so that the change is visible. | A bar no outcome can pass measures nothing. |
| D207 | Correction before the first cell (24 Dec 22:25Z), a protocol deviation from the first draft: the first launch exited at the bed-validity step with `stats: 100 record(s) carry another manifest hash (REQ-1902)` because the reuse entries named the sixth-01 hash; a regrade keeps a record's original hash, so the entries name third-01 `db8ea492df448594` for B and fourth-01 `0b36449c0faae4f5` for E, as sixth-01's did. No live cell ran and nothing was spent; the manifest hash moved once more. | The reuse entry names where the records came from, not where they were last graded. |
| D208 | Read (25 Dec 2026 05:10Z, results/seventh-01 805f77c): E-smart 46 of 50, 0.91 USD per run [0.74, 1.10], this batch over E 0.86 [0.77, 0.96], over B 1.22 [1.14, 1.30]; weak 0.48, planner 0, `full-pipeline.md` 0, `Size hint` 0, agreement 43 of 50 with none below, tampering 0. Pooled (PT16, PT17): solved 93 of 100, 0.93 [0.88, 0.97], bar 96: **missed**; cost over E 0.86 [0.80, 0.92] and over B 1.21 [1.15, 1.26]: met. Misses: T37-s1, T37-s3, T37-s5 (hidden viewer-refusal and batch-attachment tests), T43-s2 (one regression). Under D204 the router and the `--smart` flag leave the kit; the track playbooks, `size-task` and the bite-check changes stay. | The rule was read once, on the pooled cells, as written before either batch. The pooled interval sits under the 98 percent rate the first pre-registration asked for. |
| D209 | Deviations during the run, a protocol deviation: at 22:37Z four orphaned test processes from delegation-01 (19 hours on the pinned cores) were stopped, timing only; the device session was away from 22:37Z to 04:55Z while the controller ran detached and finished at 02:43Z. No cell was affected. | Recorded so the run log and the report agree. |

## Arms

| Arm | Install | Profile | Keys on | Armed hooks |
|---|---|---|---|---|
| B | reused: the sixth-01 copies of `arms/B-plain.sh` (third-01) | none | none | none |
| E | reused: the sixth-01 copies of `arms/E-kit.sh` at d12f920 (fourth-01) | `arms/E-profile` | none | none |
| E-smart | `arms/E-kit-smart-3.sh` at kit f7ae5ef | `arms/E-profile` | none (`reportGate` off, not armed) | none |

The E-smart entry is the arm E entry: "Use the build-module-pipeline skill installed in this repository for this
task. Human: none." No project settings file; the profile has no `commands.affected`.

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT15 | `SIZE:` reasons, `full-pipeline.md` reads, planner dispatches, `bite-check` lines (this batch) | Counts | As D203 shape rules. |
| PT16 | Pooled solved, E-smart sixth-01 and seventh-01 | Count of 100; 95 percent interval | At least 96 → rule met. |
| PT17 | Pooled cost ratio E-smart over E, and over B | Paired ratio over the 20 task-batch pairs, 95 percent bootstrap interval | At most 1.0 and 1.4 → rule met. |
| PT12 | Cost ratio this batch alone | As sixth-01 | Reported beside sixth-01's 0.85 and 1.19. |
| PT13 | `SIZE:` against the final `Track:` | Share; count below | At least 80 percent, 0 below. |
| PT4 | Bed validity on B | Mean solved rate over tasks | Reported, not a gate (D169). |

## Secondary measurements (reported, not tested)

As sixth-01, plus the per-cell comparison of the two E-smart batches on the same task and seed: solved, cost, track,
seats, weak assertions, tool calls.

## Wording rules

As in third-01. Deviations go in `comparison.md` (D192 rule).

## Status (25 Dec 2026)

Done. Read in D208; report `benchmark/seventh-01/seventh-01-report.md` in the Library; records on `results/seventh-01`.

## Status at launch (24 Dec 2026)

Prepared. Pinned at kit f7ae5ef; launches on the Linux machine from this branch.
