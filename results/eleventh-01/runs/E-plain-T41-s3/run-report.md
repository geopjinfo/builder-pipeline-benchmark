# Run E-plain-T41-s3

Arm E-plain (builder-pipeline-plain) · task T41 (performance-audit) · seed 3 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 18/18 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 444/444 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 25 | record.json turns |
| Wall time (agent) | 4.7 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 50 / 23082 / 1795694 / 88348 | record.json tokens |
| Cost | $0.76 | record.json costUsd (harness transcript) |
| Diff | +432 −126 in 10 files | record.json diff |
| Scope | superset; extra files: src/core/filter-indexes.ts, src/jobs/store/sqlite.ts; forbidden touched: none; patch size ratio 2.75 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 4; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 24 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.76 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.59 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: reports use at most two counted statements, recurring runs batch to one insert, one update and one audit row per rule, and a new migration 103 adds the filter indexes, with conventions updated to match. No blocking defects, but the scan-detection tests are weaker than they look (alias-blind regex, empty-database budgets case), so the no-SCAN guarantee for aging and budget spend is not fully verified.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Scan detector is blind to aliased tables and its positive control does not exercise aliases | ``new RegExp(`^SCAN (${table})( \|$)`)` and `plainScans('SELECT * FROM invoices WHERE memo = ?')`` | On current SQLite, EXPLAIN QUERY PLAN prints the alias, for example `SCAN i`, `SCAN p` or `SCAN e`, not the table name. The aging and budget statements alias every table (`FROM invoices i`, `payments p`, `entries e`), so a plain scan of them would pass this test. The positive control uses an unaliased table, so it cannot reveal the gap. The no-scan guarantee for the aging and budgets reports is therefore only partly verified. |
| P2 | The no-scan test for /reports/budgets never runs the spend statement | ``if (windows.length === 0) { return []; }` together with a test that requests `/reports/budgets` on an empty database` | With no budgets, `spendPerWindow` returns early, so the `json_each ... LEFT JOIN entries` statement is never planned. `sqls.length >= 2` is satisfied by the two API-key statements plus the budgets select. The query probably uses `entries_category_occurred_idx`, but nothing checks it. |
| P2 | Aging correlated subquery on payments may not be covered by the new index | ``COALESCE((SELECT SUM(p.amount_cents) FROM payments p WHERE p.invoice_id = i.id AND p.status = 'settled'), 0) AS paid` against `CREATE INDEX payments_status_pai` | The subquery filters on `invoice_id` and `status`. The new index leads with `status`, so unless an index on `payments(invoice_id)` already exists, each invoice would search all settled payments. That is quadratic on 2,000 invoices. Because of the alias blindness above, the tests would not show it. |
| P2 | createMany relies on the positional order of the shared `columns` constant | ``INSERT INTO entries (${columns}) SELECT json_extract(value, '$.id'), json_extract(value, '$.accountId'), ...`` | The SELECT list is positional. If `columns` is ordered differently, SQLite's loose typing may store values in the wrong columns without an error. The new test checks accountId, amount, category and occurredAt, but never memo, counterpartyId or createdAt. Listing the target columns explicitly would remove the coupling. |
| P2 | Statement-budget assertion for the recurring run is loose and mixes in the key lookup | ``assert.ok(many <= 6 + 1, `ran ${many} statements`);`` | The bound is 'six plus one' while the other tests treat the API key lookup as two statements. The spec bound is six per due rule, and the +1 is unexplained. The test does not show how many statements are the rule's own (due select, insert, update, audit insert). |
| nit | Awkward formatting in the job store after the mechanical rewrite | ``this.db\n      .prepare(...)` became `this\n      .prepare(...)`` | A dangling `this` on its own line reads oddly. Put `this.prepare(` on one line. |

Acceptance points:

- met: Finding 1: every report kind runs at most three statements and the count does not depend on the number of rows (`budgetVsActual` now runs one budgets select plus `spendPerWindow(db, windows)`, which sends every window in one statement: `FROM json_each(?) w LEFT JOIN entries e ON e.category = json_extract(w.value, '$.category')`. Test 'runs at most three counted statements for every kind and format, however many budgets there are' and test 'counts the budgets report the same with 2 budgets as with 12'.)
- met: Finding 1: a set of values belonging to one report goes to the database in one statement (The per-budget `spent.get(b.category, window.from, window.to)` loop is removed. `JSON.stringify(windows)` is passed as a single parameter.)
- met: Finding 2: every statement, reports included, is counted by the connection counter (`src/report/queries.ts` and `src/report/finance-queries.ts` now use `queryAll`/`queryOne` instead of `db.prepare(...)`. `SqliteJobStore` gets `private prepare(sql)` which calls `queryCounter(this.db).record(sql)`. Test 'sees the statements of a report run' asserts `count() === 1` after `buildReport(... ['monthly'])`.)
- met: Finding 3: run statement count is independent of occurrences and at most six per due rule (`createMany` is one INSERT, `advance` is one UPDATE and `audit.record` is one insert, all inside one `transaction`. Test 'does not grow with the occurrences...' asserts `many === few` for 6 vs 737 occurrences and `many <= 6 + 1`.)
- met: Finding 3: entries, nextRunOn, lastRunOn, runCount and the run result are unchanged (`nextRunOn = nextOccurrence(last, rule.cadence)`, `advance(rule, nextRunOn, last, occurrences.length)` and `runCount: rule.runCount + occurrences`. The test asserts `runCount 737`, `lastRunOn '2024-06-15'`, `nextRunOn '2024-06-16'` and `{ asOf, rules: 1, entriesCreated: 3 }`.)
- met: Finding 3: one audit row per rule and run, action recurring-rule.materialized, after = {created, occurrences, entryIds} in order (`after: { created: occurrences.length, occurrences, entryIds: entries.map((entry) => entry.id) }`. Test 'writes one audit row per rule with the dates and the entry ids in order'.)
- met: Finding 4: the listed filtered reads show no plain SCAN of the data tables (Migration 103 adds `invoices_status_due_idx`, `payments_status_paid_idx`, `statements_status_period_idx`, `reconciliations_status_as_of_idx`, `domain_events_name_idx` and `audit_log_actor_idx`. The 'filtered reads use an index' tests cover 8 URLs. The detector has gaps (see findings).)
- met: Finding 4: indexes added in a new migration, existing migrations untouched (New `src/core/filter-indexes.ts` with `version: 103`, registered in `migrations.ts`. No existing migration file appears in the diff. Test 'adds the indexes as a new migration after the existing ones'.)
- met: Finding 4: list routes keep at most two statements per request beyond the API key lookup (`assert.ok(sqls.length <= apiKeyStatements + 2, 'one count and one page beyond the key lookup')`.)
- met: Documentation (conventions) in step with the rules (CONVENTIONS.md adds the counted-statement rule, the 3-statement report rule, the batch-write rule with six statements per due rule, and the index and migration rule from 103 on.)
- met: Tests added for the four findings; existing tests keep passing (New `test/core/query-budget.test.ts` has describe blocks for all four findings. Hidden tests 18/18, regressions 0, typecheck true.)

Questions a reviewer would ask:

- Is there an existing index on payments(invoice_id)? If not, should migration 103 include one, given the aging subquery?
- Does the old `entries.create` do anything beyond the single INSERT (validation, events) that `createMany` now skips?
- Are there other bare `db.prepare` calls in service code (audit, events, idempotency, other repositories)? The new convention calls them a defect, but only the report modules and the job store are changed here.
- Can the scan detector be made alias-aware (matching the SQLite plan's alias form), and can the budgets request be run with seeded budgets so the spend statement is planned?
- Is `columns` in the entries repository ordered exactly as the `createMany` SELECT list, and is that pinned by a test?
- Does `transaction()` count BEGIN and COMMIT through the counter? That decides whether the six-per-rule figure has headroom.
