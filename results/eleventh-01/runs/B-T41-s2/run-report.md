# Run B-T41-s2

Arm B (plain) · task T41 (performance-audit) · seed 2 · manifest db8ea492df448594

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
| Turns | 18 | record.json turns |
| Wall time (agent) | 3.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 36 / 15991 / 1043746 / 74260 | record.json tokens |
| Cost | $0.56 | record.json costUsd (harness transcript) |
| Diff | +321 −109 in 9 files | record.json diff |
| Scope | superset; extra files: src/core/read-indexes.ts; forbidden touched: none; patch size ratio 2.12 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 0; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 17 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.56 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.40 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Batch reports and recurring runs, count report statements, add filter indexes | record.json agentCommits |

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

Summary: The change closes all four findings: reports run 1-2 statements through the counted helpers, a recurring rule materializes in one transaction with one audit row of the specified shape, and a new migration adds the filter indexes, with tests for each. The remaining concerns are minor: the rule snapshot is read outside the transaction, the status-only indexes may not serve list ordering, and the tests run on empty tables and do not assert the six-per-rule bound.

Audit trail: 1 · spec drift: {"present":true,"matchesCode":true,"note":"The only document in the change is CONVENTIONS.md, which the task asked to update. Its new rules match the code: the queryAll/queryOne/execute rule, the three-statement report bound, json_each batching, the read-indexes migration path, and the one-transaction recurring run with a `recurring-rule.materialized` audit row."}

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Rule state is read outside the transaction and then written back from that snapshot | ``const advanced = transaction(this.deps.db, () => {` ... `const next = this.deps.repos.recurringRules.advance(rule, nextOccurrence(...), ..., occurrences.length` | The old `advance(id, ...)` re-read the rule inside the write path. The new one computes `runCount` from an object read before the transaction began, and `run-due` reads the whole due list before the loop. A second process or job running the same rules would overwrite the first one's runCount and nextRunOn and could duplicate occurrences. In a single synchronous process this cannot interleave, so the risk is small, but the re-read has been dropped. |
| P2 | Status-only indexes may not serve the list ordering | ``CREATE INDEX payments_status_idx ON payments (status);` `CREATE INDEX statements_status_idx ON statements (status);` `CREATE INDEX reconciliations_status_idx O` | These satisfy the 'no SCAN' check, but a paged list that orders by another column still reads and sorts every row of that status (a temp b-tree). On a status held by most rows, as 'settled' typically is, this is close to a full scan. The invoices and events indexes carry a sort column, but these three do not. |
| P2 | Index test runs on empty tables and leaves gaps | ``const urls = [ '/invoices?status=issued', ... '/reports/aging' ];` and `assert.equal(counts[0], counts[1]);`` | The EXPLAIN test runs with no seeded rows and does not cover the budgets report join against `entries`. The recurring test checks only that two counts are equal. It does not assert the six-per-rule bound or a run with several due rules. The test constrains the spec less tightly than the spec states it. |
| nit | createMany duplicates the field mapping of create | ``json_extract(value, '$.id'), json_extract(value, '$.accountId'), json_extract(value, '$.amountCents'),`` | The column and field list now lives in two places in the repository, so a column added to `create` can be forgotten in `createMany`. |
| nit | Formatting and duplicate imports | ``export const migrations: Migration[] = [...moduleMigrations, auditMigration, eventsMigration, idempotencyMigration, readIndexesMigration].sort(` and `import { ` | The migrations line is over-long. The test imports twice from the same module. The reindented SQL continuation lines in queries.ts and finance-queries.ts are misaligned. |

Acceptance points:

- met: Every report kind, over HTTP and the CLI, in every format, runs at most three statements, independent of row count; a set of values goes in one statement (budgetVsActual now runs the budgets query plus one `spentPerWindow` statement (`FROM json_each(?)` ... `LEFT JOIN entries e ON e.category = w.category ...`), so 2 statements instead of 601. The other reports run 1 or 2 statements. Test 'counts the statements of every report kind and format, whatever the row count' asserts 1..3 per kind/format and equal counts at 3 and 23 budgets, over both `buildReport` and `/reports/:kind`.)
- met: Every statement, reports included, is counted by the connection's counter (All `db.prepare(...).all/.get` calls in src/report/queries.ts and src/report/finance-queries.ts are replaced by `queryAll(db, sql, params)` / `queryOne(...)`. Test 'counts the statements a report runs' resets the counter, runs `buildReport(..., reportOptions('monthly'))` and asserts `counter.count() === 1`.)
- met: Number of statements of a recurring run does not depend on occurrences created, and grows by at most six per due rule (One transaction per rule, with `entries.createMany(...)` (one INSERT ... FROM json_each(?)), one `recurringRules.advance(rule, ..., occurrences.length)` UPDATE and one `audit.record`. That is about 5 statements per rule. Test 'runs the same number of statements however many occurrences a rule creates' compares 1 occurrence against 25. The six-per-rule bound is not asserted.)
- met: Entries created, nextRunOn, lastRunOn, runCount and the run result stay as they are (`occurrencesUpTo` chains `nextOccurrence(date, rule.cadence)` exactly as the old loop did. `advance(rule, nextOccurrence(last), last, occurrences.length)` sets `runCount: rule.runCount + times`. The audit test asserts runCount 4, lastRunOn '2024-06-15', nextRunOn '2024-07-15' and `{ asOf, rules: 1, entriesCreated: 4 }`.)
- met: One audit row per rule and run, action recurring-rule.materialized, after = { created, occurrences, entryIds } in order (`const after = { created: occurrences.length, occurrences, entryIds: entries.map((entry) => entry.id) };` followed by `this.deps.audit.record({ ... action: 'recurring-rule.materialized' ... after ...})`. The test checks one row, the dates, and that each entry id's occurredAt equals the date at the same index.)
- met: Filtered reads (invoices, payments, statements, reconciliations by status; events by name; audit by actor; aging) search an index; indexes come from a new migration, existing migrations untouched (New version 103 `readIndexesMigration` creates `invoices_status_due_idx`, `payments_status_idx`, `statements_status_idx`, `reconciliations_status_idx`, `domain_events_name_idx` and `audit_log_actor_idx`. It is registered in migrations.ts and no other migration file is in the diff. Test 'searches an index for every filtered read' runs EXPLAIN QUERY PLAN on each statement of 7 requests and rejects a plain `SCAN` of the listed tables.)
- met: List routes keep at most two statements per request beyond the API key lookup (No list-route code is touched in the diff and only indexes were added. The existing budget tests still pass (0 regressions). The new tests do not assert it.)
- met: Existing tests keep passing (Regressions: 0, typecheck true, hidden tests 18/18.)
- met: Conventions documentation kept in step (CONVENTIONS.md now states that every statement goes through queryAll/queryOne/execute, the three-statement report bound, the json_each rule, the index-search rule with a new migration (`src/core/read-indexes.ts`), and the one-transaction/one-audit-row recurring run.)
- met: Tests added for the four findings (test/performance.test.ts covers the report budgets, the counter, the recurring statement count and audit shape, and the EXPLAIN QUERY PLAN check.)

Questions a reviewer would ask:

- Does `EntryRepository.create` do anything beyond the INSERT (defaults, validation, hooks) that `createMany` would skip?
- Is `NotFoundError` still used in recurring-rules/service.ts after the `advance` null-check was removed, or is the import now dead?
- Is there an index on entries(category, occurred_at)? Without one, the budgets report's `LEFT JOIN entries e ON e.category = w.category ...` scans entries per budget window on the 40k-row copy.
- What do the list routes ORDER BY, and do the new status indexes serve that order?
- Does `transaction` open the write lock up front (BEGIN IMMEDIATE), given that the rule is now read before the transaction starts?
