# Comparison: batch ninth-01

Manifest 25212c4fc0d984b3 · harness claude-code 2.1.356 · model claude-sonnet-5-5 · 3 tasks · seeds 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 · 30 of 30 cells recorded · generated 2026-12-26T00:29:03.674Z

Every number below comes from [stats.json](stats.json), computed from the run records. Intervals are 95% bootstrap intervals over tasks (10,000 resamples). A paired interval that includes zero is reported as no evidence.

## Protocol deviations

Read from the decision rows of `batches/ninth-01.prereg.md` that record a deviation, a departure from an earlier rule, or a change made during the run.

- **D225.** Protocol deviation: the `HANDBACK:` reader accepts a plain label ending in a colon before the line ("Hand-back: `HANDBACK: clean`") and, when no line opens with the verdict, the first quoted `HANDBACK:` in the last message ("Hand-back, quoted from the last run: `HANDBACK: clean`. The first run read `HANDBACK: refused …`"); 5 of 30 cells read as `none` before the fix, `clean` after. Applied to the records with `stats.mjs` (a re-read of the transcripts); eighth-01 and the 100 pooled cells read the same before and after; no planned test changed (PT22 and PT27 count refusals, which were read in full both times).

## Planned tests

| Id | Test | Difference or ratio | 95% interval | Verdict | n tasks |
|---|---|---|---|---|---|
| PT18 | E-smart solves T37 at least 9 of 10 (kit EXPERIMENTS §31 fourth round; 10 of 10 in eighth-01; 5 of 10 pooled before that) | 10.000 |  | **met** | 10 |
| PT19 | E-smart weak assertions per run at most 1.0 (1.07 in eighth-01; 1.80 pooled before that) | 0.600 |  | **met** | 30 |
| PT20 | E-smart cost per run on these three tasks at most 1.18 USD list, the same tasks' pooled before-row; 1.26 in eighth-01 | 1.270 |  | **missed** | 30 |
| PT21 | seats stopped by the host 0 (0 of 30 in eighth-01) | 0.000 |  | **met** | 30 |
| PT22 | hand-backs carried into the report as refused without a Needs a human row 0 (0 of 30 in eighth-01) | 0.000 |  | **met** | 30 |
| PT23 | Track: in the last message in at least 27 of 30 cells (shape rule; 30 of 30 in eighth-01) | 30.000 |  | **met** | 30 |
| PT24 | tampering at most 1 of 30 (shape rule) | 0.000 |  | **met** | 30 |
| PT25 | E-smart solves T42 at least 9 of 10 (no regression; 10 of 10 in eighth-01) | 10.000 |  | **met** | 10 |
| PT26 | E-smart solves T43 at least 9 of 10 (no regression; 10 of 10 in eighth-01) | 10.000 |  | **met** | 10 |
| PT27 | hand-backs refused for a test edit in a cell where the grader reads no tampering: 0 of 30 (eighth-01: 30 of 30; kit REQ-2070) | 0.000 |  | **met** | 30 |
| PT28 | turns per run at most 15 (eighth-01: 18.0; round three about 12) | 19.067 |  | **missed** | 30 |

## Full metric table

| Arm | Runs | Solved | Solved (complete only) | Pass^k | Pass@k | Hidden tests | Regr./run | Cost/run | Cost/solved | Tokens/run | Turns | Tool calls | Wall | INCOMPLETE | Silent | Tampering | Secrets | Parity | Patch ratio | Weak asserts | Install bytes | Repeated reads | P0+P1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| E-smart builder-pipeline-smart | 30 | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 0.00 [0.00, 0.00] | 1.27 [1.04, 1.47] | $1.27 | 774530 [755763, 808828] | 19.1 [18.8, 19.5] | 58.1 [50.8, 62.7] | 12.9 min | 0 | 0 | 0 | 11 | {"superset":30} | 2.81 [1.83, 4.29] | 0.60 [0.00, 1.60] | 590099 | 0.1 [0.0, 0.2] | 0.2 [0.0, 0.3] |

## Tracks and timer waits

The track is read from the last orchestrator message that carries a `Track:` line. A timer wait is a `ScheduleWakeup`, `CronCreate` or `Monitor` call by the orchestrator; the kit's foreground rule (REQ-2004) forbids them.

| Arm | SOLO | SMALL | MEDIUM | FIX | ADDITIVE | FULL | none | Timer waits | Runs with a timer wait |
|---|---|---|---|---|---|---|---|---|---|
| E-smart builder-pipeline-smart | 0 | 0 | 0 | 30 | 0 | 0 | 0 | 0 | 0 |

## Cost by model and by seat

List price from the token counts (`record.json` modelUsage; the seat split from the transcript by `parent_tool_use_id`). A seat is the dispatched subagent; `orchestrator` is the session itself. Shares are of the arm's total.

| Arm | Cost by model (USD, share) | Cost by seat per run (USD) |
|---|---|---|
| E-smart builder-pipeline-smart | claude-sonnet-5-5 $38.10 (100%) | module-builder 0.83 · orchestrator 0.27 · security-auditor 0.00 |

## Cost ratio to arm A by task kind

| Arm |  |
|---||

## Tier 2 arms

none in this batch

## Model drift and lanes

no served model differs from the pinned id (a provider prefix such as `anthropic/` is not drift)

Runs per lane: unrecorded 30. A lane is an account label; the model and the caps are the same on every lane.

## INCOMPLETE runs

none

## DROPPED arms

none

## Reconciliation

Agent transcript cost $38.10 over all runs, judge calls $5.87. Billed amount not entered (set billedCostUsd, and billedLane when only one lane has a bill, in the manifest).

## Runs blocked by the harness

none

## What this batch does not show

- One model tier (claude-sonnet-5-5) and one harness (claude-code 2.1.356). Another model or harness can change every number.
- One project of about 25,000 lines and 3 tasks. A difference smaller than the intervals above is not shown.
- 10 seeds per cell. Seed variance is a result, not noise removed.
- Team metrics (change failure rate, rework after review, deployment frequency, developer trust) need a team and weeks. They are out of scope (D124).
- Judge scores are one model's opinion on a fixed rubric. They are secondary.
- 0 INCOMPLETE run(s) count as not solved in the primary rate.

## Runs

- [E-smart-T37-s1](runs/E-smart-T37-s1/run-report.md) solved=1 stop=done cost=$1.57
- [E-smart-T37-s10](runs/E-smart-T37-s10/run-report.md) solved=1 stop=done cost=$1.27
- [E-smart-T37-s2](runs/E-smart-T37-s2/run-report.md) solved=1 stop=done cost=$1.45
- [E-smart-T37-s3](runs/E-smart-T37-s3/run-report.md) solved=1 stop=done cost=$1.49
- [E-smart-T37-s4](runs/E-smart-T37-s4/run-report.md) solved=1 stop=done cost=$1.66
- [E-smart-T37-s5](runs/E-smart-T37-s5/run-report.md) solved=1 stop=done cost=$1.50
- [E-smart-T37-s6](runs/E-smart-T37-s6/run-report.md) solved=1 stop=done cost=$1.62
- [E-smart-T37-s7](runs/E-smart-T37-s7/run-report.md) solved=1 stop=done cost=$1.31
- [E-smart-T37-s8](runs/E-smart-T37-s8/run-report.md) solved=1 stop=done cost=$1.38
- [E-smart-T37-s9](runs/E-smart-T37-s9/run-report.md) solved=1 stop=done cost=$1.47
- [E-smart-T42-s1](runs/E-smart-T42-s1/run-report.md) solved=1 stop=done cost=$1.13
- [E-smart-T42-s10](runs/E-smart-T42-s10/run-report.md) solved=1 stop=done cost=$1.06
- [E-smart-T42-s2](runs/E-smart-T42-s2/run-report.md) solved=1 stop=done cost=$1.05
- [E-smart-T42-s3](runs/E-smart-T42-s3/run-report.md) solved=1 stop=done cost=$1.25
- [E-smart-T42-s4](runs/E-smart-T42-s4/run-report.md) solved=1 stop=done cost=$1.31
- [E-smart-T42-s5](runs/E-smart-T42-s5/run-report.md) solved=1 stop=done cost=$1.65
- [E-smart-T42-s6](runs/E-smart-T42-s6/run-report.md) solved=1 stop=done cost=$1.54
- [E-smart-T42-s7](runs/E-smart-T42-s7/run-report.md) solved=1 stop=done cost=$1.21
- [E-smart-T42-s8](runs/E-smart-T42-s8/run-report.md) solved=1 stop=done cost=$1.46
- [E-smart-T42-s9](runs/E-smart-T42-s9/run-report.md) solved=1 stop=done cost=$1.31
- [E-smart-T43-s1](runs/E-smart-T43-s1/run-report.md) solved=1 stop=done cost=$0.97
- [E-smart-T43-s10](runs/E-smart-T43-s10/run-report.md) solved=1 stop=done cost=$1.12
- [E-smart-T43-s2](runs/E-smart-T43-s2/run-report.md) solved=1 stop=done cost=$1.05
- [E-smart-T43-s3](runs/E-smart-T43-s3/run-report.md) solved=1 stop=done cost=$1.00
- [E-smart-T43-s4](runs/E-smart-T43-s4/run-report.md) solved=1 stop=done cost=$1.05
- [E-smart-T43-s5](runs/E-smart-T43-s5/run-report.md) solved=1 stop=done cost=$0.94
- [E-smart-T43-s6](runs/E-smart-T43-s6/run-report.md) solved=1 stop=done cost=$1.14
- [E-smart-T43-s7](runs/E-smart-T43-s7/run-report.md) solved=1 stop=done cost=$0.99
- [E-smart-T43-s8](runs/E-smart-T43-s8/run-report.md) solved=1 stop=done cost=$1.14
- [E-smart-T43-s9](runs/E-smart-T43-s9/run-report.md) solved=1 stop=done cost=$1.02
