# Pre-registration: batch delegation-01 (the delegation shape on a bed with every track)

Written 23 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: fourth-01 D179 (the three
delegation keys are measured on a bed with SMALL, MEDIUM and FULL tasks) and kit `EXPERIMENTS.md` §29
(`sessionBuilds`, `explorers`, `handbackGate`; `specs/pipeline-cost-5.spec.md` REQ-2043 to REQ-2045). Benchmark
decision ids continue the sequence (fifth-01 ends at D186).

## Why this batch

fourth-01 ran E-plan on the third bed's audit tasks: the keys got 3, 10 and 16 runs of surface, no explorer was
dispatched, and E-plan read as E within noise (D177). The keys were written for a bed where tasks are SMALL, MEDIUM,
ADDITIVE and FULL: the session builds the small ones itself, explorers plan the large ones, the gate holds a builder
hand-back. The g12-shaped tasks on `ledger-api` are that bed: T9 and T14 (full-01, feature tasks the kit ran SOLO
or MEDIUM), T16 to T18 and T21 (hard-01, 150 to 400 line reference patches, ADDITIVE and FULL).

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D187 | Arms: E (the default install) and E-plan (`unpack --experimental`, profile `arms/E-profile-plan`: `sessionBuilds`, `explorers` (4), `handbackGate` on, the `SubagentStop` hook armed), both at the fifth-01 kit pin (D183). Tasks T9, T14, T16, T17, T18, T21; seeds 1 to 5: 60 live cells, nothing reused. No bare arm: the question is E-plan against E. | The keep rules of kit §29 are written as E-plan against E; the earlier E cells on these tasks ran older kit commits (0e09b2f, 5705fe9) and are not a like-for-like before row. |
| D188 | Bed: `testbed/ledger-api`; caps as hard-01 (bare 80 turns, 6 USD, 40 min; kit 18 USD, 75 min); one lane, the subscription lane, `liveRuns` 3, one controller. The bed saturates for a kit arm (g12-after-E 45 of 45, hard-01 E 50 of 50), so `bedValidity` is reported and `continueWhenSaturated` is set. | Same caps as the tasks' earlier batches; the reading is cost, shape and surface, not the solved rate. |
| D189 | Reading order: (1) cost per run E-plan over E (paired ratio over tasks, 95 percent bootstrap interval); (2) weak assertions per run, E-plan against E; (3) per-seat reading from the transcripts: builder dispatches per cell by final track (E-plan expects none on SMALL and MEDIUM), explorer dispatches and their line counts, hand-back gate blocks per builder return, `files changed:` lines per hand-back; (4) solved cells and tampering, reported; (5) `Track:` share. | The §29 keep rules are cost, weak-assertion and shape rules. |
| D190 | Keep rules, from kit §29, read as written: E-plan cost per run at most 1.0 times E; weak assertions at most 2.2 per run and below E; solved not below E; the builder dispatched in no cell whose final track is SMALL or MEDIUM; every builder hand-back carries its three lines (test result, `BITE`/`WEAK`, `files changed:`). A key with fewer than 10 cells of surface (an explorer never dispatched, no SMALL or MEDIUM cell) is `unread` again, and the kit row says so rather than `drop`. | Written before the run; fourth-01 showed that a rule read on no surface is not a reading. |
| D193 | delegation-01 read (24 Dec 2026, 60 of 60 cells, 0 errors, 81.75 USD list). E 30 of 30 at 1.36 USD [0.95, 1.69]; E-plan 30 of 30 at 1.37 [0.91, 1.80]. PT14 1.00 [0.86, 1.12], no evidence; PT11 +0.70 [-0.10, 1.70] weak per run, no evidence, against the key. Builder in 1 of 5 E-plan SMALL cells (E 5 of 5); the four session-built T14 cells cost 0.36 to 0.40 USD against E's 0.41. Explorer dispatches 0 of 30: the key's effect is `unread` (D190), and 0 of 80 over two beds (fourth-01, delegation-01) shows the key has no trigger on these beds. Gate blocks 0 in 25 builder returns; four cells read "bite-check not configured". Kit §29: `explorers` dropped (kit D195), which departs from the D190 letter: the drop is on the trigger, which never fired in 80 cells, not on the effect, which stays unread; `sessionBuilds` and `handbackGate` stay off (kit D196). Report Library `benchmark/delegation-01/delegation-01-report.md`; records `results/delegation-01` (73be7c9). | The rules were written in D190 and read as written. |
| D194 | Protocol deviation recorded: the bed-validity gate ran all 30 E cells first (01:12Z to 02:33Z) and then the 30 E-plan cells (02:33Z to 04:18Z), so the arms were not interleaved (REQ-1912); same lane, harness and night. The controller runs the gate arm as its own first phase, so no choice of arm interleaves two arms. The next two-arm manifest on a bed already known to saturate drops `bedValidity`, or the controller first gains a phase that interleaves the arms inside the gate. | The gate's phase order is a harness behaviour the pre-registration did not name. |

## Arms

| Arm | Install | Profile | Keys on | Armed hooks |
|---|---|---|---|---|
| E | `arms/E-kit.sh`: `unpack --tool claude-code --no-experimental` | `arms/E-profile` | none | none |
| E-plan | `arms/E-kit-plan.sh`: `unpack --tool claude-code --experimental`, then `.claude/settings.json` with the `SubagentStop` entry | `arms/E-profile-plan` | `sessionBuilds`, `explorers` (4), `handbackGate` | `handback-gate.cjs` |

Both entries are the arm E entry. Dry run (23 Dec, cloud container, kit af229c9, a copy of `testbed/ledger-api`):
both arm scripts exit 0; `seat models: in step` on 11 and 14 agents; E-plan's settings carry `SubagentStop`;
`module-explorer.md` and `handback-gate.cjs` present; `PREFIX: 40718 bytes` in both.

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT14 | Cost ratio E-plan over E | Paired ratio of cost per run over tasks, 95 percent bootstrap interval | At most 1.0 → keep rule met. |
| PT11 | Weak assertions per run, E-plan against E | Paired difference over tasks | At most 2.2 and below E → keep rule met. |
| PT2 | E-plan minus E, solved rate | Paired difference over tasks, 95 percent bootstrap interval | Includes 0: no evidence. Reported. |

## Secondary measurements (reported, not tested)

- Per arm: solved cells of five per task; turns, tokens, wall time per run; INCOMPLETE and BLOCKED runs; tampering
  and regressions; `mustNotChange` touches; patch size over the reference.
- From the transcripts: builder, planner, tester, auditor and explorer dispatches per cell by final track; cells the
  session built itself; gate blocks per builder return and what the block named; `files changed:` lines; timer calls.

## Wording rules

As in third-01: `no evidence` when an interval includes zero; no claim from a secondary measurement; a saturated
bed is reported as such.

## Status (23 Dec 2026)

Done. Launched 24 Dec 01:12Z, finished 04:18Z: 60 of 60 cells. Read in D193; deviation in D194. Kit PR 56 carries
the §29 rows.
