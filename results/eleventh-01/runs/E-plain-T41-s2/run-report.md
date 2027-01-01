# Run E-plain-T41-s2

Arm E-plain (builder-pipeline-plain) · task T41 (performance-audit) · seed 2 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 18/18 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 437/437 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 22 | record.json turns |
| Wall time (agent) | 4.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 42 / 19286 / 1359793 / 82687 | record.json tokens |
| Cost | $0.66 | record.json costUsd (harness transcript) |
| Diff | +427 −104 in 9 files | record.json diff |
| Scope | superset; extra files: src/core/filter-indexes.ts; forbidden touched: none; patch size ratio 2.62 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 4; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 21 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.66 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.49 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: reports run through the counted helpers with a single `json_each` statement for budget spend, the recurring catch-up is one insert, one update and one audit row with the requested `after` shape, and migration 103 adds the filter indexes. Behaviour is preserved and the tests are meaningful, with minor gaps: swallowed seed errors, a single positive plan control, and an untested inactive-rule path.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Index test seeds with swallowed errors and only one positive control | `await createPayment(ctx, { invoiceId: invoice.id, accountId: account.id }).catch(() => undefined);
    await createStatement(ctx, { accountId: account.id }).cat` | If a seed call fails, the test still passes. Only invoices has a positive control. The payments, statements, reconciliations, events and audit routes are checked only by the absence of a SCAN, so a statement that is not planned at all would also pass. The plans also use the placeholder value `1` for every parameter. |
| P2 | Budget spend join has no supporting index on entries | `LEFT JOIN entries e ON e.category = json_extract(w.value, '$.category')
       AND e.amount_cents < 0
       AND e.occurred_at >= json_extract(w.value, '$.from'` | Statements are fixed, but with 600 windows against about 40,000 entries the planner needs an automatic index or a scan of entries per run. Migration 103 adds no `entries(category, occurred_at)` index. The task's F4 list does not cover budgets, so this is minor, but the plan was not checked. |
| P2 | Inactive-rule path claimed by test title but not tested | `it('writes nothing for an inactive or not-yet-due rule', async () => {
    ... const rule = await createRecurringRule(ctx, { accountId: account.id, nextRunOn: '` | Only the not-yet-due case is exercised. `dueOccurrences` has a `rule.active &&` guard that no test covers. |
| nit | Doc says one update of the rule, code runs a select and an update | `one insert for all new entries, one update of the rule and one audit row per rule and run.` | `advance` still calls `this.findById(id)` before its `UPDATE`, so a rule costs two statements there. This is within the six-per-rule budget, but the doc wording is slightly off. |
| nit | All entries of a catch-up share one createdAt | `const now = this.clock.now().toISOString();
    const entries: Entry[] = inputs.map((input) => ({ ... createdAt: now, updatedAt: now,` | The old per-occurrence `create` read the clock each time, so `created_at` could differ between entries. Nothing breaks because the occurrence dates are distinct, but any order or tie-break on `created_at` now sees equal values for one run. |

Acceptance points:

- met: F1: every report kind runs at most three statements, independent of row count (budgetVsActual now runs the budgets query plus `spentPerWindow` (`FROM json_each(?) w LEFT JOIN entries e ...`), which is two statements. Test 'runs at most three statements per report kind and format, whatever the row count' compares 1 budget against 31 for every kind and format and asserts `many >= 1 && many <= 3` and `many == few`. The other report kinds are not in the diff, so their statement count rests on that test alone.)
- met: F1: the budgets report returns exactly what it returned before (The `ends_on` filter and the window computation are kept. Spend uses `COALESCE(-SUM(e.amount_cents), 0)` with the same `< 0` and date bounds, and the result is mapped back by `w.key`. Test 'keeps the budgets report content' checks the spend values and the category order.)
- met: F2: every report statement is counted by the connection's counter (Every `db.prepare(...)` in `src/report/queries.ts` and `src/report/finance-queries.ts` is replaced by `queryAll` or `queryOne` from `../core/db.js`. Tests 'counts the statements of every report over HTTP' and 'counts the statements of a CLI report on the connection it opened' assert `count() >= 1`.)
- met: F3: statement count of a run does not depend on the number of occurrences, and is at most six per due rule (`materializeRule` runs one `createMany` insert, one `advance` (a select plus an update) and one `audit.record` in a single `transaction`. Test 'executes the same statements for 2 and for 700 occurrences, within six per rule' asserts `many == few` and `many <= 1 + 6`.)
- met: F3: entries, nextRunOn, lastRunOn, runCount and the run result are unchanged (`dueOccurrences` chains `nextOccurrence` exactly as the old loop did. `advance(rule.id, nextRunOn, last, occurrences.length)` adds `occurrences` to `runCount`. Test 'writes the entries, advances the rule...' asserts `nextRunOn` '2024-05-29', `lastRunOn` '2024-04-29', `runCount` 4 and the result `{asOf, rules:1, entriesCreated:4}`.)
- met: F3: one audit row per rule and run, action recurring-rule.materialized, after = {created, occurrences, entryIds} in order (`const after = { created: entries.length, occurrences, entryIds: entries.map((entry) => entry.id) }`. The test asserts one row, `created` 4, the dates in order, and the ids mapping back to those dates.)
- met: F4: the filtered reads search an index, with no plain SCAN of the named tables (Migration 103 adds `invoices_status_issued_idx`, `invoices_status_due_idx`, `payments_status_idx`, `statements_status_idx`, `reconciliations_status_idx`, `domain_events_name_idx` and `audit_log_actor_idx`. Test 'shows no table scan for the status, name, actor and aging reads' runs EXPLAIN QUERY PLAN over the statements of seven requests. The covering-index case for the aging subquery on payments is not shown directly.)
- met: F4: new migration, existing migrations untouched (New file `src/core/filter-indexes.ts` with `version: 103`, registered in `migrations.ts`. No existing migration is edited.)
- met: F4: list routes keep at most two statements per request beyond the key lookup (Test 'keeps the list routes within two statements beyond the key lookup' asserts `counter.count() - keyLookup == 2` for the four list URLs.)
- met: Documentation kept in step with the rules; tests added for the four findings (The CONVENTIONS.md hunk adds the counter rule, the three-statement report rule, the background-run rule and the index rule. `test/perf/query-budget.test.ts` has a describe block for each finding.)

Questions a reviewer would ask:

- Is `src/report` (or anywhere else in src) free of remaining direct `db.prepare` calls? The diff only touches `queries.ts` and `finance-queries.ts`, and the counter tests check `>= 1` rather than the exact number of statements run.
- Does `EntryRepository.create` do anything beyond the INSERT (validation, events, hooks) that `createMany` now skips?
- Was `EXPLAIN QUERY PLAN` run on the aging statement's correlated payments subquery? Is there an existing `payments(invoice_id)` index that makes it a SEARCH?
- Was the one-transaction catch-up (all-or-nothing on failure, versus one transaction per occurrence before) an intended change?
