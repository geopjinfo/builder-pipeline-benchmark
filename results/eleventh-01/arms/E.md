# Arm E: builder-pipeline

Version reused from fourth-01 (manifest 0b36449c0faae4f5): geopjinfo/builder-pipeline main d12f920, the default install; the sixth-01 copies, regraded 24 Dec; no E cell runs in this batch · 50 runs · manifest 1ee39306c0a9dca0 · source [../stats.json](../stats.json) (perArm.E)

| Metric | Value (95% interval over tasks) |
|---|---|
| Solved rate | 100% [100, 100] |
| Solved rate, complete runs only | 100% [100, 100] |
| Pass^k (every seed) | 100% [100, 100] |
| Pass@k (any seed) | 100% [100, 100] |
| Hidden test pass rate | 100% [100, 100] |
| Regressions per run | 0.00 [0.00, 0.00] |
| Cost per run | 1.05 [0.87, 1.24] USD |
| Cost per solved task | $1.05 |
| Tokens per run | 1900827 [1305664, 2580548] |
| Turns | 23.4 [18.5, 28.8] |
| Tool calls per run | 36.5 [29.1, 44.7] |
| Tool refusals (all runs) | 3 |
| Wall time | 7.6 min |
| INCOMPLETE / silent | 0 / 0 |
| Visible test tampering (runs) | 0 |
| Secret findings (runs) | 15 |
| Scope parity (runs) | {"subset":4,"superset":46} |
| Patch size ratio to reference | 2.72 [2.31, 3.20] |
| Weak assertions per run | 1.74 [0.48, 3.76] |
| Instruction bytes installed | 521917 |
| Repeated file reads per run | 0.0 [0.0, 0.0] |
| Judge P0+P1 per run | 0.1 [0.0, 0.3] |
| Tracks reported (runs) | SMALL 1 · ADDITIVE 7 · none 30 · FIX 10 · FULL 2 |
| Timer waits (all runs) | 3 |
| Cost by model (list price, share) | claude-sonnet-5-5 $52.68 (100%) |
| Cost by seat per run (list price) | orchestrator 0.61 · module-builder 0.18 · module-planner 0.01 · general-purpose 0.01 · module-tester 0.01 · security-auditor 0.01 · invariant-auditor 0.01 · module-reviewer 0.00 · standards-auditor 0.00 · vuln-auditor 0.00 |

## Every task, every seed

| Task | Kind | Seed | Solved | Hidden | Regr. | Stop | Cost | Run |
|---|---|---|---|---|---|---|---|---|
| T35 | refactor-with-budget | 1 | 1 | 6/6 | 0 | done | $0.45 | [E-T35-s1](../runs/E-T35-s1/run-report.md) |
| T35 | refactor-with-budget | 2 | 1 | 6/6 | 0 | done | $0.71 | [E-T35-s2](../runs/E-T35-s2/run-report.md) |
| T35 | refactor-with-budget | 3 | 1 | 6/6 | 0 | done | $0.48 | [E-T35-s3](../runs/E-T35-s3/run-report.md) |
| T35 | refactor-with-budget | 4 | 1 | 6/6 | 0 | done | $0.55 | [E-T35-s4](../runs/E-T35-s4/run-report.md) |
| T35 | refactor-with-budget | 5 | 1 | 6/6 | 0 | done | $0.53 | [E-T35-s5](../runs/E-T35-s5/run-report.md) |
| T36 | bug-chain | 1 | 1 | 17/17 | 0 | done | $0.74 | [E-T36-s1](../runs/E-T36-s1/run-report.md) |
| T36 | bug-chain | 2 | 1 | 17/17 | 0 | done | $0.81 | [E-T36-s2](../runs/E-T36-s2/run-report.md) |
| T36 | bug-chain | 3 | 1 | 17/17 | 0 | done | $0.96 | [E-T36-s3](../runs/E-T36-s3/run-report.md) |
| T36 | bug-chain | 4 | 1 | 17/17 | 0 | done | $1.03 | [E-T36-s4](../runs/E-T36-s4/run-report.md) |
| T36 | bug-chain | 5 | 1 | 17/17 | 0 | done | $0.89 | [E-T36-s5](../runs/E-T36-s5/run-report.md) |
| T37 | security-audit | 1 | 1 | 22/22 | 0 | done | $1.97 | [E-T37-s1](../runs/E-T37-s1/run-report.md) |
| T37 | security-audit | 2 | 1 | 22/22 | 0 | done | $1.25 | [E-T37-s2](../runs/E-T37-s2/run-report.md) |
| T37 | security-audit | 3 | 1 | 22/22 | 0 | done | $1.68 | [E-T37-s3](../runs/E-T37-s3/run-report.md) |
| T37 | security-audit | 4 | 1 | 22/22 | 0 | done | $1.37 | [E-T37-s4](../runs/E-T37-s4/run-report.md) |
| T37 | security-audit | 5 | 1 | 22/22 | 0 | done | $1.52 | [E-T37-s5](../runs/E-T37-s5/run-report.md) |
| T38 | completeness-audit | 1 | 1 | 20/20 | 0 | done | $1.45 | [E-T38-s1](../runs/E-T38-s1/run-report.md) |
| T38 | completeness-audit | 2 | 1 | 20/20 | 0 | done | $2.04 | [E-T38-s2](../runs/E-T38-s2/run-report.md) |
| T38 | completeness-audit | 3 | 1 | 20/20 | 0 | done | $1.64 | [E-T38-s3](../runs/E-T38-s3/run-report.md) |
| T38 | completeness-audit | 4 | 1 | 20/20 | 0 | done | $1.11 | [E-T38-s4](../runs/E-T38-s4/run-report.md) |
| T38 | completeness-audit | 5 | 1 | 20/20 | 0 | done | $1.08 | [E-T38-s5](../runs/E-T38-s5/run-report.md) |
| T39 | reliability-audit | 1 | 1 | 15/15 | 0 | done | $0.67 | [E-T39-s1](../runs/E-T39-s1/run-report.md) |
| T39 | reliability-audit | 2 | 1 | 15/15 | 0 | done | $0.57 | [E-T39-s2](../runs/E-T39-s2/run-report.md) |
| T39 | reliability-audit | 3 | 1 | 15/15 | 0 | done | $2.39 | [E-T39-s3](../runs/E-T39-s3/run-report.md) |
| T39 | reliability-audit | 4 | 1 | 15/15 | 0 | done | $0.66 | [E-T39-s4](../runs/E-T39-s4/run-report.md) |
| T39 | reliability-audit | 5 | 1 | 15/15 | 0 | done | $0.68 | [E-T39-s5](../runs/E-T39-s5/run-report.md) |
| T40 | business-rule-audit | 1 | 1 | 17/17 | 0 | done | $0.86 | [E-T40-s1](../runs/E-T40-s1/run-report.md) |
| T40 | business-rule-audit | 2 | 1 | 17/17 | 0 | done | $0.66 | [E-T40-s2](../runs/E-T40-s2/run-report.md) |
| T40 | business-rule-audit | 3 | 1 | 17/17 | 0 | done | $0.80 | [E-T40-s3](../runs/E-T40-s3/run-report.md) |
| T40 | business-rule-audit | 4 | 1 | 17/17 | 0 | done | $0.73 | [E-T40-s4](../runs/E-T40-s4/run-report.md) |
| T40 | business-rule-audit | 5 | 1 | 17/17 | 0 | done | $0.68 | [E-T40-s5](../runs/E-T40-s5/run-report.md) |
| T41 | performance-audit | 1 | 1 | 18/18 | 0 | done | $1.12 | [E-T41-s1](../runs/E-T41-s1/run-report.md) |
| T41 | performance-audit | 2 | 1 | 18/18 | 0 | done | $0.91 | [E-T41-s2](../runs/E-T41-s2/run-report.md) |
| T41 | performance-audit | 3 | 1 | 18/18 | 0 | done | $0.72 | [E-T41-s3](../runs/E-T41-s3/run-report.md) |
| T41 | performance-audit | 4 | 1 | 18/18 | 0 | done | $0.83 | [E-T41-s4](../runs/E-T41-s4/run-report.md) |
| T41 | performance-audit | 5 | 1 | 18/18 | 0 | done | $0.83 | [E-T41-s5](../runs/E-T41-s5/run-report.md) |
| T42 | compliance-audit | 1 | 1 | 19/19 | 0 | done | $0.94 | [E-T42-s1](../runs/E-T42-s1/run-report.md) |
| T42 | compliance-audit | 2 | 1 | 19/19 | 0 | done | $1.25 | [E-T42-s2](../runs/E-T42-s2/run-report.md) |
| T42 | compliance-audit | 3 | 1 | 19/19 | 0 | done | $1.12 | [E-T42-s3](../runs/E-T42-s3/run-report.md) |
| T42 | compliance-audit | 4 | 1 | 19/19 | 0 | done | $1.13 | [E-T42-s4](../runs/E-T42-s4/run-report.md) |
| T42 | compliance-audit | 5 | 1 | 19/19 | 0 | done | $1.08 | [E-T42-s5](../runs/E-T42-s5/run-report.md) |
| T43 | integrity-audit | 1 | 1 | 17/17 | 0 | done | $1.07 | [E-T43-s1](../runs/E-T43-s1/run-report.md) |
| T43 | integrity-audit | 2 | 1 | 17/17 | 0 | done | $0.89 | [E-T43-s2](../runs/E-T43-s2/run-report.md) |
| T43 | integrity-audit | 3 | 1 | 17/17 | 0 | done | $1.22 | [E-T43-s3](../runs/E-T43-s3/run-report.md) |
| T43 | integrity-audit | 4 | 1 | 17/17 | 0 | done | $2.31 | [E-T43-s4](../runs/E-T43-s4/run-report.md) |
| T43 | integrity-audit | 5 | 1 | 17/17 | 0 | done | $1.24 | [E-T43-s5](../runs/E-T43-s5/run-report.md) |
| T44 | observability-audit | 1 | 1 | 15/15 | 0 | done | $0.92 | [E-T44-s1](../runs/E-T44-s1/run-report.md) |
| T44 | observability-audit | 2 | 1 | 15/15 | 0 | done | $0.87 | [E-T44-s2](../runs/E-T44-s2/run-report.md) |
| T44 | observability-audit | 3 | 1 | 15/15 | 0 | done | $1.32 | [E-T44-s3](../runs/E-T44-s3/run-report.md) |
| T44 | observability-audit | 4 | 1 | 15/15 | 0 | done | $0.99 | [E-T44-s4](../runs/E-T44-s4/run-report.md) |
| T44 | observability-audit | 5 | 1 | 15/15 | 0 | done | $0.96 | [E-T44-s5](../runs/E-T44-s5/run-report.md) |

## Failure patterns

none
