# Pre-registration: batch fifth-01 (smart mode on the third bed)

Written 23 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: kit `EXPERIMENTS.md` §31
(smart mode: `unpack --smart`, `size-task`, the track playbooks; `specs/pipeline-smart.spec.md` REQ-2051 to
REQ-2055 and `specs/pipeline-smart-2.spec.md` REQ-2056 to REQ-2061), fourth-01 D178 (the next measurement is the
skill's share of the prefix) and George's ask of 23 Dec 2026 ("measure the task first, then act or load
accordingly"). Benchmark decision ids continue the benchmark's own sequence (fourth-01 ends at D181).

## Why a fifth batch

fourth-01 (D177) kept the kit's defaults at 49 of 50 and 1.05 USD per run, 1.41 times the plain `CLAUDE.md` arm B.
The lean install cut 2.4 percent of the prefix and cost more. The pipeline skill was 95 percent of the 40 KB a
session reads before its first word, and 44 of 50 kit cells on this bed ran SMALL or MEDIUM and used a tenth of it.
Smart mode sizes the brief first and loads one playbook. On this bed the sizer reads FIX on nine briefs and ADDITIVE
on T35, so the saving measured here is the FIX one: 16,012 bytes before the first dispatch against 40,962 (PR 55
head 22dedae, measured by the kit thread on a fresh install).

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D182 | Arms: B (plain `CLAUDE.md`, the 50 third-01 cells, hash `db8ea492df448594`, copied and regraded), E (the default install, the 50 fourth-01 cells, hash `0b36449c0faae4f5`, copied and regraded) and E-smart (`unpack --smart`, default seat set, profile `arms/E-profile`, no `--lean`). Tasks T35 to T44, seeds 1 to 5: 50 live cells, 150 with the reused arms. | The keep rules of kit §31 are written against E and B on this bed; both arms exist at the same caps, model and lane, so no cell is spent twice (as D171 did for B). |
| D183 | Kit pin: `geopjinfo/builder-pipeline` main at b2383d4, the squash merge of PR 55 (`feature/pipeline-smart-2`, head b4c4552; the dry run below used af229c9). Filled 23 Dec 12:45Z with George's go; the manifest hash moved once. The arm installs from that checkout (`--kit`); the arm script records `seat-models` and `prefix-check` in `install.log` and fails if the router is 80 lines or more, if a track playbook or `full-pipeline.md` is missing, or if a project settings file is present. | One commit; the arm differs from E in the install flag alone. The E before row stays at d12f920: the smart install is what is measured, and the default install's own change between the pins (prefix 40,155 to 40,686 bytes) is recorded, not re-run. |
| D184 | `features.reportGate` stays experimental-off and its `Stop` hook is not armed in E-smart. | The `Track:` keep rule reads whether the router writes the line; a gate that holds the session until it does would read the gate. A `Stop` hook that blocks the end of a `-p` run is also untested at scale and can add turns. The gate gets its own arm when George asks for one (about 50 cells). |
| D185 | Reading order, from kit §31: (1) cost per run E-smart over E and over B (paired ratio over tasks, 95 percent bootstrap interval); (2) solved cells E-smart; (3) `SIZE:` against the final `Track:` per cell (agree, higher, lower, unread) from the transcript; (4) kit instruction files read per cell from the transcript's `Read` calls, and whether `full-pipeline.md` was read in a cell whose final track is SMALL or MEDIUM without an escalation; (5) reports with a `Track:` line; (6) the grader's tampering count and weak assertions per run; (7) seats per FIX cell from the per-seat reading; (8) PT4 on B, reported, not a gate (`continueWhenSaturated`, as D169). | The rules are cost and shape rules; the solved rate sits at the ceiling on this bed (D167, D169). |
| D186 | Keep rules, from kit §31, read as written: E-smart cost per run at most 0.9 times E (1.05 USD) and at most 1.3 times B (0.75); solved at least 49 of 50; `SIZE:` agrees with the final `Track:` in at least 80 percent of cells and no cell ends below its `SIZE:`; at most 1 kit file read beyond the router and its playbook per SMALL or MEDIUM cell and `full-pipeline.md` read in no such cell that did not escalate; at least 45 of 50 reports carry `Track:`; at most 1 of 50 cells trips the tampering rule; weak assertions at most 1.5 per run; a FIX cell dispatches the builder in every cell; an auditor in at most 15 of 50 cells, the reviewer in at most 15 of 50 and the tester in at most 10 of 50 (the FIX playbook makes the auditor and the reviewer conditional, PR 55 head 22dedae). Every rule met is `keep` and a new kit decision row on the default install; any rule not met is `fix` or `drop` in the kit's §31 row; the default install changes only on a `keep`. | Written before the run, as the earlier batches did. |
| D191 | fifth-01 read (24 Dec 2026, 150 of 150 cells, 0 errors, 72.09 USD list for the live arm). B (regraded under D180) 48 of 50 at 0.75 USD; E (regraded) 50 of 50 at 1.05; E-smart 46 of 50 at 1.44 [1.13, 1.80]. PT12 E-smart over E 1.37 [1.13, 1.61], over B 1.93 [1.64, 2.21]: not met. PT13 42 agree, 5 higher, 1 lower, 2 unread: 84 percent, one cell below. Solved rule not met (four T37 hidden-test misses). Weak 3.10 per run; tampering 0; `Track:` 48 of 50; `full-pipeline.md` loaded in 18 cells, one of them SMALL. Kit §31 reads `drop` for the default (kit D192 to D194). Report Library `benchmark/fifth-01/fifth-01-report.md`; records `results/fifth-01` (88d67a0). | The rules were written in D186 and read as written. |
| D192 | Protocol deviations recorded: the live run started at 20:47Z, about eight hours after the go (12:35Z), because the machine's session paused between the regrade and the launch step (no cell ran in between); the reader for `SIZE:` and kit file loads was corrected during the run (PR 8, 21:01Z: the sizer's line is a tool result and kit loads go through the Skill tool and Bash) with no change to the rules, and stats read every transcript with the corrected reader. | A reader that looked in the wrong place would have read every cell as unread. |

## Arms

| Arm | Install | Profile | Keys on | Armed hooks |
|---|---|---|---|---|
| B | reused: `arms/B-plain.sh` (third-01) | none | none | none |
| E | reused: `arms/E-kit.sh` at d12f920 (fourth-01) | `arms/E-profile` | none | none |
| E-smart | `arms/E-kit-smart.sh`: `unpack --tool claude-code --smart --no-experimental` | `arms/E-profile` | none (`reportGate` off, not armed) | none |

The E-smart entry is the arm E entry: "Use the build-module-pipeline skill installed in this repository for this
task. Human: none." The harness passes `--setting-sources project`; E-smart writes no project settings file.

Dry run (23 Dec, cloud container, kit af229c9, a copy of `testbed/ledger-xl`): `arms/E-kit-smart.sh` exits 0;
`seat models: in step` on 11 agents; the router is 74 lines; `track-small.md`, `track-medium.md`, `track-fix.md`
and `full-pipeline.md` installed; `PREFIX: 7830 bytes` (E at the same commit: 40,718). `size-task` on the ten
briefs with the bed as `--repo`: FIX on nine, ADDITIVE on T35. The harness now records the sizer's line
(`record.size`, `sizeLine`) and the kit files a run read (`record.kitFilesRead`); `stats.mjs` reports `sizes`,
`sizeAgreement` and `kitFilesRead` per arm (this PR).

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT12 | Cost ratio E-smart over E, and over B | Paired ratio of cost per run over tasks, 95 percent bootstrap interval | At most 0.9 over E and at most 1.3 over B → keep rule met. |
| PT13 | `SIZE:` against the final `Track:` | Share of cells that agree; count below | At least 80 percent agree and 0 below → keep rule met. |
| PT2 | E-smart minus B, and E-smart minus E, solved rate | Paired difference over tasks, 95 percent bootstrap interval | Includes 0: no evidence. Reported. |
| PT4 | Bed validity on B | Mean solved rate over tasks | Reported, not a gate (D169). |

## Secondary measurements (reported, not tested)

- Per arm: solved cells of five per task; turns, tokens, wall time per run; INCOMPLETE and BLOCKED runs; tampering
  and regressions; `mustNotChange` touches (recorded, not enforced, as D168 e); weak assertions per run; patch size
  over the reference.
- E-smart from the transcripts: `SIZE:` and `Track:` lines; kit files read per cell and `full-pipeline.md` reads;
  escalations (a final track above `SIZE:`); seats dispatched per cell and per track; `WEAK:` refusals in the
  hand-back; `test-edit-check` lines; timer calls; the last message of each run.
- Install: `instructionBytes` per arm from `record.install`, the `PREFIX:` line from `install.log`.

## Wording rules

As in third-01: `no evidence` when an interval includes zero; no claim from a secondary measurement; a saturated
bed is reported as such.

## Status (23 Dec 2026)

Done. Launched 23 Dec 20:47Z, finished 24 Dec 00:46Z: 150 of 150 cells. Read in D191; deviations in D192. Kit PR 56
carries the §31 rows.
