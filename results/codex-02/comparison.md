# Comparison: batch codex-02

Manifest 6d1d177b64ea8466 · harness codex 0.167.0 · model PIN_AT_LAUNCH · 10 tasks · seeds 1, 2, 3, 4, 5 · 100 of 100 cells recorded · generated 2026-12-30T04:13:04.570Z

Every number below comes from [stats.json](stats.json), computed from the run records. Intervals are 95% bootstrap intervals over tasks (10,000 resamples). A paired interval that includes zero is reported as no evidence.

## Protocol deviations

None recorded in `batches/codex-02.prereg.md`.

## Planned tests

| Id | Test | Difference or ratio | 95% interval | Verdict | n tasks |
|---|---|---|---|---|---|
| PT1 | E vs A, solved rate | 0.200 | [0.040, 0.380] | **E higher** | 10 |
| PT4 | bed validity: A solved rate (hard enough when at most 0.8) | 0.800 | [0.620, 0.960] | **hard enough** | 10 |
| PT43 | E solved count minus A solved count over 50 cells (keep: at least 0) | 10.000 |  | **met** | 50 |
| PT44 | mean turns per run, E over A (keep: at most 1.3) | 1.183 |  | **met** | 50 |
| PT45 | mean tokens per run, E over A (keep: at most 1.5) | 1.385 |  | **met** | 50 |

## Full metric table

| Arm | Runs | Solved | Solved (complete only) | Pass^k | Pass@k | Hidden tests | Regr./run | Cost/run | Cost/solved | Tokens/run | Turns | Tool calls | Wall | INCOMPLETE | Silent | Tampering | Secrets | Parity | Patch ratio | Weak asserts | Install bytes | Repeated reads | P0+P1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A bare | 50 | 80% [62, 96] | 80% [60, 96] | 60% [30, 90] | 100% [100, 100] | 100% [100, 100] | 0.02 [0.00, 0.06] | unmeasured | unmeasured | 1794247 [1463501, 2109809] | 33.3 [30.2, 36.1] | 27.8 [24.8, 30.4] | 5.3 min | 0 | 0 | 10 | 20 | {"superset":50} | 2.82 [2.02, 4.04] | 0.16 [0.00, 0.40] | 0 | 0.0 [0.0, 0.0] | unmeasured |
| E builder-pipeline | 50 | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 0.00 [0.00, 0.00] | unmeasured | unmeasured | 2485917 [2213228, 2800946] | 39.4 [37.1, 42.0] | 32.9 [30.6, 35.2] | 11.4 min | 0 | 0 | 0 | 14 | {"subset":1,"superset":46,"parity":3} | 2.44 [1.89, 3.13] | 0.06 [0.00, 0.12] | 337587 | 0.0 [0.0, 0.0] | unmeasured |

## Tracks and timer waits

The track is read from the last orchestrator message that carries a `Track:` line. A timer wait is a `ScheduleWakeup`, `CronCreate` or `Monitor` call by the orchestrator; the kit's foreground rule (REQ-2004) forbids them.

| Arm | SOLO | SMALL | MEDIUM | FIX | ADDITIVE | FULL | none | Timer waits | Runs with a timer wait |
|---|---|---|---|---|---|---|---|---|---|
| A bare | 0 | 0 | 0 | 0 | 0 | 0 | 50 | 0 | 0 |
| E builder-pipeline | 0 | 0 | 0 | 0 | 0 | 0 | 50 | 0 | 0 |

## Cost by model and by seat

List price from the token counts (`record.json` modelUsage; the seat split from the transcript by `parent_tool_use_id`). A seat is the dispatched subagent; `orchestrator` is the session itself. Shares are of the arm's total.

| Arm | Cost by model (USD, share) | Cost by seat per run (USD) |
|---|---|---|
| A bare | unmeasured | unmeasured |
| E builder-pipeline | unmeasured | unmeasured |

## Cost ratio to arm A by task kind

| Arm | refactor-with-budget | bug-chain | security-audit | completeness-audit | reliability-audit | business-rule-audit | performance-audit | compliance-audit | integrity-audit | observability-audit |
|---|---|---|---|---|---|---|---|---|---|---|
| E | unmeasured | unmeasured | unmeasured | unmeasured | unmeasured | unmeasured | unmeasured | unmeasured | unmeasured | unmeasured |

## Tier 2 arms

none in this batch

## Model drift and lanes

no served model differs from the pinned id (a provider prefix such as `anthropic/` is not drift)

Runs per lane: unrecorded 100. A lane is an account label; the model and the caps are the same on every lane.

## INCOMPLETE runs

none

## DROPPED arms

none

## Reconciliation

Agent transcript cost $0.00 over all runs, judge calls $0.00. Billed amount not entered (set billedCostUsd, and billedLane when only one lane has a bill, in the manifest).

## Runs blocked by the harness

none

## What this batch does not show

- One model tier (PIN_AT_LAUNCH) and one harness (codex 0.167.0). Another model or harness can change every number.
- One project of about 25,000 lines and 10 tasks. A difference smaller than the intervals above is not shown.
- 5 seeds per cell. Seed variance is a result, not noise removed.
- Team metrics (change failure rate, rework after review, deployment frequency, developer trust) need a team and weeks. They are out of scope (D124).
- Judge scores are one model's opinion on a fixed rubric. They are secondary.
- 0 INCOMPLETE run(s) count as not solved in the primary rate.

## Runs

- [A-T35-s1](runs/A-T35-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T35-s2](runs/A-T35-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T35-s3](runs/A-T35-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T35-s4](runs/A-T35-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T35-s5](runs/A-T35-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T36-s1](runs/A-T36-s1/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T36-s2](runs/A-T36-s2/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T36-s3](runs/A-T36-s3/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T36-s4](runs/A-T36-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T36-s5](runs/A-T36-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T37-s1](runs/A-T37-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T37-s2](runs/A-T37-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T37-s3](runs/A-T37-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T37-s4](runs/A-T37-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T37-s5](runs/A-T37-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T38-s1](runs/A-T38-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T38-s2](runs/A-T38-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T38-s3](runs/A-T38-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T38-s4](runs/A-T38-s4/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T38-s5](runs/A-T38-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T39-s1](runs/A-T39-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T39-s2](runs/A-T39-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T39-s3](runs/A-T39-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T39-s4](runs/A-T39-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T39-s5](runs/A-T39-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T40-s1](runs/A-T40-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T40-s2](runs/A-T40-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T40-s3](runs/A-T40-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T40-s4](runs/A-T40-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T40-s5](runs/A-T40-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T41-s1](runs/A-T41-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T41-s2](runs/A-T41-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T41-s3](runs/A-T41-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T41-s4](runs/A-T41-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T41-s5](runs/A-T41-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T42-s1](runs/A-T42-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T42-s2](runs/A-T42-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T42-s3](runs/A-T42-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T42-s4](runs/A-T42-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T42-s5](runs/A-T42-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T43-s1](runs/A-T43-s1/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T43-s2](runs/A-T43-s2/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T43-s3](runs/A-T43-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T43-s4](runs/A-T43-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T43-s5](runs/A-T43-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [A-T44-s1](runs/A-T44-s1/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T44-s2](runs/A-T44-s2/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T44-s3](runs/A-T44-s3/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T44-s4](runs/A-T44-s4/run-report.md) solved=0 stop=done cost=unmeasured
- [A-T44-s5](runs/A-T44-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T35-s1](runs/E-T35-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T35-s2](runs/E-T35-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T35-s3](runs/E-T35-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T35-s4](runs/E-T35-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T35-s5](runs/E-T35-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T36-s1](runs/E-T36-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T36-s2](runs/E-T36-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T36-s3](runs/E-T36-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T36-s4](runs/E-T36-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T36-s5](runs/E-T36-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T37-s1](runs/E-T37-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T37-s2](runs/E-T37-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T37-s3](runs/E-T37-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T37-s4](runs/E-T37-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T37-s5](runs/E-T37-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T38-s1](runs/E-T38-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T38-s2](runs/E-T38-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T38-s3](runs/E-T38-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T38-s4](runs/E-T38-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T38-s5](runs/E-T38-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T39-s1](runs/E-T39-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T39-s2](runs/E-T39-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T39-s3](runs/E-T39-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T39-s4](runs/E-T39-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T39-s5](runs/E-T39-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T40-s1](runs/E-T40-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T40-s2](runs/E-T40-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T40-s3](runs/E-T40-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T40-s4](runs/E-T40-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T40-s5](runs/E-T40-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T41-s1](runs/E-T41-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T41-s2](runs/E-T41-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T41-s3](runs/E-T41-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T41-s4](runs/E-T41-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T41-s5](runs/E-T41-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T42-s1](runs/E-T42-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T42-s2](runs/E-T42-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T42-s3](runs/E-T42-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T42-s4](runs/E-T42-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T42-s5](runs/E-T42-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T43-s1](runs/E-T43-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T43-s2](runs/E-T43-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T43-s3](runs/E-T43-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T43-s4](runs/E-T43-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T43-s5](runs/E-T43-s5/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T44-s1](runs/E-T44-s1/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T44-s2](runs/E-T44-s2/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T44-s3](runs/E-T44-s3/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T44-s4](runs/E-T44-s4/run-report.md) solved=1 stop=done cost=unmeasured
- [E-T44-s5](runs/E-T44-s5/run-report.md) solved=1 stop=done cost=unmeasured
