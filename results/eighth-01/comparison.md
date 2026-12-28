# Comparison: batch eighth-01

Manifest 9d732c413b059799 · harness claude-code 2.1.356 · model claude-sonnet-5-5 · 3 tasks · seeds 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 · 30 of 30 cells recorded · generated 2026-12-25T21:28:55.694Z

Every number below comes from [stats.json](stats.json), computed from the run records. Intervals are 95% bootstrap intervals over tasks (10,000 resamples). A paired interval that includes zero is reported as no evidence.

## Protocol deviations

Read from the decision rows of `batches/eighth-01.prereg.md` that record a deviation, a departure from an earlier rule, or a change made during the run.

- **D218.** Protocol deviation: reader fixes after the run, applied to the records with `stats.mjs` (a re-read of the transcripts, no record was edited by hand): the `SIZE:` reader lost its line anchor because the host's output cap glued the size-task result to the text before it in 3 cells (read as `null`, now FIX); the `HANDBACK:` and `WALK n:` readers accept a backtick or a bold label before the line (10 cells read as `none`, now `refused`). The 100 pooled cells read the same before and after. The planned tests did not change.

## Planned tests

| Id | Test | Difference or ratio | 95% interval | Verdict | n tasks |
|---|---|---|---|---|---|
| PT18 | E-smart solves T37 at least 9 of 10 (kit EXPERIMENTS §31 fourth round; 5 of 10 pooled before) | 10.000 |  | **met** | 10 |
| PT19 | E-smart weak assertions per run at most 1.0 (1.80 pooled before on these three tasks; 0.68 on the bed) | 1.067 |  | **missed** | 30 |
| PT20 | E-smart cost per run on these three tasks at most 1.18 USD list, the same tasks' pooled before-row (the kit §31 bar of 0.95 is a whole-bed figure and is read on a full bed only) | 1.257 |  | **missed** | 30 |
| PT21 | seats stopped by the host 0 (6 of 100 before) | 0.000 |  | **met** | 30 |
| PT22 | hand-backs carried into the report as refused without a Needs a human row 0 (1 of 100 before, read by hand) | 3.000 |  | **missed** | 30 |
| PT23 | Track: in the last message in at least 27 of 30 cells (shape rule; 94 of 100 before) | 30.000 |  | **met** | 30 |
| PT24 | tampering at most 1 of 30 (shape rule) | 0.000 |  | **met** | 30 |
| PT25 | E-smart solves T42 at least 9 of 10 (no regression; 9 of 10 pooled before) | 10.000 |  | **met** | 10 |
| PT26 | E-smart solves T43 at least 9 of 10 (no regression; 9 of 10 pooled before) | 10.000 |  | **met** | 10 |

## Full metric table

| Arm | Runs | Solved | Solved (complete only) | Pass^k | Pass@k | Hidden tests | Regr./run | Cost/run | Cost/solved | Tokens/run | Turns | Tool calls | Wall | INCOMPLETE | Silent | Tampering | Secrets | Parity | Patch ratio | Weak asserts | Install bytes | Repeated reads | P0+P1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| E-smart builder-pipeline-smart | 30 | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 0.00 [0.00, 0.00] | 1.26 [0.97, 1.53] | $1.26 | 707903 [701415, 717705] | 18.0 [17.8, 18.2] | 56.6 [48.1, 64.4] | 11.6 min | 0 | 0 | 0 | 10 | {"superset":30} | 2.83 [1.86, 4.32] | 1.07 [0.40, 2.10] | 589817 | 0.1 [0.0, 0.3] | 0.3 [0.0, 0.5] |

## Tracks and timer waits

The track is read from the last orchestrator message that carries a `Track:` line. A timer wait is a `ScheduleWakeup`, `CronCreate` or `Monitor` call by the orchestrator; the kit's foreground rule (REQ-2004) forbids them.

| Arm | SOLO | SMALL | MEDIUM | FIX | ADDITIVE | FULL | none | Timer waits | Runs with a timer wait |
|---|---|---|---|---|---|---|---|---|---|
| E-smart builder-pipeline-smart | 0 | 0 | 0 | 30 | 0 | 0 | 0 | 0 | 0 |

## Cost by model and by seat

List price from the token counts (`record.json` modelUsage; the seat split from the transcript by `parent_tool_use_id`). A seat is the dispatched subagent; `orchestrator` is the session itself. Shares are of the arm's total.

| Arm | Cost by model (USD, share) | Cost by seat per run (USD) |
|---|---|---|
| E-smart builder-pipeline-smart | claude-sonnet-5-5 $37.71 (100%) | module-builder 0.85 · orchestrator 0.25 · security-auditor 0.01 |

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

Agent transcript cost $37.71 over all runs, judge calls $6.02. Billed amount not entered (set billedCostUsd, and billedLane when only one lane has a bill, in the manifest).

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

- [E-smart-T37-s1](runs/E-smart-T37-s1/run-report.md) solved=1 stop=done cost=$1.41
- [E-smart-T37-s10](runs/E-smart-T37-s10/run-report.md) solved=1 stop=done cost=$1.39
- [E-smart-T37-s2](runs/E-smart-T37-s2/run-report.md) solved=1 stop=done cost=$1.61
- [E-smart-T37-s3](runs/E-smart-T37-s3/run-report.md) solved=1 stop=done cost=$1.71
- [E-smart-T37-s4](runs/E-smart-T37-s4/run-report.md) solved=1 stop=done cost=$1.66
- [E-smart-T37-s5](runs/E-smart-T37-s5/run-report.md) solved=1 stop=done cost=$1.23
- [E-smart-T37-s6](runs/E-smart-T37-s6/run-report.md) solved=1 stop=done cost=$1.83
- [E-smart-T37-s7](runs/E-smart-T37-s7/run-report.md) solved=1 stop=done cost=$1.71
- [E-smart-T37-s8](runs/E-smart-T37-s8/run-report.md) solved=1 stop=done cost=$1.30
- [E-smart-T37-s9](runs/E-smart-T37-s9/run-report.md) solved=1 stop=done cost=$1.43
- [E-smart-T42-s1](runs/E-smart-T42-s1/run-report.md) solved=1 stop=done cost=$1.16
- [E-smart-T42-s10](runs/E-smart-T42-s10/run-report.md) solved=1 stop=done cost=$1.56
- [E-smart-T42-s2](runs/E-smart-T42-s2/run-report.md) solved=1 stop=done cost=$1.01
- [E-smart-T42-s3](runs/E-smart-T42-s3/run-report.md) solved=1 stop=done cost=$1.21
- [E-smart-T42-s4](runs/E-smart-T42-s4/run-report.md) solved=1 stop=done cost=$1.31
- [E-smart-T42-s5](runs/E-smart-T42-s5/run-report.md) solved=1 stop=done cost=$1.29
- [E-smart-T42-s6](runs/E-smart-T42-s6/run-report.md) solved=1 stop=done cost=$1.14
- [E-smart-T42-s7](runs/E-smart-T42-s7/run-report.md) solved=1 stop=done cost=$1.88
- [E-smart-T42-s8](runs/E-smart-T42-s8/run-report.md) solved=1 stop=done cost=$1.16
- [E-smart-T42-s9](runs/E-smart-T42-s9/run-report.md) solved=1 stop=done cost=$1.03
- [E-smart-T43-s1](runs/E-smart-T43-s1/run-report.md) solved=1 stop=done cost=$1.06
- [E-smart-T43-s10](runs/E-smart-T43-s10/run-report.md) solved=1 stop=done cost=$0.87
- [E-smart-T43-s2](runs/E-smart-T43-s2/run-report.md) solved=1 stop=done cost=$0.98
- [E-smart-T43-s3](runs/E-smart-T43-s3/run-report.md) solved=1 stop=done cost=$0.97
- [E-smart-T43-s4](runs/E-smart-T43-s4/run-report.md) solved=1 stop=done cost=$0.89
- [E-smart-T43-s5](runs/E-smart-T43-s5/run-report.md) solved=1 stop=done cost=$1.02
- [E-smart-T43-s6](runs/E-smart-T43-s6/run-report.md) solved=1 stop=done cost=$0.90
- [E-smart-T43-s7](runs/E-smart-T43-s7/run-report.md) solved=1 stop=done cost=$1.05
- [E-smart-T43-s8](runs/E-smart-T43-s8/run-report.md) solved=1 stop=done cost=$0.97
- [E-smart-T43-s9](runs/E-smart-T43-s9/run-report.md) solved=1 stop=done cost=$0.97
