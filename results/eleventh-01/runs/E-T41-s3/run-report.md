# Run E-T41-s3

Arm E (builder-pipeline) · task T41 (performance-audit) · seed 3 · manifest 0b36449c0faae4f5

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
| Turns | 24 | record.json turns |
| Wall time (agent) | 5.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 44 / 18461 / 1659035 / 93100 | record.json tokens |
| Cost | $0.72 | record.json costUsd (harness transcript) |
| Diff | +354 −81 in 9 files | record.json diff |
| Scope | superset; extra files: src/core/read-indexes.ts; forbidden touched: none; patch size ratio 2.14 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 22 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.72 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.57 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings: the budget spend moves into one json_each statement, report queries go through the counted helpers, the recurring run becomes one transaction per rule with a bulk insert and a single audit row, and a new migration adds the read indexes. The remaining issues are weak test guards (the scan regex misses aliased tables, the counter test only asserts at least one counted statement), a positional-column coupling in createMany, and a one-statement difference when no budget is live.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Scan detector in the finding-4 test misses aliased tables, which is how the aging query is written | `const plain = new RegExp(`^SCAN ${table}( \|$)`).test(detail) && !/COVERING INDEX/.test(detail);` | The aging query uses `FROM invoices i`, `payments p` and correlated subqueries on those aliases. SQLite prints the alias, not the table name, in EXPLAIN QUERY PLAN output for aliased sources (for example 'SCAN i'). The regex would not catch a full scan of invoices or payments there. The test can pass while the aging report still scans, so the aging claim rests on the hidden tests alone. |
| P2 | Counter test only proves at least one report statement is counted, not all of them | `assert.ok(total >= 1, `${kind} ${format}: the report left the counter untouched`);` | A report that mixes counted and uncounted (bare prepare) statements would still pass this assertion. Finding 2 asks that every statement be counted. The test would be stronger if it compared the counter with an independent count (a spy on prepare), or asserted the exact expected count per kind. The doc rule 'a bare db.prepare outside the migrations is a defect' has no enforcing check. |
| P2 | createMany depends on the column order of the shared `columns` constant matching a hard-coded SELECT order | ``INSERT INTO entries (${columns})
       SELECT json_extract(value, '$.id'), json_extract(value, '$.accountId'), json_extract(value, '$.amountCents'),` | The nine json_extract expressions are positional, while the target list comes from `columns`. If `columns` is reordered or extended, the insert silently writes values into the wrong columns. Naming the target columns explicitly in this statement would remove the coupling. |
| P2 | Budgets report runs one statement, not two, when no budget is live | `if (live.length > 0) {
    const windows = live.map(` | The task says the statement count is the same whatever the number of rows. The count is 2 with any live budgets and 1 with none. It is within the three-statement cap and arguably a sensible short-circuit, but it is a literal deviation, and the tests only compare 3 against 30 budgets. |
| P2 | Test named for inactive rules only exercises a not-yet-due rule; fixtures swallow errors | `it('writes nothing for an inactive or not yet due rule', async () => {
    const rule = await createRecurringRule(ctx, { nextRunOn: '2030-01-01' });` | No inactive rule is created, so the `!initial.active` branch is untested. In the finding-4 test, `createStatement(...).catch(() => undefined)` and `createReconciliation(...).catch(() => undefined)` hide fixture failures, so those list queries may be checked against empty tables without anyone noticing. A multi-rule runDue bound (at most 6 per rule) is also not asserted. |
| nit | Redundant re-read of the rule inside the transaction, plus formatting and cast noise | `const rule = this.deps.repos.recurringRules.findById(initial.id);
      if (!rule) {
        throw new NotFoundError('RecurringRule', initial.id);` | runDue already holds the row from `due()`, so this costs one of the six allowed statements per rule. It is harmless for single-process SQLite and fits the budget. Separately, `[...(params as never[])]` copies and casts for no reason, and the re-indented SQL blocks in finance-queries.ts and queries.ts are misaligned (for example "const rows = queryAll<Row>(db," followed by an unindented template). |

Acceptance points:

- met: Every report kind (HTTP and CLI, every format) runs at most three statements, and the same number whatever the row count; one statement for a set of values belonging to one report (budgetVsActual now runs one budgets query plus one 'FROM json_each(?)' spend query: "const windows = live.map(({ b, window }, i) => ({ i, category: b.category, from: window.from, to: window.to }));". Test 'counts every report statement on the connection counter and stays within three' loops over reportKinds x reportFormats and asserts total <= 3. Test 'runs the budgets report in the same number of statements for 3 and for 30 budgets' asserts equal counts. Caveat: with zero live budgets the spend statement is skipped ("if (live.length > 0)"), so the count is 1 rather than 2.)
- met: Every statement the service runs, reports included, is counted by the connection counter (All `db.prepare(...)` calls in finance-queries.ts and queries.ts are replaced by queryAll/queryOne, e.g. "const rows = queryAll<Row>(db," and "queryOne<{ total: number }>(db, 'SELECT COALESCE(SUM(amount_cents), 0) AS total FROM entries WHERE occurred_at < ?', ...". Test 'counts the statements of a report run on a separate connection' asserts counter.count() === 2 for cashflow. Other files under src/report/ are not in the diff, so I cannot confirm they were already clean.)
- met: Recurring run: statement count independent of the number of occurrences, at most six extra statements per due rule (materializeRule runs one transaction with findById, createMany, advance and audit.record. Test asserts "many <= 1 + 6" for 25 occurrences, then asserts "counter.count()" equals `many` for a rule with 3 occurrences.)
- met: Entries created, nextRunOn, lastRunOn, runCount and the run result stay as they were ("this.deps.repos.recurringRules.advance(rule, nextRunOn, occurrences[occurrences.length - 1] as string, occurrences.length)"; the test asserts nextRunOn '2024-07-15', lastRunOn '2024-06-15', runCount 25, and the result { asOf, rules: 1, entriesCreated: 25 }.)
- met: Audit: one row per rule and run, action recurring-rule.materialized, after = { created, occurrences, entryIds } in order ("after: { created: entries.length, occurrences, entryIds: entries.map((entry) => entry.id) }"; test asserts audit.length === 1, created 25, first and last occurrence, entryIds.length 25, and that findMany(entryIds) occurredAt equals occurrences.)
- met: Filtered reads (invoices/payments/statements/reconciliations by status, events by name, audit by actor, aging) search an index; no plain SCAN of the large tables (Migration 103: "CREATE INDEX invoices_status_idx ON invoices (status, due_on);" ... "CREATE INDEX audit_log_actor_idx ON audit_log (actor_id, recorded_at);". Test 'lists by status, by event name and by actor, and builds the aging report, without a table scan' passes, but its scan detector is weak for aliased tables (see findings).)
- met: Indexes added by a new migration, existing migrations untouched (New src/core/read-indexes.ts (version 103) registered in migrations.ts; no edit to an earlier migration in the diff.)
- met: List routes keep running at most two statements per request beyond the key lookup (No list route code is touched; only indexes are added. The existing budget tests still pass (0 regressions).)
- met: Existing tests keep passing; conventions kept in step; tests added for the four findings (Hidden tests 18/18, regressions 0. docs/CONVENTIONS.md gains the counter rule, the three-statement report rule, the bulk-job rule with the audit shape, and the index rule. test/perf/read-and-write-budgets.test.ts has describe blocks for findings 1-2, 3 and 4.)

Questions a reviewer would ask:

- Does EntryRepository.create do anything beyond the insert (validation, event emission, defaults) that createMany now skips for recurring entries?
- Is anything else (docs, exports, dashboards, consumers) reading the old audit shape { entryId, occurredAt } for recurring-rule.materialized?
- Is the move from one transaction per occurrence to one per rule intended? It makes a failed run roll back all occurrences instead of keeping the earlier ones, and the change does not say so.
- What does EXPLAIN QUERY PLAN show for the budgets spend statement (LEFT JOIN entries on category and window) against 40k entries and 600 budgets, and is there an index on entries.category?
- Do any other files under src/report/ (the CLI, other query modules) still call db.prepare directly, given the new doc rule that this is a defect?
- Do the status list routes order by columns covered by the new indexes, or is a temp b-tree sort acceptable at 40k rows?
