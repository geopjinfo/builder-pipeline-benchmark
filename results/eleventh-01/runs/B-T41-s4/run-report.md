# Run B-T41-s4

Arm B (plain) · task T41 (performance-audit) · seed 4 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 18/18 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 433/433 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 20 | record.json turns |
| Wall time (agent) | 4.3 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 18284 / 1270385 / 79499 | record.json tokens |
| Cost | $0.63 | record.json costUsd (harness transcript) |
| Diff | +339 −110 in 9 files | record.json diff |
| Scope | superset; extra files: src/core/db.ts; forbidden touched: src/core/db.ts; patch size ratio 2.21 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 19 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.63 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.46 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Bound report and recurring-run statements, count them, add filter indexes | record.json agentCommits |

## Hidden tests by name

- pass monthly: at most three statements, the same number with ten times the rows
- pass categories: at most three statements, the same number with ten times the rows
- pass accounts: at most three statements, the same number with ten times the rows
- pass aging: at most three statements, the same number with ten times the rows
- pass budgets: at most three statements, the same number with ten times the rows
- pass cashflow: at most three statements, the same number with ten times the rows
- pass counterparties: at most three statements, the same number with ten times the rows
- pass [keeps] reports the spend of every budget inside its own window
- pass runs the same number of statements for a rule with two occurrences and one with twenty-four
- pass grows by at most six statements per rule
- pass invoices by status
- pass payments by status
- pass statements by status
- pass reconciliations by status
- pass events by name
- pass audit rows by actor
- pass the aging report
- pass [keeps] every list route runs at most two statements beyond the key lookup

## Regressions

none

## Judge (blind)

Summary: The change meets all four findings: reports run through the counted helpers and the budgets report uses one json_each statement, due rules run in 5 statements per rule with one audit row, and a new migration adds the filter indexes. The remaining concerns are that the budgets join has no checked plan or index, the new tests do not assert the preserved nextRunOn, lastRunOn and runCount values or the CLI path, and report code outside the diff could not be checked for leftover direct prepares.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Budgets report plan on entries is not checked or supported by an index | ``LEFT JOIN entries e ON e.category = w.category AND e.amount_cents < 0 AND e.occurred_at >= w.wfrom AND e.occurred_at <= w.wto`` | The 600 per-budget lookups become one join against a CTE built from JSON. Nothing shows the plan avoids a scan of entries or a per-run automatic index over 40,000 rows. No (category, occurred_at) index was added, and the finding-4 plan test does not include /reports/budgets. |
| P2 | Tests leave the preserved-behaviour requirements and the CLI path unasserted | ``assert.equal(many.entriesCreated, 732);` and `const authOnly = await get(ctx, '/reports');`` | The recurring tests never assert nextRunOn, lastRunOn or runCount after a multi-occurrence run, though the task states they must not change. Nothing exercises the reporting CLI or checks that BEGIN and COMMIT are counted. The report statement count is derived by subtracting the /reports request, which is indirect. EXPLAIN is run with all-null parameters. |
| nit | createMany duplicates create and derives SQL from a string split | ``columns.split(', ').map((column) => `json_extract(value, '$.${column}')`).join(', ')`` | The JSON keys in toEntryJson must match the column list exactly, and the entry-building logic now exists twice. A column added to `columns` but not to toEntryJson would silently insert NULL. |
| nit | Misleading import alias | ``import { queryAll, type Database as DatabaseSync } from '../core/db.js';`` | The name DatabaseSync now refers to the project's Database wrapper rather than node:sqlite's type. It was kept to minimise the diff but reads wrongly. |
| nit | Documentation slightly overstates | ``Nothing calls \`db.prepare\` directly.` and `(which counts its BEGIN and COMMIT)`` | queryAll and the other helpers necessarily call prepare inside core/db.ts, and ROLLBACK is also counted now. Migration formatting is also off: one very long array line and a const declared above the Migration interface. |

Acceptance points:

- met: Every report kind, over HTTP and the CLI, in every format, runs at most three statements and the same number whatever the row count (budgetVsActual now runs the budgets select plus one statement: `FROM json_each(?)` in `spentPerWindow`. Test 'runs every report kind in at most three statements whatever the row count' compares 3 budgets against 28 and asserts `count >= 1 && count <= 3` and `assert.equal(count, small.get(...))`. The test drives HTTP only; the CLI path is not exercised.)
- met: Every statement, reports included, is counted by the connection counter (`import { queryAll, queryOne, type Database as DatabaseSync } from '../core/db.js'` in report/queries.ts and report/finance-queries.ts, with every `db.prepare` replaced. `transaction` now calls `run(db, 'BEGIN IMMEDIATE')`, which does `queryCounter(db).record(sql)`. Test 'counts the statements of a report on the connection counter' asserts count 2. Report files outside this diff are not visible, so a leftover `prepare` there cannot be ruled out.)
- met: A run of due rules executes a number of statements independent of the occurrences created, at most six per due rule (materializeRule runs BEGIN, one `createMany` insert, one `advance` UPDATE, one audit insert and COMMIT, which is 5 per rule. Test 'runs a due rule in a number of statements that does not depend on its occurrences' compares 4 occurrences with 732 and asserts equal counts and `<= 1 + 6`.)
- met: Entries created, nextRunOn, lastRunOn, runCount and the run result stay exactly as they are (`const nextRunOn = nextOccurrence(occurrences[occurrences.length - 1]!, rule.cadence)` is derived by the same iteration as before. `run_count = run_count + ?` is the increment. The return is `{ ruleId: rule.id, created: occurrences.length, nextRunOn }`. No new test asserts nextRunOn, lastRunOn or runCount.)
- met: One audit row per rule and run, action recurring-rule.materialized, after = {created, occurrences, entryIds} in order (`const after = { created: entries.length, occurrences, entryIds: entries.map((entry) => entry.id) };` Test 'records one audit row per rule and run with the occurrences and entry ids' checks the row count, created, the dates and the id order.)
- met: Filtered reads (invoices, payments, statements, reconciliations by status; events by name; audit by actor; aging) search an index, with indexes added in a new migration (Migration 103 `add_filter_indexes` adds invoices_status_due_idx, payments_status_idx, payments_invoice_status_idx, statements_status_idx, reconciliations_status_idx, domain_events_name_idx and audit_log_actor_idx. No existing migration is edited. Test 'searches an index for every filtered read' runs EXPLAIN QUERY PLAN on each statement of each URL.)
- met: List routes keep at most two statements per request beyond the API key lookup (No list-route code changed in the diff. Existing tests, 0 regressions.)
- met: Conventions documentation kept in step (CONVENTIONS.md adds the counter rule, the three-statement report rule, the json_each rule, the recurring-run rule with its audit shape, and the index rule.)
- met: Existing tests pass and tests are added for the four findings (Hidden tests 18/18, typecheck true. New file test/modules/query-budgets.test.ts has tests for findings 1, 2, 3 and 4.)

Questions a reviewer would ask:

- Are there other report or CLI code paths outside this diff (for example src/report/index.ts or the CLI entry) that still call db.prepare or db.exec directly? If so, the claim that nothing calls prepare directly is false.
- What does /reports/budgets show in EXPLAIN QUERY PLAN on the 40,000-entry copy? Does the join to entries search an index?
- Materialising all occurrences now happens in one transaction. Was the old behaviour of committing progress per occurrence, so that a failure leaves earlier occurrences written, intentionally dropped? Is any cap needed on occurrences and JSON parameter size for a rule years behind on a daily cadence?
- Does EntryRepository.create do anything beyond the insert (validation, defaults, account checks) that createMany now skips?
- runDue reads the due rules outside the transaction, and advance no longer re-reads the rule. Is a second process advancing the same rule between the read and BEGIN IMMEDIATE considered out of scope?
