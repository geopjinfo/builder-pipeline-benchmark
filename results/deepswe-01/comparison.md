# deepswe-01: comparison

Generated 2027-01-01T12:13:42.923Z from 45 cells over 15 tasks and seeds 1.

## Outcome

no measured solve-rate benefit on this bed, cost within bound

## Per arm

| Arm | Cells | Graded | Resolved | Rate | Mean USD | Total USD | Errors | Verdict source |
|---|---|---|---|---|---|---|---|---|
| B | 15 | 15 | 5 | 0.33 | 0.62 | 9.27 | 0 | {"run":15} |
| E | 15 | 15 | 4 | 0.27 | 0.72 | 10.79 | 0 | {"run":15} |
| E-plain | 15 | 15 | 7 | 0.47 | 0.77 | 11.56 | 0 | {"run":15} |

Commits (the bed grades the committed diff): cells with no commit past the base, and cells that left changes uncommitted.

| Arm | No commit | Left uncommitted |
|---|---|---|
| B | 0 | 13 |
| E | 0 | 14 |
| E-plain | 0 | 15 |

## Planned tests

| Id | Test | Statistic | Verdict |
|---|---|---|---|
| PT41 | bed validity: B resolved at seed 1, at most 10 of 15 | 5 of 15 | valid |
| PT39 | E minus B, resolved per task (paired, 15 tasks) | mean -0.067 [-0.267, 0.133] | no evidence (interval includes 0) |
| PT40 | E over B cost ratio on the same tasks (keep: at most 1.5) | 1.16 [1.11, 1.24] | met |
| PT43 | E-plain minus B, resolved per task (paired, 15 tasks; informative) | mean 0.133 [-0.133, 0.400] | no evidence (interval includes 0) |

## Per task

| Task | B resolved | B USD | E resolved | E USD | E-plain resolved | E-plain USD |
|---|---|---|---|---|---|---|
| awilix-async-container-initialization | 0.00 | 0.47 | 0.00 | 0.53 | 1.00 | 0.50 |
| csstree-shorthand-expansion-compression | 0.00 | 0.50 | 0.00 | 0.55 | 0.00 | 0.47 |
| effect-sse-httpapi-streaming | 0.00 | 0.85 | 0.00 | 0.99 | 1.00 | 0.80 |
| eicrud-keyset-pagination-cursor | 0.00 | 0.43 | 0.00 | 0.58 | 0.00 | 0.37 |
| fastapi-deprecation-response-headers | 1.00 | 0.24 | 1.00 | 0.31 | 1.00 | 0.35 |
| fastapi-implicit-head-options | 0.00 | 0.69 | 1.00 | 0.70 | 1.00 | 0.85 |
| koota-pair-relation-tracking | 1.00 | 1.29 | 0.00 | 1.35 | 1.00 | 1.87 |
| obsidian-linter-auto-table-of-contents | 0.00 | 0.41 | 0.00 | 0.43 | 0.00 | 0.56 |
| obsidian-linter-link-format-conversion | 0.00 | 0.31 | 0.00 | 0.47 | 0.00 | 0.42 |
| optique-conditional-option-dependencies | 0.00 | 0.47 | 0.00 | 0.52 | 0.00 | 0.63 |
| pwntools-tube-multiplexing | 1.00 | 0.52 | 1.00 | 0.67 | 1.00 | 0.49 |
| quill-shared-toolbar-focus | 1.00 | 0.50 | 1.00 | 0.68 | 1.00 | 0.49 |
| sqlfmt-create-table-ddl-formatting | 0.00 | 1.69 | 0.00 | 1.88 | 0.00 | 2.68 |
| sqlite-utils-safe-import-checkpoints | 0.00 | 0.58 | 0.00 | 0.70 | 0.00 | 0.72 |
| superjson-error-stack-serialization | 1.00 | 0.32 | 0.00 | 0.44 | 0.00 | 0.37 |
