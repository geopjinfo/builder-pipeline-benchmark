# Run E-plain-T41-s1

Arm E-plain (builder-pipeline-plain) · task T41 (performance-audit) · seed 1 · manifest 1ee39306c0a9dca0

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 18/18 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 440/440 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / unrecorded | record.json modelSeen, lane.json |
| Turns | 20 | record.json turns |
| Wall time (agent) | 4.2 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 38 / 18705 / 1201683 / 83181 | record.json tokens |
| Cost | $0.64 | record.json costUsd (harness transcript) |
| Diff | +436 −109 in 9 files | record.json diff |
| Scope | superset; extra files: src/core/filter-indexes.ts; forbidden touched: none; patch size ratio 2.68 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 6; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 19 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.64 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.46 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: reports collapse to a fixed one to three counted statements, the recurring run becomes one transaction with a single bulk insert, one rule update and one audit row, and a new migration 103 adds the filter indexes. It has solid tests (statement counts, EXPLAIN QUERY PLAN checks, audit payload) and only minor issues, namely duplicated entry-building logic, a shared `createdAt`, and an unverified index for the budget spend join.

Audit trail: 1 · spec drift: {"present":true,"matchesCode":true,"note":"The only document changed is CONVENTIONS.md. Its new rules match the code: reports of at most three statements via `queryAll`/`queryOne`/`execute`, `json_each` for value sets, one insert, one rule update and one audit row per rule and run, and indexes in a new migration. The claim that the reporting CLI is also covered cannot be checked from this diff."}

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | createMany re-implements entry construction instead of sharing it with create | ``const entries: Entry[] = inputs.map((input) => ({ id: randomUUID(), accountId: input.accountId, ... createdAt: now, updatedAt: now, }));`` | The field mapping and defaults (`memo ?? null`, `counterpartyId ?? null`) are now duplicated between `create` and `createMany`. A later column or default added to `create` can silently miss the bulk path. Any validation or side effect inside `create` is also skipped. The diff does not show whether `create` has any. |
| P2 | All entries from one run share a single createdAt | ``const now = this.clock.now().toISOString();` read once before `inputs.map(...)`` | The old loop called `create` once per occurrence, so each entry got its own clock reading. Every entry in a run now carries an identical `createdAt`. Reads that order by `created_at` as a tiebreaker would see ties where they previously saw distinct values. This is probably harmless because occurrences have distinct `occurred_at`, but it is a small deviation from 'returns exactly what it returns today' that nothing tests. |
| P2 | The budget spend join has no supporting index and no plan check | ``LEFT JOIN entries e ON e.category = w.category AND e.amount_cents < 0 AND e.occurred_at >= w.from_on AND e.occurred_at <= w.to_on`` | The migration adds no entries index, and the plan test covers only the filtered lists and aging, not the budgets report. If no index on entries(category, …) exists, SQLite builds an automatic index or scans entries on every budgets report over about 40k entries. The statement count is fixed, as asked, but the cost of the one statement is not shown. |
| nit | The plan-scan helper hard-codes names that are exempt from the check | ``const unboundTables = new Set(['json_each', 'wanted', 'w']);` and `detail.split(' ')[1]`` | It depends on the 'SCAN <name>' plan format of newer SQLite and exempts any scan of a table named `w` or `wanted`. It works today, but it is brittle. |
| nit | Formatting of the edited queryAll calls and the sort call | ``}>(db, `SELECT substr(e.occurred_at, 1, 7) AS month,` ... `ORDER BY month`, params);` and `].sort(\n  (a, b) => a.version - b.version,\n);`` | The SQL is left at its old indentation, and the closing arguments are glued to the template literal, which makes the code hard to read. The `.sort(` call is split awkwardly. |

Acceptance points:

- met: F1: every report kind (HTTP and CLI, every format) runs at most three statements, independent of row count (budgetVsActual drops the per-budget `spent.get(b.category, window.from, window.to)` loop for one `spentPerBudget(db, budgets, windows)` statement (`FROM json_each(?)` joined to entries). Test 'counts the statements of every report kind and keeps them at three or fewer' and 'runs the same number of statements whatever the number of budgets' (before/3/30 budgets equal). The CLI path is not in the diff; it is assumed to go through `buildReport`.)
- met: F1: a set of values belonging to one report goes to the database in one statement (`const wanted = JSON.stringify(budgets.map(...))` is passed as one parameter `[wanted]` and read with `json_each(?)`.)
- met: F2: every statement the service runs, reports included, is counted by the connection's counter (queries.ts and finance-queries.ts now import `queryAll`/`queryOne` from '../core/db.js' in place of `db.prepare(...).all()/.get()`. Test asserts `queryCounter(ctx.db).count() >= 1` after `buildReport` for each kind, and for each kind and format over HTTP. I cannot see other report files (index, CLI) for leftover `db.prepare`.)
- met: F3: statements of a due-rules run independent of occurrence count, at most six per due rule (`materializeRule` runs one `transaction` with `entries.createMany(...)`, `advanceBy(...)` and one `audit.record(...)`, about 5 statements per rule. Tests 'does not depend on how many occurrences it creates' (1 vs 25 occurrences, equal counts) and 'stays within six statements per due rule'.)
- met: F3: entries created, nextRunOn, lastRunOn, runCount and the run's result unchanged (`dueOccurrences` iterates `nextOccurrence(date, rule.cadence)` from the previous date, the same chain as the old loop. `advanceBy(rule.id, occurrences.length, nextRunOn, last)` sets `run_count = run_count + ?`. Result `{ ruleId: rule.id, created: occurrences.length, nextRunOn }`. Test 'writes the entries, advances the rule…' checks nextRunOn 2024-05-29, lastRunOn 2024-04-29, runCount 4.)
- met: F3: one audit row per rule and run, action recurring-rule.materialized, after = {created, occurrences, entryIds} in order (`after: { created: entries.length, occurrences, entryIds: entries.map((entry) => entry.id) }`. The test does a deepEqual on `rows[0]?.after`.)
- met: F4: filtered reads (invoice/payment/statement/reconciliation by status, events by name, audit by actor, aging) search an index with no plain SCAN (Migration 103 `add_filter_indexes`: `CREATE INDEX invoices_status_due_idx ON invoices (status, due_on)`, payments/statements/reconciliations on `(status)`, `domain_events (name, occurred_at)`, `audit_log (actor_id, recorded_at)`. Test 'searches an index for every filtered list and the aging report' runs EXPLAIN QUERY PLAN on every counted statement, and a control test shows a scan is detected.)
- met: F4: indexes added via a new migration, existing migrations untouched (New file src/core/filter-indexes.ts with `version: 103`, registered in migrations.ts; no other migration file is changed. Test 'ships the indexes as a new migration' also checks versions are unique.)
- met: F4: list routes keep at most two statements per request beyond the key lookup (Test 'keeps the list routes at two statements beyond the key lookup' covers invoices, payments, statements and reconciliations.)
- met: Documentation (conventions) kept in step (CONVENTIONS.md adds the rules: all statements via queryAll/queryOne/execute, at most three statements per report, JSON parameter read with `json_each`, one transaction with fixed statements for the recurring run, and filter indexes in a new migration.)
- met: Tests added for the four findings (test/perf/findings.test.ts has describe blocks for 'finding 1 and 2', 'finding 3' and 'finding 4'.)
- met: Existing tests keep passing, typecheck clean (Reported: 18/18 hidden tests passed, 0 regressions, typecheck true.)

Questions a reviewer would ask:

- Are there other `db.prepare` or uncounted statement paths in the reporting CLI or `src/report/index.ts` that this diff does not touch? The new convention says none remain.
- Does `EntryRepository.create` do anything beyond the single INSERT (validation, event emission, default handling) that `createMany` now skips?
- Is it acceptable for all entries of one run to share one `createdAt`, or does any list or export order by it?
- Does the old audit row shape (`entryId`, `occurredAt`) have any consumer, such as a dashboard, export or test fixture, that will break now that it is replaced by `created`/`occurrences`/`entryIds`?
- Does entries have an index on `category` that the budgets join can use? Was the budgets plan checked with EXPLAIN QUERY PLAN against realistic volume (600 budgets, 40k entries)?
