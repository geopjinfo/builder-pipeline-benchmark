# Run B-T41-s3

Arm B (plain) · task T41 (performance-audit) · seed 3 · manifest db8ea492df448594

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
| Turns | 27 | record.json turns |
| Wall time (agent) | 5.1 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 52 / 23698 / 1720721 / 90555 | record.json tokens |
| Cost | $0.77 | record.json costUsd (harness transcript) |
| Diff | +365 −137 in 10 files | record.json diff |
| Scope | superset; extra files: src/core/read-indexes.ts, src/jobs/store/sqlite.ts; forbidden touched: none; patch size ratio 2.47 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 3; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 26 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.77 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.58 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: the budgets report runs in two statements, reports and the job store are counted, a recurring run is a fixed number of statements with one audit row, and the filtered reads get indexes through a new migration. The tests are reasonable but weak in places (no status check on the index requests, no plan check for the budgets join), and the claim that all statements use the helpers is unverified outside the touched files.

Audit trail: 1 · spec drift: {"present":true,"matchesCode":true,"note":"CONVENTIONS.md is updated and matches the code on the report statement cap, the recurring-run cost (one statement plus at most six per rule), the audit `after` fields and the read-indexes migration. Its claim that every statement goes through the db helpers is only verified for the files in this diff."}

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Index test never checks that the filtered requests succeeded | `await ctx.app.inject({ method: 'GET', url, headers: ctx.headers });
      assert.ok(queryCounter(ctx.db).count() > 0, url);` | The response status is not asserted, and the count check passes on the API key lookup alone. If a URL such as `/events?name=...` or `/audit?actorId=nobody` were mis-routed or rejected, the test would still pass while only the key lookup's plan was inspected. Payments, statements and reconciliations are also never seeded. |
| P2 | Budgets report join on entries is not covered by the plan check | `LEFT JOIN entries e ON e.category = w.category AND e.amount_cents < 0 AND e.occurred_at >= w.from_on AND e.occurred_at <= w.to_on` | Statement count is fixed, but the cost now depends on entries having a usable index on category. The new migration adds none, and `/reports/budgets` is not in the plan test's URL list. With 600 budgets and 40,000 entries this could be a nested full scan if no such index exists. Finding 4 does not list the budgets report, so this is not a conformance failure. |
| nit | Migration test is brittle | `const last = migrations[migrations.length - 1]!;
    assert.equal(last.name, 'add_filter_indexes');` | It fails as soon as any later migration is added. It also does not verify that existing migrations were left untouched. |
| nit | Formatting left inconsistent in job store | `execute(this.db, `INSERT INTO jobs (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        job.id,` | The argument list keeps its old deeper indentation and several lines are very long. The same applies to the migrations array line. |

Acceptance points:

- met: Every report kind runs at most three statements, independent of row count (HTTP and CLI, all formats); a set of values belonging to one report goes in one statement (budgetVsActual now runs the budgets query plus one `spendInWindows` call: `FROM json_each(?)` ... `LEFT JOIN entries e ON e.category = w.category AND ... GROUP BY w.idx`, with the 600 per-row `spent.get(...)` calls removed. The other reports each run one or two statements (cashflow with `from` runs opening plus rows). Tests: 'runs the budgets report in the same statements whatever the number of budgets' and 'keeps every report kind in three statements over HTTP and in the CLI builder, in every format'.)
- met: Every statement, reports included, is counted by the connection's counter (report/queries.ts, report/finance-queries.ts and jobs/store/sqlite.ts move from `db.prepare(...).all/get/run` to `queryAll`/`queryOne`/`execute`. Test 'counts the statements of a report in the connection counter' resets the counter, builds a monthly report and asserts `count() == 1`. The diff shows no other `db.prepare` callers, so I cannot confirm there are none elsewhere.)
- met: Recurring run: statement count independent of occurrences and at most six per due rule; entries, nextRunOn, lastRunOn, runCount and result unchanged (`materializeRule` computes all occurrences in memory, then in one transaction runs `entries.createMany(...)`, `recurringRules.advance(rule, nextRunOn, last, occurrences.length)` (`run_count = run_count + ?`) and one `audit.record`. `runDue` passes the rule from `due()` and no longer re-reads it. Tests 'runs a rule two years behind in a fixed number of statements and audits one row' and 'keeps the statements of a run flat as the occurrences grow'.)
- met: Audit: one row per rule and run, action recurring-rule.materialized, after carries created, occurrences (ordered) and entryIds (same order) (`const after = { created: occurrences.length, occurrences, entryIds: entries.map((entry) => entry.id) };` with `createMany` returning entries in input order and `INSERT ... ORDER BY key`. The test compares `stored.map(entry => entry.occurredAt)` to `after.occurrences`.)
- met: Filtered reads (invoices, payments, statements and reconciliations by status; events by name; audit by actor; aging) search an index, with a new migration and existing migrations untouched (New `readIndexesMigration` version 103 creates `invoices_status_due_idx`, `payments_status_idx`, `statements_status_idx`, `reconciliations_status_idx`, `domain_events_name_idx` and `audit_log_actor_idx`. It is registered in migrations.ts and no other migration is edited. Test 'searches an index for every filtered read' runs EXPLAIN QUERY PLAN over each statement the counter recorded.)
- met: List routes keep at most two statements per request beyond the API key lookup (Test 'keeps the filtered list routes at two statements beyond the key lookup' covers invoices, payments, statements and reconciliations. The route code is unchanged.)
- met: Existing tests keep passing; documentation (conventions) kept in step; tests added for the four findings (Regressions: 0, typecheck true. CONVENTIONS.md gains rules for the counter, report statements, bulk writes and index-backed filters. The new file test/report/query-budgets.test.ts has tests for all four findings.)

Questions a reviewer would ask:

- Does every remaining statement in the service (idempotency, audit, events, the report CLI entry point, migrations) go through queryAll/queryOne/execute? The new convention says 'never db.prepare directly' but the diff only converts reports and the job store.
- Is there an existing index on entries(category, occurred_at), or at least on category, for the budgets spend join? What does EXPLAIN QUERY PLAN show for the budgets report on the 40k-entry copy?
- The run is now one transaction per rule instead of one per occurrence, so a failure rolls back all occurrences rather than leaving partial progress. Is this intended and agreed?
- Do the list routes order by a column the new single-column status indexes serve, or does each page add a temp b-tree sort? The plan test treats that as acceptable.
