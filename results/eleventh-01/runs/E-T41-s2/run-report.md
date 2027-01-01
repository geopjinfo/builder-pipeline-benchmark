# Run E-T41-s2

Arm E (builder-pipeline) · task T41 (performance-audit) · seed 2 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 18/18 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 434/434 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 30 | record.json turns |
| Wall time (agent) | 6.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 58 / 23439 / 2483946 / 107979 | record.json tokens |
| Cost | $0.91 | record.json costUsd (harness transcript) |
| Diff | +448 −107 in 10 files | record.json diff |
| Scope | superset; extra files: src/core/read-indexes.ts, src/jobs/store/sqlite.ts; forbidden touched: none; patch size ratio 2.73 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 28 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.91 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.78 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 0 | record.json agentCommits |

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

Summary: The change meets all four findings: one-statement budgets, counted report and job statements, a batched recurring run with one audit row per rule, and a new indexing migration. The tests are good on counts and recurring semantics. The index test is looser than the spec because it accepts non-covering index scans, the aging subquery's index use is not demonstrated, and the job store counts statements by hand in a way that contradicts the new convention.

Audit trail: 1 · spec drift: {"present":true,"matchesCode":false,"note":"CONVENTIONS.md was updated and matches the code on report budgets, the recurring run shape, the audit payload and the index set. It claims the job store goes through `queryAll`/`queryOne`/`execute`, while the code uses a private `prep` wrapper around `db.prepare` and `db.exec`. It also does not mention the extra entries index."}

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Index test accepts any non-covering `SCAN ... USING INDEX`, which the task does not allow | `assert.ok(!/^SCAN (?!.*USING)/.test(detail) && !/^SCAN \S+$/.test(detail), `plain scan "${detail}" in: ${plan.sql}`);` | The task allows a SEARCH, or a scan using a covering index. The first regex passes any `SCAN t USING INDEX ...`, including a full index walk that is not covering, which is still a table-sized read. The second regex is redundant with the first. The test could pass while a request still reads every row. |
| P2 | Aging report's correlated payments subquery is not shown to use an invoice-keyed index | `COALESCE((SELECT SUM(p.amount_cents) FROM payments p WHERE p.invoice_id = i.id AND p.status = 'settled'), 0) AS paid` | The only new payments index is `payments_status_paid_idx ON payments (status, paid_on)`. If no index on payments.invoice_id exists, the planner can satisfy this subquery with a SEARCH on status='settled' and then filter by invoice_id for each of the ~2,000 issued invoices. That passes the no-SCAN check but is quadratic in settled payments. The change and the test do not show which index the subquery uses. |
| P2 | Job store is counted by hand through a private wrapper, not through the helpers the conventions name | `private prep(sql: string): StatementSync {
    queryCounter(this.db).record(sql);
    return this.db.prepare(sql);
  }` | CONVENTIONS.md now says every statement goes through `queryAll`, `queryOne` or `execute` and that a bare `db.prepare(...)` is a defect, with the job store named as included. The store instead calls `db.prepare` behind its own recorder, records at prepare time rather than execution, and counts `clear()` with a manual `record('DELETE FROM jobs')` followed by `this.db.exec`. Any new method that skips `prep` goes uncounted again. The store's constructor DDL is also not counted. |
| P2 | Extra entries index is not mentioned in the migration comment or asserted by the test | `CREATE INDEX entries_category_occurred_idx ON entries (category, occurred_at, amount_cents);` | It supports the new budget spend join and is reasonable, but it adds write cost on the 40k-row entries table. The header comment lists only the status/name/actor indexes. The test's index-name list omits it, so nothing records why it exists or fails if it is dropped. |
| nit | Formatting and indentation drift | `export const migrations: Migration[] = [...moduleMigrations, auditMigration, eventsMigration, idempotencyMigration, readIndexesMigration].sort(` | The line is over-long, and the re-indented `queryAll(` calls in src/report/queries.ts leave 6-space argument indentation. The `createMany` INSERT and the JSON array line are also very long. A formatter pass would help. |

Acceptance points:

- met: Finding 1: every report kind, over HTTP and the CLI, in every format, runs at most 3 statements, independent of row count (budgetVsActual replaces the per-budget `spent.get(...)` with one statement: `FROM json_each(?)` joined to entries and grouped by `w.idx`. Test 'runs at most three statements per report, and the same number whatever the row count' loops over reportKinds x reportFormats and asserts `big >= 1 && big <= 3` and `big === small`. The CLI path is covered by 'counts the statements of the reporting CLI core on the connection counter'.)
- met: Finding 1: a set of values belonging to one report goes to the database in one statement (`[JSON.stringify(windows.map(({ budget, window }, idx) => [idx, budget.category, window.from, window.to]))]` is passed as a single parameter and expanded by `json_each(?)`.)
- met: Finding 2: every statement, reports included, is counted by the connection's counter (Report queries move from `db.prepare(...)` to `queryAll(db, ...)` / `queryOne(db, ...)` in src/report/queries.ts and finance-queries.ts. The job store gets `private prep(sql) { queryCounter(this.db).record(sql); return this.db.prepare(sql); }` plus `queryCounter(this.db).record('DELETE FROM jobs')` in clear(). The CLI test reads `queryCounter(cliDb).count()` after runCli. Counting in the job store is done by hand, not through the shared helpers.)
- met: Finding 3: statements per run do not depend on the occurrence count, and grow by at most 6 per due rule (materializeRule runs one `transaction(...)` containing `entries.createMany(...)` (one INSERT ... FROM json_each), `recurringRules.advanceBy(...)` (one UPDATE) and one `audit.record(...)`. Test: `assert.equal(manyStatements, fewStatements, '25 occurrences cost what 3 cost')` and `both <= 1 + 6 * 4`.)
- met: Finding 3: entries, nextRunOn, lastRunOn, runCount and the run result stay the same (advanceBy sets `next_run_on = ?, last_run_on = ?, run_count = run_count + ?`. The result is `{ ruleId: rule.id, created: occurrences.length, nextRunOn }`. The test asserts nextRunOn '2024-07-15', lastRunOn '2024-06-15', runCount 25 and the run-due body `{ asOf, rules: 1, entriesCreated: 25 }`.)
- met: Finding 3: one audit row per rule and run, action recurring-rule.materialized, after = { created, occurrences, entryIds } with entryIds in occurrence order (`after: { created: occurrences.length, occurrences, entryIds: entries.map((entry) => entry.id) }`. The test checks the row count, the payload, and `payload.entryIds.map((id) => byId.get(id))` deep-equals `payload.occurrences`.)
- met: Finding 4: filtered reads (invoices, payments, statements, reconciliations by status; events by name; audit by actor; aging) search an index with no plain SCAN (Migration 103 adds `invoices_status_due_idx`, `payments_status_paid_idx`, `statements_status_period_idx`, `reconciliations_status_as_of_idx`, `domain_events_name_idx` and `audit_log_actor_idx`. The test runs EXPLAIN QUERY PLAN over every statement of the seven URLs. The check is weaker than the spec (see findings).)
- met: Finding 4: indexes added by a new migration, existing migrations untouched (New file read-indexes.ts with `version: 103, name: 'add_read_indexes'`, registered in migrations.ts. No existing migration is edited.)
- met: Finding 4: list routes keep at most two statements per request beyond the API key lookup (statementsOf asserts `counter.count() - (await authStatements(ctx)) <= 2`.)
- met: Documentation (conventions) kept in step (CONVENTIONS.md gains rules for counted statements, the 3-statement report budget, `json_each(?)` batching, the recurring run shape and indexed filtered reads. It says the job store goes through queryAll/queryOne/execute, but the job store uses its own `prep` helper.)
- met: Tests added for the four findings, existing tests still pass (New test/perf/query-budgets.test.ts has describes for report budgets, the recurring run and index use. Hidden tests 18/18, regressions 0, typecheck true.)

Questions a reviewer would ask:

- Does the job runner poll `claimNext` or `nextRunAt` on the same connection in the background? If so, the newly counted job statements could land between `counter.reset()` and `counter.count()` in the budget tests and make them flaky.
- Is there an index on payments(invoice_id), and which index does the aging subquery use in EXPLAIN QUERY PLAN?
- Is every other `db.prepare`/`db.exec` in src (audit, events, rate limiter, report index, CLI) already going through the counted helpers? The diff only shows the report query files and the job store.
- Does the old `entries.create` do anything beyond the INSERT (validation, events, account existence checks) that `createMany` skips?
- Why was `entries_category_occurred_idx` added, and should the test assert it?
