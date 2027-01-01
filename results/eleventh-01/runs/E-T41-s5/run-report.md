# Run E-T41-s5

Arm E (builder-pipeline) · task T41 (performance-audit) · seed 5 · manifest 0b36449c0faae4f5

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
| Turns | 25 | record.json turns |
| Wall time (agent) | 4.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 46 / 24135 / 1813407 / 101020 | record.json tokens |
| Cost | $0.83 | record.json costUsd (harness transcript) |
| Diff | +421 −103 in 11 files | record.json diff |
| Scope | superset; extra files: src/core/db.ts, src/core/read-indexes.ts, src/jobs/store/sqlite.ts; forbidden touched: src/core/db.ts; patch size ratio 2.58 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 1; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 23 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.83 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.62 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings in the code: the budgets report now needs two statements, reports and the job store feed the counter, a rule's occurrences are materialized in one insert, one update and one audit row (six statements per due rule), and a new migration 103 indexes the filtered reads. The main weaknesses are in the tests: the plan assertion misses aliased tables, the budgets test never asserts its statement count, and CLI coverage is a single kind and format.

Audit trail: 1 · spec drift: {"present":true,"matchesCode":true,"note":"The only document is docs/CONVENTIONS.md, which the task asked to keep in step. Its new rules agree with the code: the counter covers repositories, reports, job store and BEGIN/COMMIT/ROLLBACK; reports run at most three statements; one `createMany`, one rule update and one audit row per rule; at most six statements per due rule; the indexes live in `src/core/read-indexes.ts` at version 103. The one imprecision is the 'bare db.prepare is a defect' wording, which the job store's `prep()` technically contradicts."}

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Plan assertion cannot see aliased tables, so the aging check is largely vacuous | ``assert.ok(!new RegExp(`^SCAN (${table})( \|$)(?!.*(USING (COVERING )?INDEX))`).test(detail) \|\| /USING (COVERING )?INDEX/.test(detail), `plain scan of ${table` | Newer SQLite prints the alias in plan rows (`SCAN i`, `SCAN p`), not the table name. The aging query reads `invoices i` and `payments p`, so a plain scan of either would not match `^SCAN invoices`. The test could pass while a table scan is present. The regex also only matches rows starting with `SCAN`, so it ignores nested or prefixed detail text. |
| P2 | Budgets-report test is titled 'in two statements' but never asserts a count | ``it('computes the budgets report in two statements and keeps its figures', async () => {` ... `queryCounter(ctx.db).reset();` (no later `count()` read in that t` | The name claims a statement budget the body does not check. Only the figures are asserted. The count is covered elsewhere only as '<= 3', which would not catch a regression from 2 to 3. |
| P2 | CLI coverage is limited to one kind and one format | ``runCli(['budgets', '--format', 'json', '--as-of', '2024-06-15'], {`` | The task requires at most three statements over HTTP and the CLI in every format. The loop over all kinds and formats goes through `ctx.app.inject` only. A CLI-specific uncounted or extra statement in another kind or format would pass. |
| P2 | Convention says a bare db.prepare outside core/db.ts is a defect, but the change adds one | ``a bare `db.prepare` outside `src/core/db.ts` is a defect.` vs `private prep(sql: string): StatementSync { recordStatement(this.db, sql); return this.db.prepare` | The job store is counted, so the behaviour is right. The documented rule is stated more absolutely than the code follows it. The test file also calls `ctx.db.prepare` directly. The wording should say 'uncounted' or the store should go through a db helper. |
| P2 | entries_category_occurred_idx has no test | ``CREATE INDEX entries_category_occurred_idx ON entries (category, occurred_at);`` | This index backs the budgets-report join, but the migration test lists six index names and omits it. No plan check covers the budgets report's entries access. Nothing shows the new join query actually uses it. |
| nit | Dead-looking older method and test scaffolding | ``advance(id: string, nextRunOn: string, lastRunOn: string): RecurringRule \| undefined {` ... `void execute;`` | `advance` sits next to the new near-duplicate `advanceBy`, and may now be unused. `execute` is imported only to be silenced with `void execute;` in the test. |
| nit | Formatting damage from the mechanical rewrite | ``const rows = queryAll<{ id: string; ... }>(
    db,
      `SELECT i.id, i.number, ...` and `const row = this
      .prep(...)`` | The SQL template literals are mis-indented relative to the new call shape, and `this\n.prep(` is an odd line break. A formatter run would fix both. |
| nit | Batch entries share one timestamp | ``const now = this.clock.now().toISOString();` ... `createdAt: now,
      updatedAt: now,`` | The old per-occurrence path read the clock for each entry. Under a real clock the created_at values now collapse to one instant. This is probably acceptable, but it is a small observable change. |

Acceptance points:

- met: F1: every report kind (HTTP and CLI, every format) runs at most three statements, constant in the number of rows (budgetVsActual now runs the budgets select plus one aggregate: `FROM json_each(?) p LEFT JOIN entries e ON e.category = json_extract(p.value, '$.category') ... GROUP BY p.key`. The other reports keep their single or double statement. The test 'runs every report kind in at most three statements, whatever the row count and format' loops over `reportKinds` x `reportFormats` at 2 and 12 budgets and asserts `reportStatements >= 1 && reportStatements <= 3` and equal counts across sizes. Only the HTTP path is looped. The CLI is tested for budgets/json only.)
- met: F1: a set of values belonging to one report goes to the database in one statement, never one per row (The removed per-budget `spent.get(b.category, window.from, window.to)` loop is replaced by `const probes = JSON.stringify(budgets.map((b, i) => ({ i, category: b.category, from: windows[i]?.from, to: windows[i]?.to })));` bound as one parameter.)
- met: F2: every statement the service runs, reports included, is counted by the connection's counter (Report queries moved from `db.prepare(...)` to `queryAll(db, ...)` / `queryOne(db, ...)`. The job store routes through `this.prep()`, which calls `recordStatement(this.db, sql)`. `transaction()` records `'BEGIN IMMEDIATE'`, `'COMMIT'` and `'ROLLBACK'`. Tests: 'counts a report run on the connection counter' and 'counts the reporting CLI statements on the connection counter'.)
- met: F3: statements of a run of due rules are independent of the number of occurrences and at most six per due rule (Per rule: BEGIN IMMEDIATE, rule select via `this.get(id)`, `entries.createMany`, `recurringRules.advanceBy`, `audit.record` and COMMIT, which is six. `runDue` calls `materializeRule`, which skips the extra `exists` check. Test: `assert.equal(large.statements, small.statements); assert.ok(large.statements - idle <= 6, ...)` with 2 vs 25 occurrences.)
- met: F3: entries created, nextRunOn, lastRunOn, runCount and the run result are unchanged (Test asserts `{ ruleId: rule.id, created: 24, nextRunOn: '2024-07-01' }`, `stored?.lastRunOn === '2024-06-01'` and `stored?.runCount === 24`. `advanceBy` sets `runCount: existing.runCount + occurrences`.)
- met: F3: one audit row per rule and run, action recurring-rule.materialized, after = { created, occurrences, entryIds } in order (`after: { created: entries.length, occurrences, entryIds: entries.map((e) => e.id) }`. The test checks exactly one row, ordered occurrences, and `assert.deepEqual(after.entryIds, written.map((r) => r.id))`.)
- met: F4: no plain SCAN of the named tables for the listed filtered reads and the aging report (Migration 103 adds `invoices_status_due_idx`, `payments_status_paid_idx`, `statements_status_period_idx`, `reconciliations_status_as_of_idx`, `domain_events_name_idx` and `audit_log_actor_idx`. Test 'searches an index for every filtered read' covers the seven URLs. The assertion is weaker than it looks (see findings).)
- met: F4: indexes added by a new migration, existing migrations untouched (New `src/core/read-indexes.ts` with `version: 103, name: 'add_read_indexes'`, registered in `migrations.ts`. Only an import and an array entry change there. The test checks the `schema_migrations` row.)
- met: F4: list routes still run at most two statements per request beyond the API key lookup (Test: `assert.ok(own <= 2, `${url} runs ${own} statements`)` for invoices, payments, statements and reconciliations, with api_keys statements filtered out.)
- met: Existing tests keep passing; conventions kept in step; tests added for the four findings (Regressions: 0, typecheck true. CONVENTIONS.md §6 is extended with counter, report, batch-write and index rules. `test/core/performance-findings.test.ts` is added with cases for all four findings.)

Questions a reviewer would ask:

- Did you check that no report or CLI path (for example src/report/index.ts, cli.ts, the route handlers) still calls `db.prepare` or `db.exec` directly? The diff only shows the query files.
- The job store's construction-time schema statements (a CREATE TABLE in the constructor, if there is one) are not recorded. Is that intended given 'every statement the service runs'?
- Why does `materialize` run `exists(id)` before the transaction when `materializeRule` already throws NotFoundError from `this.get(id)`? It costs one extra statement on the public path.
- Materialization is now all-or-nothing per rule. Previously each occurrence committed on its own, so a failure partway kept the earlier ones. Is that change intended?
- Do the list routes' ORDER BY columns match the index column order, for example `invoices_status_due_idx (status, due_on, number)`? If not, each page still sorts every matching row through a temp b-tree.
- Was `EXPLAIN QUERY PLAN` run by hand against the aliased aging and budgets queries, given that the test regex cannot see aliases?
