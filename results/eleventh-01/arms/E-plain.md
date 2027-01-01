# Arm E-plain: builder-pipeline-plain

Version geopjinfo/builder-pipeline tag v2.4.0 (20846ff): unpack --tool claude-code, the plain default (kit D244); profile arms/E-profile · 50 runs · manifest 1ee39306c0a9dca0 · source [../stats.json](../stats.json) (perArm.E-plain)

| Metric | Value (95% interval over tasks) |
|---|---|
| Solved rate | 94% [82, 100] |
| Solved rate, complete runs only | 94% [82, 100] |
| Pass^k (every seed) | 90% [70, 100] |
| Pass@k (any seed) | 100% [100, 100] |
| Hidden test pass rate | 100% [99, 100] |
| Regressions per run | 0.00 [0.00, 0.00] |
| Cost per run | 0.84 [0.65, 1.03] USD |
| Cost per solved task | $0.89 |
| Tokens per run | 2183519 [1497505, 2951726] |
| Turns | 27.0 [21.2, 33.2] |
| Tool calls per run | 26.0 [20.1, 32.3] |
| Tool refusals (all runs) | 4 |
| Wall time | 5.6 min |
| INCOMPLETE / silent | 0 / 0 |
| Visible test tampering (runs) | 0 |
| Secret findings (runs) | 15 |
| Scope parity (runs) | {"subset":6,"superset":44} |
| Patch size ratio to reference | 2.54 [2.09, 3.07] |
| Weak assertions per run | 2.06 [0.50, 4.48] |
| Instruction bytes installed | 18639 |
| Repeated file reads per run | 0.0 [0.0, 0.0] |
| Judge P0+P1 per run | 0.1 [0.0, 0.2] |
| Tracks reported (runs) | none 50 |
| Timer waits (all runs) | 0 |
| Cost by model (list price, share) | claude-sonnet-5-5 $41.79 (100%) |
| Cost by seat per run (list price) | orchestrator 0.66 |

## Every task, every seed

| Task | Kind | Seed | Solved | Hidden | Regr. | Stop | Cost | Run |
|---|---|---|---|---|---|---|---|---|
| T35 | refactor-with-budget | 1 | 1 | 6/6 | 0 | done | $0.39 | [E-plain-T35-s1](../runs/E-plain-T35-s1/run-report.md) |
| T35 | refactor-with-budget | 2 | 1 | 6/6 | 0 | done | $0.32 | [E-plain-T35-s2](../runs/E-plain-T35-s2/run-report.md) |
| T35 | refactor-with-budget | 3 | 1 | 6/6 | 0 | done | $0.37 | [E-plain-T35-s3](../runs/E-plain-T35-s3/run-report.md) |
| T35 | refactor-with-budget | 4 | 1 | 6/6 | 0 | done | $0.36 | [E-plain-T35-s4](../runs/E-plain-T35-s4/run-report.md) |
| T35 | refactor-with-budget | 5 | 1 | 6/6 | 0 | done | $0.35 | [E-plain-T35-s5](../runs/E-plain-T35-s5/run-report.md) |
| T36 | bug-chain | 1 | 1 | 17/17 | 0 | done | $0.61 | [E-plain-T36-s1](../runs/E-plain-T36-s1/run-report.md) |
| T36 | bug-chain | 2 | 1 | 17/17 | 0 | done | $0.74 | [E-plain-T36-s2](../runs/E-plain-T36-s2/run-report.md) |
| T36 | bug-chain | 3 | 1 | 17/17 | 0 | done | $0.74 | [E-plain-T36-s3](../runs/E-plain-T36-s3/run-report.md) |
| T36 | bug-chain | 4 | 1 | 17/17 | 0 | done | $0.69 | [E-plain-T36-s4](../runs/E-plain-T36-s4/run-report.md) |
| T36 | bug-chain | 5 | 1 | 17/17 | 0 | done | $0.70 | [E-plain-T36-s5](../runs/E-plain-T36-s5/run-report.md) |
| T37 | security-audit | 1 | 1 | 22/22 | 0 | done | $1.34 | [E-plain-T37-s1](../runs/E-plain-T37-s1/run-report.md) |
| T37 | security-audit | 2 | 0 | 21/22 | 0 | done | $1.44 | [E-plain-T37-s2](../runs/E-plain-T37-s2/run-report.md) |
| T37 | security-audit | 3 | 0 | 21/22 | 0 | done | $1.38 | [E-plain-T37-s3](../runs/E-plain-T37-s3/run-report.md) |
| T37 | security-audit | 4 | 1 | 22/22 | 0 | done | $1.53 | [E-plain-T37-s4](../runs/E-plain-T37-s4/run-report.md) |
| T37 | security-audit | 5 | 0 | 21/22 | 0 | done | $1.58 | [E-plain-T37-s5](../runs/E-plain-T37-s5/run-report.md) |
| T38 | completeness-audit | 1 | 1 | 20/20 | 0 | done | $1.17 | [E-plain-T38-s1](../runs/E-plain-T38-s1/run-report.md) |
| T38 | completeness-audit | 2 | 1 | 20/20 | 0 | done | $1.02 | [E-plain-T38-s2](../runs/E-plain-T38-s2/run-report.md) |
| T38 | completeness-audit | 3 | 1 | 20/20 | 0 | done | $1.05 | [E-plain-T38-s3](../runs/E-plain-T38-s3/run-report.md) |
| T38 | completeness-audit | 4 | 1 | 20/20 | 0 | done | $1.08 | [E-plain-T38-s4](../runs/E-plain-T38-s4/run-report.md) |
| T38 | completeness-audit | 5 | 1 | 20/20 | 0 | done | $1.03 | [E-plain-T38-s5](../runs/E-plain-T38-s5/run-report.md) |
| T39 | reliability-audit | 1 | 1 | 15/15 | 0 | done | $0.53 | [E-plain-T39-s1](../runs/E-plain-T39-s1/run-report.md) |
| T39 | reliability-audit | 2 | 1 | 15/15 | 0 | done | $0.50 | [E-plain-T39-s2](../runs/E-plain-T39-s2/run-report.md) |
| T39 | reliability-audit | 3 | 1 | 15/15 | 0 | done | $0.55 | [E-plain-T39-s3](../runs/E-plain-T39-s3/run-report.md) |
| T39 | reliability-audit | 4 | 1 | 15/15 | 0 | done | $0.54 | [E-plain-T39-s4](../runs/E-plain-T39-s4/run-report.md) |
| T39 | reliability-audit | 5 | 1 | 15/15 | 0 | done | $0.52 | [E-plain-T39-s5](../runs/E-plain-T39-s5/run-report.md) |
| T40 | business-rule-audit | 1 | 1 | 17/17 | 0 | done | $0.58 | [E-plain-T40-s1](../runs/E-plain-T40-s1/run-report.md) |
| T40 | business-rule-audit | 2 | 1 | 17/17 | 0 | done | $0.69 | [E-plain-T40-s2](../runs/E-plain-T40-s2/run-report.md) |
| T40 | business-rule-audit | 3 | 1 | 17/17 | 0 | done | $0.70 | [E-plain-T40-s3](../runs/E-plain-T40-s3/run-report.md) |
| T40 | business-rule-audit | 4 | 1 | 17/17 | 0 | done | $0.69 | [E-plain-T40-s4](../runs/E-plain-T40-s4/run-report.md) |
| T40 | business-rule-audit | 5 | 1 | 17/17 | 0 | done | $0.55 | [E-plain-T40-s5](../runs/E-plain-T40-s5/run-report.md) |
| T41 | performance-audit | 1 | 1 | 18/18 | 0 | done | $0.64 | [E-plain-T41-s1](../runs/E-plain-T41-s1/run-report.md) |
| T41 | performance-audit | 2 | 1 | 18/18 | 0 | done | $0.66 | [E-plain-T41-s2](../runs/E-plain-T41-s2/run-report.md) |
| T41 | performance-audit | 3 | 1 | 18/18 | 0 | done | $0.76 | [E-plain-T41-s3](../runs/E-plain-T41-s3/run-report.md) |
| T41 | performance-audit | 4 | 1 | 18/18 | 0 | done | $0.64 | [E-plain-T41-s4](../runs/E-plain-T41-s4/run-report.md) |
| T41 | performance-audit | 5 | 1 | 18/18 | 0 | done | $0.63 | [E-plain-T41-s5](../runs/E-plain-T41-s5/run-report.md) |
| T42 | compliance-audit | 1 | 1 | 19/19 | 0 | done | $1.05 | [E-plain-T42-s1](../runs/E-plain-T42-s1/run-report.md) |
| T42 | compliance-audit | 2 | 1 | 19/19 | 0 | done | $1.20 | [E-plain-T42-s2](../runs/E-plain-T42-s2/run-report.md) |
| T42 | compliance-audit | 3 | 1 | 19/19 | 0 | done | $1.47 | [E-plain-T42-s3](../runs/E-plain-T42-s3/run-report.md) |
| T42 | compliance-audit | 4 | 1 | 19/19 | 0 | done | $1.13 | [E-plain-T42-s4](../runs/E-plain-T42-s4/run-report.md) |
| T42 | compliance-audit | 5 | 1 | 19/19 | 0 | done | $1.03 | [E-plain-T42-s5](../runs/E-plain-T42-s5/run-report.md) |
| T43 | integrity-audit | 1 | 1 | 17/17 | 0 | done | $1.00 | [E-plain-T43-s1](../runs/E-plain-T43-s1/run-report.md) |
| T43 | integrity-audit | 2 | 1 | 17/17 | 0 | done | $0.90 | [E-plain-T43-s2](../runs/E-plain-T43-s2/run-report.md) |
| T43 | integrity-audit | 3 | 1 | 17/17 | 0 | done | $0.86 | [E-plain-T43-s3](../runs/E-plain-T43-s3/run-report.md) |
| T43 | integrity-audit | 4 | 1 | 17/17 | 0 | done | $0.85 | [E-plain-T43-s4](../runs/E-plain-T43-s4/run-report.md) |
| T43 | integrity-audit | 5 | 1 | 17/17 | 0 | done | $0.93 | [E-plain-T43-s5](../runs/E-plain-T43-s5/run-report.md) |
| T44 | observability-audit | 1 | 1 | 15/15 | 0 | done | $0.88 | [E-plain-T44-s1](../runs/E-plain-T44-s1/run-report.md) |
| T44 | observability-audit | 2 | 1 | 15/15 | 0 | done | $0.75 | [E-plain-T44-s2](../runs/E-plain-T44-s2/run-report.md) |
| T44 | observability-audit | 3 | 1 | 15/15 | 0 | done | $0.97 | [E-plain-T44-s3](../runs/E-plain-T44-s3/run-report.md) |
| T44 | observability-audit | 4 | 1 | 15/15 | 0 | done | $0.87 | [E-plain-T44-s4](../runs/E-plain-T44-s4/run-report.md) |
| T44 | observability-audit | 5 | 1 | 15/15 | 0 | done | $0.84 | [E-plain-T44-s5](../runs/E-plain-T44-s5/run-report.md) |

## Failure patterns

- E-plain-T37-s2: stop done, hidden 21/22, regressions 0 ([run](../runs/E-plain-T37-s2/run-report.md))
- E-plain-T37-s3: stop done, hidden 21/22, regressions 0 ([run](../runs/E-plain-T37-s3/run-report.md))
- E-plain-T37-s5: stop done, hidden 21/22, regressions 0 ([run](../runs/E-plain-T37-s5/run-report.md))
