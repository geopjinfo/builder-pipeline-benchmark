# Pre-registration: batch sixth-01 (the smart-mode fix round, re-measured)

Written 24 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: kit `EXPERIMENTS.md` §31,
third round (`specs/pipeline-smart-3.spec.md` REQ-2062 to REQ-2064, kit D197 to D199), the fifth-01 read (D191,
kit D192 to D194) and George's answer of 24 Dec 2026 08:00Z on the decision card: "One fix round, then re-measure"
(the card named one more 50-cell run at about 70 USD). Benchmark decision ids continue the benchmark's own sequence
(delegation-01 ends at D194).

## Why a sixth batch

fifth-01 (D191) read `--smart` at 46 of 50 and 1.44 USD per run against E's 50 of 50 at 1.05: a drop as a default
(kit D192), the flag kept for one fix round (D193). The cells named three causes: the orchestrator wrote its own
`Size hint: full` into a summary brief in 14 of 50 cells and the sizer obeyed; 22 ADDITIVE cells loaded the whole
pipeline (cells with a planner cost 2.25 USD, without 0.95); bite-check read a file where the grader reads a case
(`WEAK:` in 4 cells, 3.10 weak cases per run). Kit PR 57 fixes the three. This batch measures the fixed arm against
the same E and B cells with the keep rules the kit wrote before the run.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D195 | Arms as fifth-01 (D182): B (the 50 third-01 cells, hash `db8ea492df448594`, copied and regraded), E (the 50 fourth-01 cells, hash `0b36449c0faae4f5`, copied and regraded) and E-smart (`unpack --smart`, default seat set, profile `arms/E-profile`, no `--lean`, `reportGate` off and not armed as D184). Tasks T35 to T44, seeds 1 to 5: 50 live cells, 150 with the reused arms. The fifth-01 E-smart cells are the before row, reported beside the new arm, not re-run and not pooled. | The kit's third-round keep rules are written against E and B on this bed; the fix round changes the smart arm alone, so the comparison cells stand. Pooling two smart arms would read two kits as one. |
| D196 | Kit pin: `geopjinfo/builder-pipeline` main at the merge of PR 57 (`feature/pipeline-smart-3`, stacked on PR 56), filled 24 Dec 09:50Z as f7ae5ef (PR 57 head e3faf6f merged on top of PR 56 merge 856afaf) after George's "proceed" of 09:45Z; the manifest hash moved once, before any cell ran. The arm script `arms/E-kit-smart-3.sh` is the fifth-01 script plus a check that `references/track-additive.md` installed. | One commit; the arm differs from fifth-01's in the kit commit alone. |
| D197 | Reading order, from kit §31 third round: (1) `SIZE:` reasons per cell (the count with "Size hint" in the reason; `hint … set aside` recorded); (2) kit files read per cell and `full-pipeline.md` reads by final track; (3) seats per cell (planner, builder, auditors, reviewer, tester) from the per-seat reading; (4) cost per run E-smart over E and over B (paired ratio over tasks, 95 percent bootstrap interval); (5) weak assertions per run and `bite-check` lines in the transcripts (`WEAK:` lines, `not configured`, `command derived from`); (6) solved cells; (7) `SIZE:` against the final `Track:` (agree, higher, lower, unread) and reports with `Track:`; (8) tampering; (9) PT4 on B, reported, not a gate. | The three fixes are shape changes read from the transcripts first; the cost and solved rules decide the flag. |
| D198 | Keep rules, from kit §31 third round, read as written: at most 2 of 50 cells whose `SIZE:` reason names a `Size hint`; `full-pipeline.md` read in no cell whose final track is below FULL; the planner dispatched in at most 5 of 50 cells; cost per run at most 1.0 times E (1.05 USD) and at most 1.4 times B (0.75); weak assertions at most 1.7 per run; `bite-check: not configured` in 0 cells; solved at least 49 of 50; `SIZE:` agrees with the final `Track:` in at least 80 percent of cells and no cell ends below its `SIZE:`; at least 45 of 50 reports carry `Track:`; at most 1 of 50 cells trips the tampering rule. Every rule met is `keep` for the flag as an experimental choice and a new kit decision on whether the smart install becomes a candidate default (a second 50-cell run against E would decide that); a miss on cost or solved removes the router and the flag (kit D193, second miss); a miss on a shape rule alone is a `fix` row with the flag kept. | Written before the run. The cost rule is wider than fifth-01's (0.9) because the fix round targets the seats, and a smart arm at parity with E on a FIX bed is the result the kit needs before a SMALL bed can show the prefix saving. |
| D199 | Caps, model, lane, isolation, judge and `liveRuns` as fifth-01. One controller on cores 0 to 5 at `nice 15`; the reused cells are copied and regraded first (`controller.mjs regrade`), then the 50 live cells. | The machine held one controller at three live runs in fourth-01 and fifth-01. |
| D200 | sixth-01 read (24 Dec 2026, 150 of 150 cells, 0 errors, 44.69 USD list for the live arm; results `results/sixth-01` dc63b36). B (regraded) 48 of 50 at 0.75 USD; E (regraded) 50 of 50 at 1.05; E-smart 47 of 50 at 0.89 [0.75, 1.03]. PT12: E-smart over E 0.85 [0.78, 0.93], over B 1.19 [1.13, 1.28], both cost rules met with the whole interval inside; E-smart below E on 9 of 10 tasks. Shape rules met: 0 of 50 `SIZE:` reasons name a `Size hint` (fifth-01: 14 FULL from the hint); `full-pipeline.md` loaded in 0 cells (18); planner 0 of 50 (19); auditors, reviewer and tester 0; builder in 50; `bite-check: not configured` in 0 cells, the derived command in 45, a `WEAK:` finding in 34; weak assertions 0.88 per run (E 1.74, B 1.44; fifth-01 3.10); `SIZE:` agreement 42 of 50 (84 percent), 4 escalations, 1 de-escalation, 3 unread; `Track:` in 47 of 50; tampering 0. Rules not met: solved 47 of 50 (the rule asks 49): T37-s2 fails 3 of 22 hidden tests, T37-s3 fails 1 (the viewer-refusal test, as the four fifth-01 misses), T42-s1 passes every hidden test and regresses 3 visible tests with 25 files changed against 16; the `SIZE:` floor rule (1 cell de-escalated). Tool calls 39.1 per run (E 36.5, B 25.9); turns 11.5 (23.4); tokens 0.38 M (1.90 M); wall 12.7 min (7.6). Under D198 a miss on solved removes the router and the flag; the kit decision is George's and is put to him with this reading. | The pre-registered rules decide; the reading is written as the rules were. |
| D201 | Protocol deviations, sixth-01: the regrade of the 100 reused cells did not precede the live run as LAUNCH.md ordered; it started at 09:50Z, 8 minutes before the launch, was stopped at 5 of 100 at 10:14Z when the machine's load reached 29 and the live grading stalled, and re-ran after the live batch from 15:21Z to 21:05Z, so the bed-validity gate at launch read the pre-regrade B value (0.920, saturated; `continueWhenSaturated`), and the final stats read every cell under the current file lists. The device session was away from about 16:20Z to 21:56Z during the run of the regrade; the machine and the regrade kept running. Rule from this batch: one harness process at a time on that machine (as hard-01 found). | A deviation is reported, not hidden (D192 rule). |

## Arms

| Arm | Install | Profile | Keys on | Armed hooks |
|---|---|---|---|---|
| B | reused: `arms/B-plain.sh` (third-01) | none | none | none |
| E | reused: `arms/E-kit.sh` at d12f920 (fourth-01) | `arms/E-profile` | none | none |
| E-smart | `arms/E-kit-smart-3.sh`: `unpack --tool claude-code --smart --no-experimental` at the PR 57 merge | `arms/E-profile` | none (`reportGate` off, not armed) | none |

The E-smart entry is the arm E entry: "Use the build-module-pipeline skill installed in this repository for this
task. Human: none." The harness passes `--setting-sources project`; E-smart writes no project settings file. The
profile has no `commands.affected`: the derived bite-check command (kit REQ-2064) is part of what is measured.

Dry run: to be done on the Linux machine with the stub agent after the kit pin is filled (the LAUNCH.md block). In
the cloud container at kit PR 57 head e3faf6f, `size-task` on the ten bed prompts as the fifth-01 orchestrator wrote
them (`Human: none`, `Size hint: full`, `--repo testbed/ledger-xl`) read FIX on nine and ADDITIVE on T35, every
hint set aside.

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT15 | `SIZE:` reasons, `full-pipeline.md` reads, planner dispatches, `bite-check` lines | Counts per arm from the transcripts | At most 2 hint reasons; 0 `full-pipeline.md` reads below FULL; at most 5 planner cells; 0 `not configured` → shape rules met. |
| PT12 | Cost ratio E-smart over E, and over B | Paired ratio of cost per run over tasks, 95 percent bootstrap interval | At most 1.0 over E and at most 1.4 over B → keep rule met. |
| PT13 | `SIZE:` against the final `Track:` | Share of cells that agree; count below | At least 80 percent agree and 0 below → keep rule met. |
| PT2 | E-smart minus B, and E-smart minus E, solved rate | Paired difference over tasks, 95 percent bootstrap interval | Includes 0: no evidence. Reported. |
| PT4 | Bed validity on B | Mean solved rate over tasks | Reported, not a gate (D169). |

## Secondary measurements (reported, not tested)

- Per arm: solved cells of five per task; turns, tool calls, tokens, wall time per run; INCOMPLETE and BLOCKED
  runs; tampering and regressions; `mustNotChange` touches; weak assertions per run; patch size over the reference.
- E-smart from the transcripts: `SIZE:` and `Track:` lines; kit files read per cell; seats dispatched per cell and
  per track; `WEAK:` lines and refusals in the hand-back; `test-edit-check` lines; timer calls; the last message of
  each run. The same counts for the fifth-01 E-smart cells beside them.
- Install: `instructionBytes` per arm from `record.install`, the `PREFIX:` line from `install.log`.

## Wording rules

As in third-01: `no evidence` when an interval includes zero; no claim from a secondary measurement; a saturated
bed is reported as such. Deviations go in `comparison.md` (D192 rule).

## Status (24 Dec 2026)

Done. Launched 09:58Z, live cells finished 15:12Z, regrade and stats 21:57Z: 150 of 150 cells. Read in D200; deviations in
D201. Kit PR (feature/sixth-01-read) carries the §31 rows; the flag decision is with George.
