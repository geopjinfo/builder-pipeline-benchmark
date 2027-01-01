# Run B-T41-s5

Arm B (plain) · task T41 (performance-audit) · seed 5 · manifest db8ea492df448594

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 18/18 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 435/435 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 20 | record.json turns |
| Wall time (agent) | 4.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 40 / 20724 / 1208122 / 77050 | record.json tokens |
| Cost | $0.64 | record.json costUsd (harness transcript) |
| Diff | +390 −112 in 10 files | record.json diff |
| Scope | superset; extra files: src/core/filter-indexes.ts, src/report/cli.ts; forbidden touched: none; patch size ratio 2.47 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 4; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 19 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.64 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.44 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Bound report and recurring-run statements, count reports, index filtered reads | record.json agentCommits |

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

Summary: The change closes all four findings with a plausible design: one JSON-parameter statement for budget spend and for entry inserts, report queries routed through the counted helpers, a single transaction and audit row per rule, and a new migration for the indexes. The main weaknesses are an index-plan test that cannot detect scans of aliased tables, no plan check of the new budgets statement, and a per-rule statement count that is only loosely bounded by the tests.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | The index test cannot see scans of aliased tables, so the aging report check is close to vacuous | ``return plan.map((row) => row.detail).filter((detail) => listedTables.some((table) => detail.startsWith(`SCAN ${table}`)));`` | The aging query is written `FROM invoices i JOIN counterparties c ...` with `payments p` in a subquery. SQLite prints the alias in the plan detail (`SCAN i`), so `startsWith('SCAN invoices')` does not match it. A regression to a full scan of invoices or payments in the aging report would still pass. The EXPLAIN is also run without bound parameters, so the planner sees NULL for every `?`. Matching on the alias, or resolving it, would make the test meaningful. |
| P2 | The new budgets statement and the entries index are not covered by the plan check | ``LEFT JOIN entries e ON e.category = w.category AND e.amount_cents < 0 AND e.occurred_at >= w.from_on AND e.occurred_at <= w.to_on`` | The single statement now joins `json_each` to entries, and it depends on `entries_category_occurred_idx` to avoid a per-window scan of entries. The index test only visits list routes, events, audit and aging, so nothing checks that the budgets report searches that index. The alias `e` would also defeat the detector (see the alias finding). |
| P2 | advance() re-reads a rule the caller already holds | ``const existing = this.findById(id);` (context line in `advance`)` | `materialize` already loaded the rule with `this.get(id)`, and `advance` fetches it again before the UPDATE. That is a redundant statement per rule, in a path that has a hard six-per-rule budget. It should take the loaded rule, or use `run_count = run_count + ?` in the UPDATE. |
| nit | createMany duplicates the row construction of create, and the migration registration line is overlong | ``const entries: Entry[] = inputs.map((input) => ({ id: randomUUID(), accountId: input.accountId, ...`; `[...moduleMigrations, auditMigration, eventsMigration, i` | The two construction paths can drift apart. The registration line is long and likely fails the formatter. The `as string` casts on `occurrences[occurrences.length - 1]` could be one local const. |

Acceptance points:

- met: Every report kind, over HTTP and the CLI and in every format, runs at most three statements, and the same number whatever the row count (budgetVsActual drops the per-budget `spent.get(b.category, window.from, window.to)` loop for one `spentPerWindow` statement fed by `json_each(?)`. Test 'runs at most three statements per report, whatever the number of rows' compares 2 and 14 budgets for every kind and format. The HTTP test allows 2 to 4 statements, which is looser than the stated three.)
- met: The statement counter sees the reports (All report queries move from `db.prepare(...).all()` to `queryAll(db, ...)` and `queryOne(db, ...)`. buildReport and the CLI take `Database` instead of `DatabaseSync`. Test 'counts the statements of a report served over HTTP' asserts `counter.count() >= 2`.)
- met: A recurring run's statement count does not depend on occurrences and is at most six per due rule (`createMany` inserts all entries with `FROM json_each(?)`, one `advance(..., occurrences.length)` call, and one `audit.record`, in a single `transaction`. Tests: 'runs the same statements for 2 and for 24 occurrences' and 'keeps at most six statements per due rule'. The exact per-rule count (see question 1) is not proven by the diff.)
- met: Entries created, nextRunOn, lastRunOn, runCount and the run result stay the same (`advance(rule.id, nextRunOn, occurrences[occurrences.length - 1], occurrences.length)` gives `runCount: existing.runCount + runs`. The return value is `{ ruleId: id, created: occurrences.length, nextRunOn }`. The audit test checks runCount 3, lastRunOn '2024-06-01' and nextRunOn '2024-07-01'.)
- met: One audit row per rule and run, action recurring-rule.materialized, with after = { created, occurrences, entryIds } in order (`after: { created: entries.length, occurrences, entryIds: entries.map((entry) => entry.id) }`. The test checks that entryIds line up with the occurrence dates, and that no audit row is written when nothing is due.)
- met: Filtered reads search an index, using a new migration with existing migrations untouched (New file `filter-indexes.ts` (version 103) adds indexes on invoices(status,due_on,number), payments(status), statements(status), reconciliations(status), domain_events(name,occurred_at), audit_log(actor_id,recorded_at) and entries(category,occurred_at). It is registered in migrations.ts. The plan test (see the alias finding) is weaker than it looks.)
- met: List routes keep at most two statements per request beyond the API key lookup (No list code changed in the diff. No new test asserts this, but the index test runs the same list URLs.)
- met: Conventions documentation kept in step (CONVENTIONS.md now states that all SQL goes through queryAll/queryOne/execute, the three-statement report rule, the one-statement-per-set rule, six statements per due rule with one audit row per rule and run, and the index rule.)
- met: Tests added for the four findings (test/performance/findings.test.ts has describes 'report statements', 'recurring run statements' and 'filtered reads use an index'.)

Questions a reviewer would ask:

- How many statements does one due rule actually run: get, createMany, the findById and UPDATE inside advance, audit.record, and BEGIN/COMMIT if the transaction helper goes through the counted path? Is that at most six, and by how much does `1 + 1 + 3 * 6` in the test loosen the bound?
- Does the old `entries.create` do anything beyond the insert (validation, events) that `createMany` now skips?
- Is `entries_category_occurred_idx` a duplicate of an index that already exists on entries?
- Do the events and audit list routes accept other filters (entity, date range) that the new two-column indexes do not serve, or are they all index-backed?
- Previously a failure partway left the earlier occurrences committed. Now the whole run is one transaction, so a failure rolls back every occurrence. Is that change intended?
