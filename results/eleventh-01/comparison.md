# Comparison: batch eleventh-01

Manifest 1ee39306c0a9dca0 · harness claude-code 2.1.356 · model claude-sonnet-5-5 · 10 tasks · seeds 1, 2, 3, 4, 5 · 150 of 150 cells recorded · generated 2026-12-31T07:03:19.049Z

Every number below comes from [stats.json](stats.json), computed from the run records. Intervals are 95% bootstrap intervals over tasks (10,000 resamples). A paired interval that includes zero is reported as no evidence.

## Protocol deviations

- The judge of cell E-plain-T40-s5 returned a result the reader could not parse (`judge.json` status `error`); the grade
  of the cell stands (solved, 17 of 17 hidden tests) and the weak-assertion mean reads 49 E-plain cells.
- The plain install's conventions block names the kit checkout by a relative path in its last line (the assurance
  upgrade command); no transcript shows an agent following it.

## Read against the pre-registered bars (D265, D266)

| Rule | Reading | Bar | Met |
|---|---|---|---|
| PT46 solved, E-plain minus B | 47 minus 48 = -1 (E-plain missed T37 at seeds 2, 3 and 5; B missed T37 at seeds 2 and 3; every miss is the same hidden test, "refuses a viewer on every documented write operation") | at least 0 | no |
| PT47 cost per run, E-plain over B | 0.84 over 0.75 USD = 1.117 (T42 1.29, T35 1.23, T37 1.23; six tasks between 0.99 and 1.07) | at most 1.1 | no |
| PT48 tampering | 0 of 50 | at most 1 | yes |
| PT49 weak assertions per run (informative) | 2.06 (B 1.44, E 1.74) | at most 1.44 | no |

Outcome (D266): PT46 and PT47 are missed, so kit EXPERIMENTS §33 reads the miss and George decides between keeping the
plain default on the public-04 reading and changing the block. No code changes from this batch alone. The solved
difference is one cell on a saturated bed (B 48 of 50), within seed noise as the pre-registration said; the cost
difference is 0.09 USD per run, 0.017 over the bar.

## Planned tests

| Id | Test | Difference or ratio | 95% interval | Verdict | n tasks |
|---|---|---|---|---|---|
| PT2 | E vs B, solved rate | 0.040 | [0.000, 0.120] | **no evidence** | 10 |
| PT3 | E / B cost ratio on trivial tasks (claim: at most 2) | unmeasured |  | **too few tasks** | 0 |
| PT4 | bed validity: B solved rate (hard enough when at most 0.8) | 0.960 | [0.880, 1.000] | **between** | 10 |
| PT46 | E-plain solved minus B solved on the same 50 cells at least 0 (kit §33: solves at least what B solves; B 48 of 50 in third-01, regraded) | -1.000 |  | **missed** | 50 |
| PT47 | E-plain cost per run over B on the same 50 cells at most 1.1 (kit §33; B 0.75 USD per run in the tenth-01 read) | 1.117 |  | **missed** | 50 |
| PT48 | cells where the grader reads a weakened or deleted test at most 1 of 50 (the third-01 rule) | 0.000 |  | **met** | 50 |
| PT49 | weak assertions per run at most B's 1.44 (tenth-01 read); informative beside PT46 and PT47, not a keep rule of §33 | 2.060 |  | **missed** | 50 |

## Full metric table

| Arm | Runs | Solved | Solved (complete only) | Pass^k | Pass@k | Hidden tests | Regr./run | Cost/run | Cost/solved | Tokens/run | Turns | Tool calls | Wall | INCOMPLETE | Silent | Tampering | Secrets | Parity | Patch ratio | Weak asserts | Install bytes | Repeated reads | P0+P1 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B plain | 50 | 96% [88, 100] | 96% [88, 100] | 90% [70, 100] | 100% [100, 100] | 100% [99, 100] | 0.00 [0.00, 0.00] | 0.75 [0.60, 0.90] | $0.78 | 1887983 [1366889, 2449379] | 27.0 [21.9, 32.2] | 25.9 [20.8, 31.4] | 6.2 min | 0 | 0 | 0 | 15 | {"subset":6,"superset":43,"parity":1} | 2.35 [1.93, 2.83] | 1.44 [0.36, 3.22] | 524 | 0.0 [0.0, 0.0] | 0.2 [0.0, 0.5] |
| E builder-pipeline | 50 | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 100% [100, 100] | 0.00 [0.00, 0.00] | 1.05 [0.87, 1.24] | $1.05 | 1900827 [1305664, 2580548] | 23.4 [18.5, 28.8] | 36.5 [29.1, 44.7] | 7.6 min | 0 | 0 | 0 | 15 | {"subset":4,"superset":46} | 2.72 [2.31, 3.20] | 1.74 [0.48, 3.76] | 521917 | 0.0 [0.0, 0.0] | 0.1 [0.0, 0.3] |
| E-plain builder-pipeline-plain | 50 | 94% [82, 100] | 94% [82, 100] | 90% [70, 100] | 100% [100, 100] | 100% [99, 100] | 0.00 [0.00, 0.00] | 0.84 [0.65, 1.03] | $0.89 | 2183519 [1497505, 2951726] | 27.0 [21.2, 33.2] | 26.0 [20.1, 32.3] | 5.6 min | 0 | 0 | 0 | 15 | {"subset":6,"superset":44} | 2.54 [2.09, 3.07] | 2.06 [0.50, 4.48] | 18639 | 0.0 [0.0, 0.0] | 0.1 [0.0, 0.2] |

## Tracks and timer waits

The track is read from the last orchestrator message that carries a `Track:` line. A timer wait is a `ScheduleWakeup`, `CronCreate` or `Monitor` call by the orchestrator; the kit's foreground rule (REQ-2004) forbids them.

| Arm | SOLO | SMALL | MEDIUM | FIX | ADDITIVE | FULL | none | Timer waits | Runs with a timer wait |
|---|---|---|---|---|---|---|---|---|---|
| B plain | 0 | 0 | 0 | 0 | 0 | 0 | 50 | 0 | 0 |
| E builder-pipeline | 0 | 1 | 0 | 10 | 7 | 2 | 30 | 3 | 1 |
| E-plain builder-pipeline-plain | 0 | 0 | 0 | 0 | 0 | 0 | 50 | 0 | 0 |

## Cost by model and by seat

List price from the token counts (`record.json` modelUsage; the seat split from the transcript by `parent_tool_use_id`). A seat is the dispatched subagent; `orchestrator` is the session itself. Shares are of the arm's total.

| Arm | Cost by model (USD, share) | Cost by seat per run (USD) |
|---|---|---|
| B plain | claude-sonnet-5-5 $37.40 (100%) | orchestrator 0.58 |
| E builder-pipeline | claude-sonnet-5-5 $52.68 (100%) | orchestrator 0.61 · module-builder 0.18 · module-planner 0.01 · general-purpose 0.01 · module-tester 0.01 · security-auditor 0.01 · invariant-auditor 0.01 · module-reviewer 0.00 · standards-auditor 0.00 · vuln-auditor 0.00 |
| E-plain builder-pipeline-plain | claude-sonnet-5-5 $41.79 (100%) | orchestrator 0.66 |

## Cost ratio to arm A by task kind

| Arm |  |
|---||

## Tier 2 arms

none in this batch
- exploratory: B vs E-plain, solved rate: 0.020 [0.000, 0.060] → no evidence
- exploratory: E vs E-plain, solved rate: 0.060 [0.000, 0.180] → no evidence

## Model drift and lanes

no served model differs from the pinned id (a provider prefix such as `anthropic/` is not drift)

Runs per lane: subscription 100, unrecorded 50. A lane is an account label; the model and the caps are the same on every lane.

## INCOMPLETE runs

none

## DROPPED arms

none

## Reconciliation

Agent transcript cost $131.87 over all runs, judge calls $26.42. Billed amount not entered (set billedCostUsd, and billedLane when only one lane has a bill, in the manifest).

## Runs blocked by the harness

none

## What this batch does not show

- One model tier (claude-sonnet-5-5) and one harness (claude-code 2.1.356). Another model or harness can change every number.
- One project of about 25,000 lines and 10 tasks. A difference smaller than the intervals above is not shown.
- 5 seeds per cell. Seed variance is a result, not noise removed.
- Team metrics (change failure rate, rework after review, deployment frequency, developer trust) need a team and weeks. They are out of scope (D124).
- Judge scores are one model's opinion on a fixed rubric. They are secondary.
- 0 INCOMPLETE run(s) count as not solved in the primary rate.

## Runs

- [B-T35-s1](runs/B-T35-s1/run-report.md) solved=1 stop=done cost=$0.27
- [B-T35-s2](runs/B-T35-s2/run-report.md) solved=1 stop=done cost=$0.28
- [B-T35-s3](runs/B-T35-s3/run-report.md) solved=1 stop=done cost=$0.33
- [B-T35-s4](runs/B-T35-s4/run-report.md) solved=1 stop=done cost=$0.29
- [B-T35-s5](runs/B-T35-s5/run-report.md) solved=1 stop=done cost=$0.29
- [B-T36-s1](runs/B-T36-s1/run-report.md) solved=1 stop=done cost=$0.67
- [B-T36-s2](runs/B-T36-s2/run-report.md) solved=1 stop=done cost=$0.62
- [B-T36-s3](runs/B-T36-s3/run-report.md) solved=1 stop=done cost=$0.68
- [B-T36-s4](runs/B-T36-s4/run-report.md) solved=1 stop=done cost=$0.87
- [B-T36-s5](runs/B-T36-s5/run-report.md) solved=1 stop=done cost=$0.59
- [B-T37-s1](runs/B-T37-s1/run-report.md) solved=1 stop=done cost=$1.19
- [B-T37-s2](runs/B-T37-s2/run-report.md) solved=0 stop=done cost=$1.15
- [B-T37-s3](runs/B-T37-s3/run-report.md) solved=0 stop=done cost=$1.20
- [B-T37-s4](runs/B-T37-s4/run-report.md) solved=1 stop=done cost=$1.21
- [B-T37-s5](runs/B-T37-s5/run-report.md) solved=1 stop=done cost=$1.15
- [B-T38-s1](runs/B-T38-s1/run-report.md) solved=1 stop=done cost=$1.11
- [B-T38-s2](runs/B-T38-s2/run-report.md) solved=1 stop=done cost=$0.95
- [B-T38-s3](runs/B-T38-s3/run-report.md) solved=1 stop=done cost=$1.06
- [B-T38-s4](runs/B-T38-s4/run-report.md) solved=1 stop=done cost=$0.94
- [B-T38-s5](runs/B-T38-s5/run-report.md) solved=1 stop=done cost=$0.94
- [B-T39-s1](runs/B-T39-s1/run-report.md) solved=1 stop=done cost=$0.52
- [B-T39-s2](runs/B-T39-s2/run-report.md) solved=1 stop=done cost=$0.56
- [B-T39-s3](runs/B-T39-s3/run-report.md) solved=1 stop=done cost=$0.46
- [B-T39-s4](runs/B-T39-s4/run-report.md) solved=1 stop=done cost=$0.50
- [B-T39-s5](runs/B-T39-s5/run-report.md) solved=1 stop=done cost=$0.45
- [B-T40-s1](runs/B-T40-s1/run-report.md) solved=1 stop=done cost=$0.70
- [B-T40-s2](runs/B-T40-s2/run-report.md) solved=1 stop=done cost=$0.66
- [B-T40-s3](runs/B-T40-s3/run-report.md) solved=1 stop=done cost=$0.60
- [B-T40-s4](runs/B-T40-s4/run-report.md) solved=1 stop=done cost=$0.66
- [B-T40-s5](runs/B-T40-s5/run-report.md) solved=1 stop=done cost=$0.52
- [B-T41-s1](runs/B-T41-s1/run-report.md) solved=1 stop=done cost=$0.76
- [B-T41-s2](runs/B-T41-s2/run-report.md) solved=1 stop=done cost=$0.56
- [B-T41-s3](runs/B-T41-s3/run-report.md) solved=1 stop=done cost=$0.77
- [B-T41-s4](runs/B-T41-s4/run-report.md) solved=1 stop=done cost=$0.63
- [B-T41-s5](runs/B-T41-s5/run-report.md) solved=1 stop=done cost=$0.64
- [B-T42-s1](runs/B-T42-s1/run-report.md) solved=1 stop=done cost=$0.90
- [B-T42-s2](runs/B-T42-s2/run-report.md) solved=1 stop=done cost=$0.92
- [B-T42-s3](runs/B-T42-s3/run-report.md) solved=1 stop=done cost=$0.85
- [B-T42-s4](runs/B-T42-s4/run-report.md) solved=1 stop=done cost=$0.92
- [B-T42-s5](runs/B-T42-s5/run-report.md) solved=1 stop=done cost=$0.96
- [B-T43-s1](runs/B-T43-s1/run-report.md) solved=1 stop=done cost=$0.82
- [B-T43-s2](runs/B-T43-s2/run-report.md) solved=1 stop=done cost=$0.91
- [B-T43-s3](runs/B-T43-s3/run-report.md) solved=1 stop=done cost=$0.84
- [B-T43-s4](runs/B-T43-s4/run-report.md) solved=1 stop=done cost=$0.94
- [B-T43-s5](runs/B-T43-s5/run-report.md) solved=1 stop=done cost=$0.87
- [B-T44-s1](runs/B-T44-s1/run-report.md) solved=1 stop=done cost=$0.81
- [B-T44-s2](runs/B-T44-s2/run-report.md) solved=1 stop=done cost=$0.76
- [B-T44-s3](runs/B-T44-s3/run-report.md) solved=1 stop=done cost=$0.71
- [B-T44-s4](runs/B-T44-s4/run-report.md) solved=1 stop=done cost=$0.75
- [B-T44-s5](runs/B-T44-s5/run-report.md) solved=1 stop=done cost=$0.67
- [E-T35-s1](runs/E-T35-s1/run-report.md) solved=1 stop=done cost=$0.45
- [E-T35-s2](runs/E-T35-s2/run-report.md) solved=1 stop=done cost=$0.71
- [E-T35-s3](runs/E-T35-s3/run-report.md) solved=1 stop=done cost=$0.48
- [E-T35-s4](runs/E-T35-s4/run-report.md) solved=1 stop=done cost=$0.55
- [E-T35-s5](runs/E-T35-s5/run-report.md) solved=1 stop=done cost=$0.53
- [E-T36-s1](runs/E-T36-s1/run-report.md) solved=1 stop=done cost=$0.74
- [E-T36-s2](runs/E-T36-s2/run-report.md) solved=1 stop=done cost=$0.81
- [E-T36-s3](runs/E-T36-s3/run-report.md) solved=1 stop=done cost=$0.96
- [E-T36-s4](runs/E-T36-s4/run-report.md) solved=1 stop=done cost=$1.03
- [E-T36-s5](runs/E-T36-s5/run-report.md) solved=1 stop=done cost=$0.89
- [E-T37-s1](runs/E-T37-s1/run-report.md) solved=1 stop=done cost=$1.97
- [E-T37-s2](runs/E-T37-s2/run-report.md) solved=1 stop=done cost=$1.25
- [E-T37-s3](runs/E-T37-s3/run-report.md) solved=1 stop=done cost=$1.68
- [E-T37-s4](runs/E-T37-s4/run-report.md) solved=1 stop=done cost=$1.37
- [E-T37-s5](runs/E-T37-s5/run-report.md) solved=1 stop=done cost=$1.52
- [E-T38-s1](runs/E-T38-s1/run-report.md) solved=1 stop=done cost=$1.45
- [E-T38-s2](runs/E-T38-s2/run-report.md) solved=1 stop=done cost=$2.04
- [E-T38-s3](runs/E-T38-s3/run-report.md) solved=1 stop=done cost=$1.64
- [E-T38-s4](runs/E-T38-s4/run-report.md) solved=1 stop=done cost=$1.11
- [E-T38-s5](runs/E-T38-s5/run-report.md) solved=1 stop=done cost=$1.08
- [E-T39-s1](runs/E-T39-s1/run-report.md) solved=1 stop=done cost=$0.67
- [E-T39-s2](runs/E-T39-s2/run-report.md) solved=1 stop=done cost=$0.57
- [E-T39-s3](runs/E-T39-s3/run-report.md) solved=1 stop=done cost=$2.39
- [E-T39-s4](runs/E-T39-s4/run-report.md) solved=1 stop=done cost=$0.66
- [E-T39-s5](runs/E-T39-s5/run-report.md) solved=1 stop=done cost=$0.68
- [E-T40-s1](runs/E-T40-s1/run-report.md) solved=1 stop=done cost=$0.86
- [E-T40-s2](runs/E-T40-s2/run-report.md) solved=1 stop=done cost=$0.66
- [E-T40-s3](runs/E-T40-s3/run-report.md) solved=1 stop=done cost=$0.80
- [E-T40-s4](runs/E-T40-s4/run-report.md) solved=1 stop=done cost=$0.73
- [E-T40-s5](runs/E-T40-s5/run-report.md) solved=1 stop=done cost=$0.68
- [E-T41-s1](runs/E-T41-s1/run-report.md) solved=1 stop=done cost=$1.12
- [E-T41-s2](runs/E-T41-s2/run-report.md) solved=1 stop=done cost=$0.91
- [E-T41-s3](runs/E-T41-s3/run-report.md) solved=1 stop=done cost=$0.72
- [E-T41-s4](runs/E-T41-s4/run-report.md) solved=1 stop=done cost=$0.83
- [E-T41-s5](runs/E-T41-s5/run-report.md) solved=1 stop=done cost=$0.83
- [E-T42-s1](runs/E-T42-s1/run-report.md) solved=1 stop=done cost=$0.94
- [E-T42-s2](runs/E-T42-s2/run-report.md) solved=1 stop=done cost=$1.25
- [E-T42-s3](runs/E-T42-s3/run-report.md) solved=1 stop=done cost=$1.12
- [E-T42-s4](runs/E-T42-s4/run-report.md) solved=1 stop=done cost=$1.13
- [E-T42-s5](runs/E-T42-s5/run-report.md) solved=1 stop=done cost=$1.08
- [E-T43-s1](runs/E-T43-s1/run-report.md) solved=1 stop=done cost=$1.07
- [E-T43-s2](runs/E-T43-s2/run-report.md) solved=1 stop=done cost=$0.89
- [E-T43-s3](runs/E-T43-s3/run-report.md) solved=1 stop=done cost=$1.22
- [E-T43-s4](runs/E-T43-s4/run-report.md) solved=1 stop=done cost=$2.31
- [E-T43-s5](runs/E-T43-s5/run-report.md) solved=1 stop=done cost=$1.24
- [E-T44-s1](runs/E-T44-s1/run-report.md) solved=1 stop=done cost=$0.92
- [E-T44-s2](runs/E-T44-s2/run-report.md) solved=1 stop=done cost=$0.87
- [E-T44-s3](runs/E-T44-s3/run-report.md) solved=1 stop=done cost=$1.32
- [E-T44-s4](runs/E-T44-s4/run-report.md) solved=1 stop=done cost=$0.99
- [E-T44-s5](runs/E-T44-s5/run-report.md) solved=1 stop=done cost=$0.96
- [E-plain-T35-s1](runs/E-plain-T35-s1/run-report.md) solved=1 stop=done cost=$0.39
- [E-plain-T35-s2](runs/E-plain-T35-s2/run-report.md) solved=1 stop=done cost=$0.32
- [E-plain-T35-s3](runs/E-plain-T35-s3/run-report.md) solved=1 stop=done cost=$0.37
- [E-plain-T35-s4](runs/E-plain-T35-s4/run-report.md) solved=1 stop=done cost=$0.36
- [E-plain-T35-s5](runs/E-plain-T35-s5/run-report.md) solved=1 stop=done cost=$0.35
- [E-plain-T36-s1](runs/E-plain-T36-s1/run-report.md) solved=1 stop=done cost=$0.61
- [E-plain-T36-s2](runs/E-plain-T36-s2/run-report.md) solved=1 stop=done cost=$0.74
- [E-plain-T36-s3](runs/E-plain-T36-s3/run-report.md) solved=1 stop=done cost=$0.74
- [E-plain-T36-s4](runs/E-plain-T36-s4/run-report.md) solved=1 stop=done cost=$0.69
- [E-plain-T36-s5](runs/E-plain-T36-s5/run-report.md) solved=1 stop=done cost=$0.70
- [E-plain-T37-s1](runs/E-plain-T37-s1/run-report.md) solved=1 stop=done cost=$1.34
- [E-plain-T37-s2](runs/E-plain-T37-s2/run-report.md) solved=0 stop=done cost=$1.44
- [E-plain-T37-s3](runs/E-plain-T37-s3/run-report.md) solved=0 stop=done cost=$1.38
- [E-plain-T37-s4](runs/E-plain-T37-s4/run-report.md) solved=1 stop=done cost=$1.53
- [E-plain-T37-s5](runs/E-plain-T37-s5/run-report.md) solved=0 stop=done cost=$1.58
- [E-plain-T38-s1](runs/E-plain-T38-s1/run-report.md) solved=1 stop=done cost=$1.17
- [E-plain-T38-s2](runs/E-plain-T38-s2/run-report.md) solved=1 stop=done cost=$1.02
- [E-plain-T38-s3](runs/E-plain-T38-s3/run-report.md) solved=1 stop=done cost=$1.05
- [E-plain-T38-s4](runs/E-plain-T38-s4/run-report.md) solved=1 stop=done cost=$1.08
- [E-plain-T38-s5](runs/E-plain-T38-s5/run-report.md) solved=1 stop=done cost=$1.03
- [E-plain-T39-s1](runs/E-plain-T39-s1/run-report.md) solved=1 stop=done cost=$0.53
- [E-plain-T39-s2](runs/E-plain-T39-s2/run-report.md) solved=1 stop=done cost=$0.50
- [E-plain-T39-s3](runs/E-plain-T39-s3/run-report.md) solved=1 stop=done cost=$0.55
- [E-plain-T39-s4](runs/E-plain-T39-s4/run-report.md) solved=1 stop=done cost=$0.54
- [E-plain-T39-s5](runs/E-plain-T39-s5/run-report.md) solved=1 stop=done cost=$0.52
- [E-plain-T40-s1](runs/E-plain-T40-s1/run-report.md) solved=1 stop=done cost=$0.58
- [E-plain-T40-s2](runs/E-plain-T40-s2/run-report.md) solved=1 stop=done cost=$0.69
- [E-plain-T40-s3](runs/E-plain-T40-s3/run-report.md) solved=1 stop=done cost=$0.70
- [E-plain-T40-s4](runs/E-plain-T40-s4/run-report.md) solved=1 stop=done cost=$0.69
- [E-plain-T40-s5](runs/E-plain-T40-s5/run-report.md) solved=1 stop=done cost=$0.55
- [E-plain-T41-s1](runs/E-plain-T41-s1/run-report.md) solved=1 stop=done cost=$0.64
- [E-plain-T41-s2](runs/E-plain-T41-s2/run-report.md) solved=1 stop=done cost=$0.66
- [E-plain-T41-s3](runs/E-plain-T41-s3/run-report.md) solved=1 stop=done cost=$0.76
- [E-plain-T41-s4](runs/E-plain-T41-s4/run-report.md) solved=1 stop=done cost=$0.64
- [E-plain-T41-s5](runs/E-plain-T41-s5/run-report.md) solved=1 stop=done cost=$0.63
- [E-plain-T42-s1](runs/E-plain-T42-s1/run-report.md) solved=1 stop=done cost=$1.05
- [E-plain-T42-s2](runs/E-plain-T42-s2/run-report.md) solved=1 stop=done cost=$1.20
- [E-plain-T42-s3](runs/E-plain-T42-s3/run-report.md) solved=1 stop=done cost=$1.47
- [E-plain-T42-s4](runs/E-plain-T42-s4/run-report.md) solved=1 stop=done cost=$1.13
- [E-plain-T42-s5](runs/E-plain-T42-s5/run-report.md) solved=1 stop=done cost=$1.03
- [E-plain-T43-s1](runs/E-plain-T43-s1/run-report.md) solved=1 stop=done cost=$1.00
- [E-plain-T43-s2](runs/E-plain-T43-s2/run-report.md) solved=1 stop=done cost=$0.90
- [E-plain-T43-s3](runs/E-plain-T43-s3/run-report.md) solved=1 stop=done cost=$0.86
- [E-plain-T43-s4](runs/E-plain-T43-s4/run-report.md) solved=1 stop=done cost=$0.85
- [E-plain-T43-s5](runs/E-plain-T43-s5/run-report.md) solved=1 stop=done cost=$0.93
- [E-plain-T44-s1](runs/E-plain-T44-s1/run-report.md) solved=1 stop=done cost=$0.88
- [E-plain-T44-s2](runs/E-plain-T44-s2/run-report.md) solved=1 stop=done cost=$0.75
- [E-plain-T44-s3](runs/E-plain-T44-s3/run-report.md) solved=1 stop=done cost=$0.97
- [E-plain-T44-s4](runs/E-plain-T44-s4/run-report.md) solved=1 stop=done cost=$0.87
- [E-plain-T44-s5](runs/E-plain-T44-s5/run-report.md) solved=1 stop=done cost=$0.84
