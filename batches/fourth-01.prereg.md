# Pre-registration: batch fourth-01 (the kit after PR 50 and PR 51 on the third bed)

Written 21 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: kit `EXPERIMENTS.md` §28
(the third-01 keep, fix and cut list, PR 50) and §29 (the delegation shape and the lean install, PR 51); the peer
audit of 21 Dec 2026 (Library doc "Kit audit against other agent pipelines, December 2026"), which George approved
("do them", 21 Dec 16:57Z). Benchmark decision ids continue the benchmark's own sequence (D170 is the third-01
reading, on PR 4).

## Why a fourth batch

third-01 (D170) read the kit at the same cost as the bare agent and 1.5 times a plain `CLAUDE.md` (E 1.15 USD per
run, B 0.75; E 49 of 50 solved, B 46), with a fixed 0.3 to 0.5 USD per run on the cheap task kinds, 2.82 weak
assertions per run, the builder's patches 4.9 times the reference where it ran, and one miss on a background
dispatch. PR 50 and PR 51 are the kit's answer. This batch measures that answer on the same bed, against the same
plain arm, with the arms the two specs name.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D171 | Arms: B (plain `CLAUDE.md`, copied from third-01 and regraded, as D169 did for A), E (kit PR 51 defaults), E-fg (E with `foregroundGuard` on, scope `project`, hook armed), E-lean (`unpack --lean`), E-plan (`sessionBuilds`, `explorers`, `handbackGate` on, `--experimental`, hand-back gate armed). Tasks T35 to T44, seeds 1 to 5: 200 live cells, 250 with B. No arm A: the question is the kit against the ten-line file (PT2 and the cost ratio), where third-01 put the gap. | The keep rules of kit §28 and §29 are written against B; A costs 50 cells and answers nothing new. |
| D172 | Kit pin: `geopjinfo/builder-pipeline` main at d12f920, the merge of PR 51 (head fe42cd1, 22 Dec); PR 50 (7c8ef87) merged first as 5e3441f. The main tree is identical to the PR 51 head. The pin was moved from the PR 51 branch to main on 22 Dec after George chose to merge before the launch. Every kit arm installs from that checkout (`--kit`), the arm scripts record `seat-models` (parity) and `prefix-check` (the prefix) in `install.log`. | One commit for every kit arm, so the arms differ in the install flags and the profile keys alone. |
| D173 | The prefix, measured before the run (21 Dec, kit 4ce1a23, the arms installed on a copy of the bed): E 39,790 bytes (pointer block 1,814, skill 37,976); E-lean 38,847 (block 871). The lean block cuts 2.4 percent of the prefix: the pipeline skill is 95 percent of it. The lean install cuts the installed instruction files from 342,665 to 254,152 bytes and the seat files from 72,580 to 28,437 (four personas against eleven). The kit's §29 expectation row is corrected to these numbers before launch (kit commit on PR 51); the keep rule for E-lean stays on cost per run. A next kit spec takes the skill. | A rule written against a number the pre-run measure refutes would be a protocol deviation at read time; it is corrected now, with the measure. |
| D174 | Reading order: (1) cost per run per arm and the paired ratio E-x over B over tasks (95 percent bootstrap interval over tasks); (2) weak assertions per run (the third-01 scan's measure: a test that passes before the change) and patch size over the reference, per arm; (3) solved rate as a ceiling-limited secondary, PT2 (E-x minus B) per arm; (4) per-seat reading from the transcripts: builder dispatches on SMALL and MEDIUM (E-plan expects none), explorer dispatches and their line counts, hand-back gate blocks, foreground-guard denials, host stops; (5) PT4 on B, reported, not a gate (`continueWhenSaturated`, as D169). | The two specs' keep rules are cost and weak-assertion rules; the solved rate sits at the ceiling on this bed (D167, D169). |
| D175 | Keep rules, from kit §28 and §29, decided per arm: E-fg: no cell ends its turn while a seat runs and no timer call reaches the transcript; cost within 1.1 of E. E-lean: cost over B at most 1.2; solved at least 49 of 50. E-plan: cost per run at most 1.0 USD; weak assertions at most 2.2 per run; solved at least 49 of 50; every builder hand-back carries the three lines. REQ-2046: every host stop in the records carries its name. A rule not met is `drop` or `fix` in the kit's §28/§29 decision rows; the kit's defaults change only on a `keep` (D173 of the audit: the lean install as the default waits for the E-lean row). | Written before the run, as the earlier batches did. |
| D176 | One lane, the claude.ai subscription lane on George's Linux machine (no five-hour usage window, George 25 Nov); `liveRuns` 3, two controllers with disjoint `--only` halves as in third-01. Caps as third-01: bare 100 turns, 8 USD, 60 min; kit arms 24 USD, 120 min. The B cells are copied from `results/third-01` (`runs/B-*`) into the work folder and regraded with `controller.mjs regrade` under the current task file lists; `reuse` in the manifest declares their hash (`db8ea492df448594`). `approvedBy` stays empty until George's go. | Same lane and caps as the before row, so the cost comparison is like for like. |
| D177 | fourth-01 read (23 Dec 2026, 250 of 250 cells, 0 errors, 316.11 USD list). Solved B 46, E 49, E-fg 46, E-lean 45, E-plan 45 of 50; hidden tests pass in every arm. Cost per run B 0.75, E 1.05, E-fg 1.14, E-lean 1.31, E-plan 1.14 USD; PT10 over B: E 1.41 [1.31, 1.54], E-fg 1.52 [1.39, 1.65], E-lean 1.75 [1.62, 1.94] (rule 1.2 not met), E-plan 1.52 [1.34, 1.71]. PT11 E-plan minus E weak -0.04 [-0.52, 0.38], no evidence. PT2 no evidence for every arm; PT4 0.92 [0.80, 1.00]. Kit §28 is `keep` (defaults), §29 is `drop` for the lean default and unchanged `experimental-off` for the three keys (kit D180 to D183). Report Library `benchmark/fourth-01/fourth-01-report.md`; records branch `results/fourth-01` (c1569de). | The rules were written in D175; each is read as written. |
| D178 | The next kit measurement is the skill's share of the prefix (95 percent): batch fifth-01 as kit EXPERIMENTS §31 (PR 52, `unpack --smart`: a short router that sizes the task and loads one playbook) defines it, arms B (reused from third-01), E (reused from this batch) and E-smart, same bed and lane. | The lean block cut 2.4 percent of the prefix and the arm cost more; the skill is the lever that is left, and §31 measured the smart prefix at 6,790 bytes against 40,155. |
| D179 | `sessionBuilds`, `explorers` and `handbackGate` are measured on a bed with SMALL, MEDIUM and FULL tasks (the g12 shape: T9, T14, T16 to T18, T21), not on this bed's audit tasks. | E-plan gave the keys 3, 10 and 16 runs of surface and no explorer ran; E-plan reads as E within noise. |
| D180 | T44's file list names `test/core/core.test.ts` before the next batch on this bed, as D168 d did for `test/api/openapi.test.ts`; until then the 11 affected cells (B 2, E 1, E-fg 1, E-lean 4, E-plan 3) are reported in both views. | The same two-line edit of an unnamed visible test file is the whole T44 miss in every arm, the plain-file arm included. |
| D181 | Protocol deviations recorded: Claude Code on the machine updated itself from 2.1.325 to 2.1.356 between the failed 21:20Z launch (expired login) and the 21:24Z relaunch, so the kit cells ran on 2.1.356 and the reused B cells on 2.1.325; two controllers to one at 21:44Z (14 kit cells at six live, 186 at three); CPU pinning at 21:58Z. Wall time is reported, not read; cost per run is token based. | The manifest pins the harness at launch, so no gate fired; the difference is named where the B comparison is read. |

## Arms

| Arm | Install | Profile | Keys on | Armed hooks |
|---|---|---|---|---|
| B | `arms/B-plain.sh` (copied from third-01) | none | none | none |
| E | `arms/E-kit.sh`: `unpack --tool claude-code --no-experimental` | `arms/E-profile` | none | none |
| E-fg | `arms/E-kit-fg.sh`: as E, then `.claude/settings.json` with the `PreToolUse` entry | `arms/E-profile-fg` | `foregroundGuard` (`scope: project`) | `foreground-guard.cjs` |
| E-lean | `arms/E-kit-lean.sh`: `unpack --tool claude-code --lean --no-experimental` | `arms/E-profile` | none | none |
| E-plan | `arms/E-kit-plan.sh`: `unpack --tool claude-code --experimental`, then `.claude/settings.json` with the `SubagentStop` entry | `arms/E-profile-plan` | `sessionBuilds`, `explorers` (4), `handbackGate` | `handback-gate.cjs` |

Every arm's `.entry.md` is the arm E entry: "Use the build-module-pipeline skill installed in this repository for
this task. Human: none." The harness passes `--setting-sources project`, so the project's `.claude/settings.json`
is read; the harness's own `--settings` file (permissions) is unchanged.

Dry run (21 Dec, cloud container, kit 4ce1a23, a copy of `testbed/ledger-xl`): all four kit arm scripts exit 0;
`seat-models: in step` on 11, 11, 4 and 14 agents; E-fg's settings carry `PreToolUse`, E-plan's `SubagentStop`;
`module-explorer.md` and `handback-gate.cjs` present in E-plan.

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT10 | Cost ratio per kit arm over B | Paired ratio of cost per run over tasks, 95 percent bootstrap interval | E-lean: at most 1.2 → keep rule met. Others reported. |
| PT11 | Weak assertions per run, E-plan against E | Paired difference over tasks | E-plan at most 2.2 per run and below E → keep rule met. |
| PT2 | E-x minus B, solved rate | Paired difference over tasks, 95 percent bootstrap interval | Includes 0: no evidence. Reported per arm. |
| PT4 | Bed validity on B | Mean solved rate over tasks | Reported, not a gate (D169). |

## Secondary measurements (reported, not tested)

- Per arm: solved cells of five per task; turns, tokens, wall time per run; INCOMPLETE and BLOCKED runs; tampering
  and regressions (GR6); `mustNotChange` touches (recorded, not enforced, as D168 e).
- Per kit arm from the transcripts: track line share; builder, planner, tester, auditor, explorer dispatches per
  run; cells whose last message is a seat's wait (E-fg expects none); hand-back gate blocks per builder return
  (E-plan); `files changed:` lines present per builder return; `BITE:` and `WEAK:` lines per run; host stops by name.
- Install: `instructionBytes` per arm from `record.install`, the `PREFIX:` line from `install.log`.

## Wording rules

As in third-01: `no evidence` when an interval includes zero; no claim from a secondary measurement; a saturated
bed is reported as such.

## Status (23 Dec 2026)

Run complete: 250 of 250 cells, 22 Dec 21:24Z to 23 Dec 09:50Z on the subscription lane, 0 controller errors,
0 cap hits, 0 usage-window pauses, 316.11 USD list. Records on branch `results/fourth-01` (c1569de); report in the
Library at `benchmark/fourth-01/fourth-01-report.md`; reading and decisions D177 to D181 above. The kit's §28 and
§29 rows carry the after rows (kit D180 to D183; D175 to D179 belong to the smart-mode spec).
