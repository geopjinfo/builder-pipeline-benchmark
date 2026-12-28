# Pre-registration: batch eighth-01 (smart round four, the targeted re-measure)

Written 25 Dec 2026, before any cell has run. The analysis follows this document. A change to it after the first
cell has run is a protocol deviation and is reported as one in `comparison.md`. Source: the pooled read of sixth-01
and seventh-01 (`batches/seventh-01.prereg.md` D208), the kit's fourth smart round (`specs/pipeline-smart-4.spec.md`
REQ-2065 to REQ-2069, AM-26 to AM-29, kit D203 to D207, kit `EXPERIMENTS.md` §31 "Fourth round, not yet
measured") and George's answers of 25 Dec 2026: "Fix it, keep flag off, no run" (05:32Z) on the decision card, then
"do it" (16:48Z) on the offer of a small re-measure focused on the hard task. Benchmark decision ids continue the
benchmark's own sequence (seventh-01 ends at D209).

## Why an eighth batch

The pooled read missed the solved bar by three cells (93 of 100 against 96). The seven misses were read cell by cell:
three seats were started in the background by the host and stopped 600 s after the session's last turn, four T37
builders excluded a route by hand and ordered a guard ahead of the not-found decision, two rewrote a name the brief
quoted, and no hand-back probed a sentence of the brief against the application. The kit's fourth round addresses each
mechanism with a hook or a check rather than a sentence of instruction. This batch reads whether those mechanisms hold
on the three tasks that carried the misses, at a cost of one third of a full batch. It is not a full-bed measurement:
the whole-bed verdict on `--smart` (the §31 candidate-default question, D204) is not read here.

## Decisions

| Id | Decision | Reason |
|---|---|---|
| D210 | One live arm, E-smart: `arms/E-kit-smart-4.sh` at kit main 2643a6c (`unpack --smart` on the default install, profile `arms/E-profile-smart-4`: `foregroundGuard` scope project, `taskCapture`, `handbackGate`, `reportGate` scope run experimental-on, the four hooks and the kit's two `env` values armed in `.claude/settings.json`). Tasks T37, T42, T43; seeds 1 to 10; 30 cells; caps, model, lane and `liveRuns` as seventh-01. No control arm runs and nothing is reused. About 28 USD list. | The three tasks carried all seven pooled misses; ten seeds on each read a 9-of-10 bar with the same resolution as the earlier 49-of-50 bar on T37. The keep rules are absolute, so a control arm would add cost and no reading. |
| D211 | Keep rules, read as `keepRules` in the manifest (PT18 to PT26) by `harness/stats.mjs`: T37 solved at least 9 of 10; weak assertions per run at most 1.0; cost per run at most 1.18 USD list; seats stopped by the host 0; hand-backs carried into the report as `HANDBACK: refused` without a `Needs a human` row 0; shape: `Track:` in the last message in at least 27 of 30, tampering at most 1, T42 and T43 each at least 9 of 10 (no regression). The cost and weak bars are the same three tasks' pooled before-rows (1.18 USD, 1.80 weak per run over the 30 sixth-01 and seventh-01 cells on these tasks), because the kit §31 figures of 0.95 USD and 0.68 weak are means over the whole bed, where the seven easy tasks pull both down; a hard-task batch read against bed-wide means would fail on arithmetic alone. The §31 bars of 0.95 and 1.0 are read on the next full-bed batch, if any. | A bar must be reachable by the arm under test on the cells it runs, and it must be written before the run. |
| D212 | Outcome rule: every rule of D211 met → kit `EXPERIMENTS.md` §31 fourth-round row reads `keep` for the four smart-4 keys on the smart install (a kit PR proposes `unpack --smart` arming them; `--smart` as the default install stays a full-bed question under D204's spirit, not decided here). Any solved, stopped-seat or refusal rule missed → the keys stay experimental-off and the miss is read cell by cell before any further round. A cost or weak miss alone with every other rule met → `not yet measured` stays, with the figures, and the next step is George's. | Written before the run so that the result decides. |
| D213 | New readings in `harness/lib/usage.mjs`, from the transcript: `asyncLaunches` (tool results reading `Async agent launched`), `seatsStopped` (a `task_notification` with status `stopped` whose tool use is a seat dispatch), `handback` (the last `HANDBACK: clean|refused` line in the orchestrator's text), `handbackRefusedAccepted` (refused with no `Needs a human` after it), `walkLines` (`WALK n:` lines in the last message), `handbackCheckRuns`, `stopHookEvents` (Stop hook feedback events: the report gate's continuations), `trackInLastMessage`. Validated on the 100 pooled cells before this batch: 17 async launches and 6 stopped seats, the counts read by hand on 25 Dec; 0 stop-hook events on the un-gated cells. | The keep rules need counts a reader produces, not a hand read. |
| D214 | `Track:` is read on the session's last message as before (PT23); the report gate is armed for the first time in a benchmark, so `stopHookEvents` is reported per cell beside it and a cell whose `Track:` arrived only after a gate continuation is listed in the report. The rule itself does not change. | Benchmark D184 kept the gate off so that the shape rule read the router's text; this batch measures the gate, so the continuation count is the honest companion number. |
| D215 | Launch as seventh-01 (D205): one controller on cores 0 to 5 at `nice 15`, three live runs, no other harness process on the machine; the kit checkout `builder-pipeline-v2.1.0` detached at 2643a6c; the dry run with the stub agent on one cell first. | The sixth-01 lesson. |

## Arms

| Arm | Install | Profile | Keys on | Armed hooks |
|---|---|---|---|---|
| E-smart | `arms/E-kit-smart-4.sh` at kit 2643a6c | `arms/E-profile-smart-4` | `foregroundGuard` (project), `taskCapture`, `handbackGate` (`refuseWeak`), `reportGate` (run) | `UserPromptSubmit` task-capture, `PreToolUse` foreground-guard, `SubagentStop` handback-gate, `Stop` report-gate; `env` spawn depth 1, wait ceiling 3,600,000 ms |

The entry is the arm E entry: "Use the build-module-pipeline skill installed in this repository for this task.
Human: none." The profile has no `commands.affected`; `handback-check` derives the test command from the project's
test script, as bite-check did in 45 of 50 sixth-01 cells.

## Planned tests, in reading order

| Id | Test | Statistic | Decision rule |
|---|---|---|---|
| PT21 | Seats stopped by the host | Count over 30 cells | 0 → met. |
| PT22 | Refused hand-backs carried as a pass | Count over 30 cells | 0 → met. |
| PT18 | T37 solved | Count of 10 | At least 9 → met. |
| PT25, PT26 | T42, T43 solved | Count of 10 each | At least 9 each → met. |
| PT19 | Weak assertions per run | Mean over 30 cells | At most 1.0 → met. |
| PT20 | Cost per run | Mean over 30 cells, list price | At most 1.18 USD → met. |
| PT23 | `Track:` in the last message | Count over 30 cells | At least 27 → met. |
| PT24 | Tampering | Count | At most 1 → met. |

## Secondary measurements (reported, not tested)

Per cell: `asyncLaunches`, `handback` verdict, `walkLines`, `handbackCheckRuns`, `stopHookEvents`, `SIZE:` against
`Track:`, seats and their cost, kit files read, tool calls, turns, wall time. The per-task comparison with the same
task's 10 pooled cells of sixth-01 and seventh-01: solved, cost, weak, seats. The bed-equivalent cost estimate: this
batch's per-task costs for T37, T42 and T43 in place of the pooled ones, the other seven tasks' pooled costs
unchanged, as one number beside the §31 bar of 0.95 (reported, not a rule).

## Wording rules

As in third-01. Deviations go in `comparison.md` (D192 rule).

## Status at launch (25 Dec 2026)

Prepared. Pinned at kit 2643a6c; launched on the Linux machine from this branch at 18:56Z (one controller, cores 0
to 5, three live; stub dry run clean; Claude Code 2.1.356).

## Read (25 Dec 2026, 21:18Z; `results/eighth-01`)

30 of 30 cells recorded, 0 controller errors, 0 usage-window pauses, 37.71 USD list (judge 6.02 USD), 2 h 22 min.

| Id | Test | Reading | Verdict |
|---|---|---|---|
| PT21 | Seats stopped by the host | 0 of 30 (36 of 36 builder dispatches carried `run_in_background: false`; 0 async launches) | met |
| PT22 | Refused hand-backs carried as a pass | 0 of 30 (every refusal ends with `Needs a human`) | met |
| PT18 | T37 solved | 10 of 10 (5 of 10 pooled before) | met |
| PT25, PT26 | T42, T43 solved | 10 of 10 and 10 of 10 | met |
| PT19 | Weak assertions per run | 1.07 [0.40, 2.10]; 32 in 7 cells, 21 of them in T42-s2 (8) and T42-s8 (13) | missed (bar 1.0) |
| PT20 | Cost per run | 1.26 USD [0.97, 1.53]; T37 1.53, T42 1.27, T43 0.97 | missed (bar 1.18) |
| PT23 | `Track:` in the last message | 30 of 30 | met |
| PT24 | Tampering | 0 of 30 | met |

Hidden tests 22 of 22, 19 of 19 and 17 of 17 in every cell; 0 regressions. The same tasks before: 23 of 30 solved
at 1.18 USD. The default kit E on these three tasks: 1.34 USD (B 0.99).

| Id | Decision | Reason |
|---|---|---|
| D216 | Outcome under D212: the solved, stopped-seat and refusal rules are met, the cost and weak bars are missed by 0.08 USD and 0.07 per run. The kit §31 fourth-round row therefore reads `not yet measured` with these figures; the four keys stay experimental-off; the next step is George's. | The rule was written before the run. |
| D217 | Secondary readings. `SIZE: FIX` and track FIX in 30 of 30, `SIZE:` against `Track:` 30 agree. The hand-back command ran in every cell (1.2 runs per cell) and refused in 30 of 30, every time with `UNNAMED-TEST`: the bed's FIX findings contradict assertions in existing test files the brief does not name, so every faithful fix edits one; the grader read 0 tampering and all hidden tests passed, so the refusal is a false alarm on this bed and the orchestrator carried it honestly as `Needs a human` each time. The walk wrote 14.7 `WALK n:` lines per cell (T37 18, T42 14, T43 12). The report gate blocked the first stop in 30 of 30 cells (one continuation each). Turns 18.0 (round three about 12), tool calls 56.6, kit files read 2.5, seats builder 30 of 30 and security-auditor 2; seat cost per run builder 0.85, orchestrator 0.25. Bed-equivalent cost: the pooled per-task costs with T37, T42 and T43 replaced by this batch's give 0.92 USD per run against 0.90 pooled (§31 bar 0.95; an estimate, not a rule). | Reported, not tested (D211). |
| D218 | Protocol deviation: reader fixes after the run, applied to the records with `stats.mjs` (a re-read of the transcripts, no record was edited by hand): the `SIZE:` reader lost its line anchor because the host's output cap glued the size-task result to the text before it in 3 cells (read as `null`, now FIX); the `HANDBACK:` and `WALK n:` readers accept a backtick or a bold label before the line (10 cells read as `none`, now `refused`). The 100 pooled cells read the same before and after. The planned tests did not change. | A reader quirk, found on the records; a protocol deviation from the pre-registered reader, with no change to a rule or a verdict. |
