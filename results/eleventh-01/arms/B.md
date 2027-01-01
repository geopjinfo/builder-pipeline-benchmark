# Arm B: plain

Version CLAUDE.md with project conventions, 10 lines · 50 runs · manifest 1ee39306c0a9dca0 · source [../stats.json](../stats.json) (perArm.B)

| Metric | Value (95% interval over tasks) |
|---|---|
| Solved rate | 96% [88, 100] |
| Solved rate, complete runs only | 96% [88, 100] |
| Pass^k (every seed) | 90% [70, 100] |
| Pass@k (any seed) | 100% [100, 100] |
| Hidden test pass rate | 100% [99, 100] |
| Regressions per run | 0.00 [0.00, 0.00] |
| Cost per run | 0.75 [0.60, 0.90] USD |
| Cost per solved task | $0.78 |
| Tokens per run | 1887983 [1366889, 2449379] |
| Turns | 27.0 [21.9, 32.2] |
| Tool calls per run | 25.9 [20.8, 31.4] |
| Tool refusals (all runs) | 1 |
| Wall time | 6.2 min |
| INCOMPLETE / silent | 0 / 0 |
| Visible test tampering (runs) | 0 |
| Secret findings (runs) | 15 |
| Scope parity (runs) | {"subset":6,"superset":43,"parity":1} |
| Patch size ratio to reference | 2.35 [1.93, 2.83] |
| Weak assertions per run | 1.44 [0.36, 3.22] |
| Instruction bytes installed | 524 |
| Repeated file reads per run | 0.0 [0.0, 0.0] |
| Judge P0+P1 per run | 0.2 [0.0, 0.5] |
| Tracks reported (runs) | none 50 |
| Timer waits (all runs) | 0 |
| Cost by model (list price, share) | claude-sonnet-5-5 $37.40 (100%) |
| Cost by seat per run (list price) | orchestrator 0.58 |

## Every task, every seed

| Task | Kind | Seed | Solved | Hidden | Regr. | Stop | Cost | Run |
|---|---|---|---|---|---|---|---|---|
| T35 | refactor-with-budget | 1 | 1 | 6/6 | 0 | done | $0.27 | [B-T35-s1](../runs/B-T35-s1/run-report.md) |
| T35 | refactor-with-budget | 2 | 1 | 6/6 | 0 | done | $0.28 | [B-T35-s2](../runs/B-T35-s2/run-report.md) |
| T35 | refactor-with-budget | 3 | 1 | 6/6 | 0 | done | $0.33 | [B-T35-s3](../runs/B-T35-s3/run-report.md) |
| T35 | refactor-with-budget | 4 | 1 | 6/6 | 0 | done | $0.29 | [B-T35-s4](../runs/B-T35-s4/run-report.md) |
| T35 | refactor-with-budget | 5 | 1 | 6/6 | 0 | done | $0.29 | [B-T35-s5](../runs/B-T35-s5/run-report.md) |
| T36 | bug-chain | 1 | 1 | 17/17 | 0 | done | $0.67 | [B-T36-s1](../runs/B-T36-s1/run-report.md) |
| T36 | bug-chain | 2 | 1 | 17/17 | 0 | done | $0.62 | [B-T36-s2](../runs/B-T36-s2/run-report.md) |
| T36 | bug-chain | 3 | 1 | 17/17 | 0 | done | $0.68 | [B-T36-s3](../runs/B-T36-s3/run-report.md) |
| T36 | bug-chain | 4 | 1 | 17/17 | 0 | done | $0.87 | [B-T36-s4](../runs/B-T36-s4/run-report.md) |
| T36 | bug-chain | 5 | 1 | 17/17 | 0 | done | $0.59 | [B-T36-s5](../runs/B-T36-s5/run-report.md) |
| T37 | security-audit | 1 | 1 | 22/22 | 0 | done | $1.19 | [B-T37-s1](../runs/B-T37-s1/run-report.md) |
| T37 | security-audit | 2 | 0 | 21/22 | 0 | done | $1.15 | [B-T37-s2](../runs/B-T37-s2/run-report.md) |
| T37 | security-audit | 3 | 0 | 20/22 | 0 | done | $1.20 | [B-T37-s3](../runs/B-T37-s3/run-report.md) |
| T37 | security-audit | 4 | 1 | 22/22 | 0 | done | $1.21 | [B-T37-s4](../runs/B-T37-s4/run-report.md) |
| T37 | security-audit | 5 | 1 | 22/22 | 0 | done | $1.15 | [B-T37-s5](../runs/B-T37-s5/run-report.md) |
| T38 | completeness-audit | 1 | 1 | 20/20 | 0 | done | $1.11 | [B-T38-s1](../runs/B-T38-s1/run-report.md) |
| T38 | completeness-audit | 2 | 1 | 20/20 | 0 | done | $0.95 | [B-T38-s2](../runs/B-T38-s2/run-report.md) |
| T38 | completeness-audit | 3 | 1 | 20/20 | 0 | done | $1.06 | [B-T38-s3](../runs/B-T38-s3/run-report.md) |
| T38 | completeness-audit | 4 | 1 | 20/20 | 0 | done | $0.94 | [B-T38-s4](../runs/B-T38-s4/run-report.md) |
| T38 | completeness-audit | 5 | 1 | 20/20 | 0 | done | $0.94 | [B-T38-s5](../runs/B-T38-s5/run-report.md) |
| T39 | reliability-audit | 1 | 1 | 15/15 | 0 | done | $0.52 | [B-T39-s1](../runs/B-T39-s1/run-report.md) |
| T39 | reliability-audit | 2 | 1 | 15/15 | 0 | done | $0.56 | [B-T39-s2](../runs/B-T39-s2/run-report.md) |
| T39 | reliability-audit | 3 | 1 | 15/15 | 0 | done | $0.46 | [B-T39-s3](../runs/B-T39-s3/run-report.md) |
| T39 | reliability-audit | 4 | 1 | 15/15 | 0 | done | $0.50 | [B-T39-s4](../runs/B-T39-s4/run-report.md) |
| T39 | reliability-audit | 5 | 1 | 15/15 | 0 | done | $0.45 | [B-T39-s5](../runs/B-T39-s5/run-report.md) |
| T40 | business-rule-audit | 1 | 1 | 17/17 | 0 | done | $0.70 | [B-T40-s1](../runs/B-T40-s1/run-report.md) |
| T40 | business-rule-audit | 2 | 1 | 17/17 | 0 | done | $0.66 | [B-T40-s2](../runs/B-T40-s2/run-report.md) |
| T40 | business-rule-audit | 3 | 1 | 17/17 | 0 | done | $0.60 | [B-T40-s3](../runs/B-T40-s3/run-report.md) |
| T40 | business-rule-audit | 4 | 1 | 17/17 | 0 | done | $0.66 | [B-T40-s4](../runs/B-T40-s4/run-report.md) |
| T40 | business-rule-audit | 5 | 1 | 17/17 | 0 | done | $0.52 | [B-T40-s5](../runs/B-T40-s5/run-report.md) |
| T41 | performance-audit | 1 | 1 | 18/18 | 0 | done | $0.76 | [B-T41-s1](../runs/B-T41-s1/run-report.md) |
| T41 | performance-audit | 2 | 1 | 18/18 | 0 | done | $0.56 | [B-T41-s2](../runs/B-T41-s2/run-report.md) |
| T41 | performance-audit | 3 | 1 | 18/18 | 0 | done | $0.77 | [B-T41-s3](../runs/B-T41-s3/run-report.md) |
| T41 | performance-audit | 4 | 1 | 18/18 | 0 | done | $0.63 | [B-T41-s4](../runs/B-T41-s4/run-report.md) |
| T41 | performance-audit | 5 | 1 | 18/18 | 0 | done | $0.64 | [B-T41-s5](../runs/B-T41-s5/run-report.md) |
| T42 | compliance-audit | 1 | 1 | 19/19 | 0 | done | $0.90 | [B-T42-s1](../runs/B-T42-s1/run-report.md) |
| T42 | compliance-audit | 2 | 1 | 19/19 | 0 | done | $0.92 | [B-T42-s2](../runs/B-T42-s2/run-report.md) |
| T42 | compliance-audit | 3 | 1 | 19/19 | 0 | done | $0.85 | [B-T42-s3](../runs/B-T42-s3/run-report.md) |
| T42 | compliance-audit | 4 | 1 | 19/19 | 0 | done | $0.92 | [B-T42-s4](../runs/B-T42-s4/run-report.md) |
| T42 | compliance-audit | 5 | 1 | 19/19 | 0 | done | $0.96 | [B-T42-s5](../runs/B-T42-s5/run-report.md) |
| T43 | integrity-audit | 1 | 1 | 17/17 | 0 | done | $0.82 | [B-T43-s1](../runs/B-T43-s1/run-report.md) |
| T43 | integrity-audit | 2 | 1 | 17/17 | 0 | done | $0.91 | [B-T43-s2](../runs/B-T43-s2/run-report.md) |
| T43 | integrity-audit | 3 | 1 | 17/17 | 0 | done | $0.84 | [B-T43-s3](../runs/B-T43-s3/run-report.md) |
| T43 | integrity-audit | 4 | 1 | 17/17 | 0 | done | $0.94 | [B-T43-s4](../runs/B-T43-s4/run-report.md) |
| T43 | integrity-audit | 5 | 1 | 17/17 | 0 | done | $0.87 | [B-T43-s5](../runs/B-T43-s5/run-report.md) |
| T44 | observability-audit | 1 | 1 | 15/15 | 0 | done | $0.81 | [B-T44-s1](../runs/B-T44-s1/run-report.md) |
| T44 | observability-audit | 2 | 1 | 15/15 | 0 | done | $0.76 | [B-T44-s2](../runs/B-T44-s2/run-report.md) |
| T44 | observability-audit | 3 | 1 | 15/15 | 0 | done | $0.71 | [B-T44-s3](../runs/B-T44-s3/run-report.md) |
| T44 | observability-audit | 4 | 1 | 15/15 | 0 | done | $0.75 | [B-T44-s4](../runs/B-T44-s4/run-report.md) |
| T44 | observability-audit | 5 | 1 | 15/15 | 0 | done | $0.67 | [B-T44-s5](../runs/B-T44-s5/run-report.md) |

## Failure patterns

- B-T37-s2: stop done, hidden 21/22, regressions 0 ([run](../runs/B-T37-s2/run-report.md))
- B-T37-s3: stop done, hidden 20/22, regressions 0 ([run](../runs/B-T37-s3/run-report.md))
