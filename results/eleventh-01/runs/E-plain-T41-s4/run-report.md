# Run E-plain-T41-s4

Arm E-plain (builder-pipeline-plain) · task T41 (performance-audit) · seed 4 · manifest 1ee39306c0a9dca0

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
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 19 | record.json turns |
| Wall time (agent) | 4.8 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 20182 / 1094863 / 81180 | record.json tokens |
| Cost | $0.64 | record.json costUsd (harness transcript) |
| Diff | +400 −104 in 10 files | record.json diff |
| Scope | superset; extra files: src/core/filter-indexes.ts; forbidden touched: none; patch size ratio 2.48 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 3; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 18 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.64 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.43 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | test/modules/recurring-rules.test.ts | grader.json visibleTestsExtended |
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

Summary: The change closes all four findings. The budgets report runs two statements through a single json_each join, every report goes through the counted helpers, the recurring run writes one batched insert, one rule update and one audit row per rule, and migration 103 adds the filter indexes, with the conventions updated and tests for each finding. Remaining gaps are minor: the plan-scan test only recognises a fixed set of aliases, the six-per-rule bound is tested with a single rule, and the no-direct-prepare convention is not enforced by a test.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Scan-detection in the plan test is narrow | `const scan = /^SCAN (\w+)(?! USING)/.exec(detail);
        const bare = scan !== null && !/USING/.test(detail);
        const onWatched = scan !== null && (tabl` | The check recognises watched tables only by name or by a hard-coded set of single-letter aliases. A scan of `invoices` under any other alias (or `payments AS pay`) passes silently. The regex also depends on the exact plan wording. The check should resolve aliases or fail on any bare SCAN of a non-CTE, non-json_each source. |
| P2 | The 'at most six per due rule' bound is only tested with one rule | `assert.ok(many.statements <= 1 + 6, `${many.statements} statements`);` | Only one due rule is created. The per-rule growth is never measured with two or more rules, so a regression that adds a per-rule statement would still pass as long as it stays under the combined cap of 7. |
| P2 | The 'nothing calls db.prepare directly' rule is documented but not enforced | ``queryCounter(db)` counts it. That includes the reports and the reporting CLI; nothing calls `db.prepare` directly.` | The tests only exercise the report kinds. Any other module (jobs, CLI helpers, health checks) that still calls `db.prepare` would break the claim without a test failing. A grep-style guard test, or a check that the counter equals the statements actually run, would back the rule. |
| P2 | createMany duplicates the field mapping of create and bypasses it | `const entries: Entry[] = inputs.map((input) => ({
      id: randomUUID(),
      accountId: input.accountId,` | The id, timestamp and null-default logic is copied from `create`. If `create` gains validation or side effects, the recurring path will not get them. The diff does not show whether `create` does anything beyond the insert. |
| nit | Non-null assertions and casts in the new code | `...windows[index]! })));
    const window = windows[index]!;
    ... occurrences[occurrences.length - 1] as string` | Zipping budgets with their windows into one array, and hoisting the last occurrence into a local, would remove the `!` and `as string` casts. |

Acceptance points:

- met: Every report kind (HTTP and CLI, every format) runs at most three statements, and the count does not depend on row count (budgetVsActual now runs two statements: the budgets query and `spentInWindows` with `FROM json_each(?)` joined to entries and `GROUP BY w.idx`. Tests: 'counts the statements of every report kind in every format, at most three', 'runs the same number of statements whatever the number of rows' (2 vs 27 budgets), 'counts the statements of the report builder the CLI uses'.)
- met: A set of values belonging to one report goes to the database in one statement (`[JSON.stringify(windows.map((w) => ({ i: w.index, c: w.category, f: w.from, t: w.to })))]` is passed as a single bound parameter.)
- met: Every statement the service runs, reports included, is counted by the connection's counter (The report modules now use `import { queryAll, queryOne } from '../core/db.js'` in place of `db.prepare(...).all(...)`. The tests reset `queryCounter(ctx.db)`, run a report and assert `counter.count() >= 1`.)
- met: Recurring run: statement count independent of occurrences, at most six per due rule (materialize runs the rule read, then one transaction with `createMany`, `advanceBy` and `audit.record`. Test: 'runs the same number of statements for 2 and for 24 occurrences, within six per rule', with `assert.equal(many.statements, few.statements)`.)
- met: Entries created, nextRunOn, lastRunOn, runCount and the run result are unchanged (`advanceBy(id, nextRunOn, lastOccurrence, occurrences.length)` sets `run_count = run_count + ?`. nextRunOn is `nextOccurrence(last, cadence)`. The result is `{ ruleId: id, created: occurrences.length, nextRunOn }`. The test asserts `{ ruleId: rule.id, created: 3, nextRunOn: '2024-07-01' }`.)
- met: One audit row per rule and run, action recurring-rule.materialized, after = created, occurrences, entryIds in order (`after: { created: entries.length, occurrences, entryIds: entries.map((entry) => entry.id) }`. The test checks one row, the ordered dates, and that each entryId maps to its occurrence date.)
- met: Filtered reads (invoices, payments, statements and reconciliations by status, events by name, audit by actor, aging) search an index with no plain SCAN (Migration 103 adds `invoices_status_due_idx`, `payments_status_paid_idx`, `statements_status_period_idx`, `reconciliations_status_as_of_idx`, `domain_events_name_idx` and `audit_log_actor_idx`. Test: 'searches an index for every filtered list and the aging report' runs EXPLAIN QUERY PLAN on every statement of the eight URLs.)
- met: Indexes added by a new migration; existing migrations untouched (New file src/core/filter-indexes.ts with `version: 103`, registered in src/core/migrations.ts. No existing migration file appears in the diff.)
- met: List routes keep at most two statements per request beyond the API key lookup (Test 'keeps the list routes at two statements beyond the key lookup'. It covers five of the listed routes and does not include /events.)
- met: Conventions documentation kept in step (docs/CONVENTIONS.md gains rules on the counter, the three-statement report, the batched job write, and the index and migration rule (version 103).)
- met: Tests added for all four findings (test/perf/query-budget.test.ts and the new describe block in test/modules/recurring-rules.test.ts.)

Questions a reviewer would ask:

- Does `entries.create` do anything beyond the INSERT (events, balance or derived updates, validation) that `createMany` now skips for recurring entries?
- Are there remaining direct `db.prepare` calls in src (CLI, jobs, health) that the new convention line contradicts?
- counterpartyBalances runs correlated subqueries on `entries.counterparty_id` and `invoices.counterparty_id`. Do those columns have indexes already? That report is outside finding 4's list, but its plan was not checked.
- Which statements make up the six per due rule (rule read, BEGIN, insert, update, audit, COMMIT)? Does `audit.record` always run exactly one statement?
- The extra `entries_category_occurred_idx` was not requested. Was its write cost on the largest table weighed against the budget-spend lookup it serves?
