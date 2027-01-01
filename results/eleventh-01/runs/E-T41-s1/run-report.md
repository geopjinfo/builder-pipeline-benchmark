# Run E-T41-s1

Arm E (builder-pipeline) · task T41 (performance-audit) · seed 1 · manifest 0b36449c0faae4f5

Sources: [record.json](record.json), [grader.json](grader.json), [judge.json](judge.json), [diff.patch](diff.patch), [transcript.jsonl](transcript.jsonl), [install.log](install.log)

## Result

| Metric | Value | Source |
|---|---|---|
| Solved | 1 | grader.json solved |
| Hidden tests | 18/18 | grader.json hidden |
| Regressions | 0 | grader.json regressions |
| Visible suite | 446/446 | grader.json visible |
| Typecheck | true | grader.json typecheck |
| Stop reason | done | record.json stop |
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 2 | record.json turns |
| Wall time (agent) | 7.0 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 4 / 1415 / 183898 / 7461 | record.json tokens |
| Cost | $1.12 | record.json costUsd (harness transcript) |
| Diff | +614 −110 in 12 files | record.json diff |
| Scope | superset; extra files: src/core/filter-indexes.ts, src/jobs/store/sqlite.ts; forbidden touched: none; patch size ratio 3.57 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 3; weak assertions 4; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 34 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 1.12 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.37 · module-builder 0.47 | transcript, by parent_tool_use_id |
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

Summary: The change closes all four findings: reports are batched into one JSON-parameter statement and routed through the counted helpers, the recurring run is a single transaction with one insert, one update and one audit row per rule, and a new migration 103 adds the indexes. Conventions and tests match the code, and the only issues are minor behaviour shifts (a shared createdAt, all-or-nothing catch-up) and a few test and formatting nits.

Audit trail: 2 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Bulk entries share one createdAt stamp, where the old per-occurrence path stamped each entry separately | `const now = this.clock.now().toISOString();
    const entries: Entry[] = inputs.map((input) => ({ ... createdAt: now,
                                          ` | The old loop called `entries.create` inside a separate transaction per occurrence, so with a real clock each entry got its own `createdAt`. Now all occurrences in a rule run are identical. The task says the entries stay exactly as they are. The tests only use a fixed clock, so they cannot show the difference. Any consumer ordering by `created_at` as a tiebreaker would see ties. This is probably harmless, but it is a visible behaviour change. |
| P2 | Failure semantics of a catch-up run changed from per-occurrence commits to all-or-nothing per rule | `transaction(this.deps.db, () => {
      const entries = this.deps.repos.entries.createMany(` | Previously a failure mid-run left the occurrences already processed committed and the rule advanced to that point. Now a failure rolls back the whole catch-up for that rule. This is arguably better, and it follows from the statement-count requirement. It is not stated in the code comment or in CONVENTIONS.md, and the only test for it is the 'rule disappears mid-run' case, which reaches into the private method with a cast. |
| P2 | Test recorder removes any instance-level prepare wrapper in its finally block | `(db as unknown as { prepare: unknown }).prepare = (sql: string) => {
...
    delete (db as unknown as { prepare?: unknown }).prepare;` | `record` captures `db.prepare.bind(db)` and later deletes the instance property. If `queryCounter` also installs an instance-level `prepare` wrapper, the delete would remove the counter's wrapper as well, not just this helper's. The tests that use `record` do not read the counter afterwards, so nothing fails today. It is fragile if the two are ever combined. Restoring the saved original would be safer. |
| nit | Formatting drift in edited files | `execute(this.db, `INSERT INTO jobs (${columns}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        job.id,
        job.type,` | The argument list keeps its old indentation after the call shape changed. The `migrations` array line in migrations.ts is now very long. The statement-budget test builds options with `db: 'test' ... as ReportOptions`, a cast that hides the option type. |
| nit | advanceMany returns an object built from the stale loaded row | `const next: RecurringRule = { ...existing, nextRunOn, lastRunOn, runCount: existing.runCount + created, updatedAt: this.clock.now().toISOString() };` | The UPDATE uses `run_count = run_count + ?`, which is correct under concurrent change. The returned object computes `runCount` from the stale row, and the caller only checks it for truthiness. The two can diverge, so the return type could just be a boolean. |

Acceptance points:

- met: Finding 1: the budgets report runs a fixed, small number of statements regardless of budget count; a set of values belonging to one report goes in one statement (Per-budget `spent.get(...)` replaced by one `WITH w AS (SELECT json_extract(value, '$.id') ... FROM json_each(?)) SELECT w.id AS id, COALESCE(-SUM(e.amount_cents), 0) ... LEFT JOIN entries e ... GROUP BY w.id`. Test 'runs a budgets report in at most three statements, whatever the number of budgets' compares 5 and 60 budgets, and 'computes the same figures as one query per budget' checks the figures.)
- met: Finding 1: every report kind and format (HTTP and CLI path) runs at most three statements (Test 'keeps every report kind and format within the budget, over buildReport and HTTP' loops over `reportKinds` x `reportFormats` and asserts `counter.count() <= MAX_REPORT_STATEMENTS`. The other report queries each remain a single `queryAll`. The CLI path is exercised through `buildReport`/`renderReport`, not through the CLI entry point itself.)
- met: Finding 2: every statement the service runs, reports included, is seen by the connection counter (src/report/queries.ts and finance-queries.ts now use `queryAll`/`queryOne` from '../core/db.js' instead of `db.prepare(...).all(...)`. The jobs store is converted too: `execute(this.db, `INSERT INTO jobs ...`, [...])`, `queryOne<JobRow>(this.db, ...)`. Test 'shows the report statements to the connection counter'. I cannot see the rest of src/ to confirm no other direct `db.prepare` remains.)
- met: Finding 3: statement count of a run does not depend on occurrence count and is at most six per due rule (`materializeRule` computes `dates` in memory, then in one `transaction` runs `entries.createMany(...)`, `recurringRules.advanceMany(...)` and a single `audit.record(...)`. Tests 'keeps the statement count flat from 24 to 60 occurrences' and 'stays within six statements per due rule plus the due query for several rules' (`<= 2 * 6 + 1`).)
- met: Finding 3: entries created, nextRunOn, lastRunOn, runCount and the run result stay as they were (`advanceMany(rule, nextRunOn, lastRunOn, created)` runs `UPDATE recurring_rules SET next_run_on = ?, last_run_on = ?, run_count = run_count + ?`. The service returns `{ ruleId: rule.id, created: dates.length, nextRunOn }`. The test asserts `nextRunOn '2024-07-15'`, `lastRunOn '2024-06-15'`, `runCount 24`, and `{ asOf, rules: 1, entriesCreated: 24 }`.)
- met: Finding 3: one audit row per rule and run, action recurring-rule.materialized, after = { created, occurrences, entryIds } in order (`after: { created: dates.length, occurrences: dates, entryIds: entries.map((entry) => entry.id) }`. The test asserts `audit.length === 1`, `after.occurrences` equal to the sorted entries' `occurredAt`, and `after.entryIds` equal to their ids.)
- met: Finding 4: the seven filtered reads show no plain SCAN of the guarded tables in EXPLAIN QUERY PLAN (Migration 103 adds `invoices_status_issued_idx`, `invoices_status_due_number_idx`, `payments_status_paid_idx`, `statements_status_period_idx`, `reconciliations_status_as_of_idx`, `domain_events_name_occurred_idx` and `audit_log_actor_recorded_idx`. The test 'reads ${label} without scanning a whole table' runs EXPLAIN QUERY PLAN on every recorded statement for the seven requests, with a positive control.)
- met: Finding 4: indexes added through a new migration, existing migrations untouched (New file src/core/filter-indexes.ts with `version: 103, name: 'add_filter_indexes'`, registered in migrations.ts. The only change to migrations.ts is adding `filterIndexesMigration` to the list. Test 'ships the indexes as a new migration'.)
- met: Finding 4: list routes keep at most two statements beyond the API key lookup (Test 'keeps list routes at two statements beyond the key lookup' asserts `counter.count() - baseline === 2` for five list routes. No list-route code was changed.)
- met: Documentation (conventions) kept in step (CONVENTIONS.md §5 adds the bulk-job rule and the audit `after` shape. §6 adds the counter rule (`queryAll`/`queryOne`/`execute`, never `db.prepare`), the three-statement report cap, the `json_each(?)` batching rule and the index/migration rule.)
- met: Tests added for all four findings; existing tests keep passing (New files: test/report/statement-budget.test.ts, test/modules/recurring-rules-bulk.test.ts, test/core/filter-indexes.test.ts. Reported results: 18/18 hidden tests passed, 0 regressions, typecheck true.)

Questions a reviewer would ask:

- Is any `db.prepare` left under src/ outside `core/db.ts` (API key lookup, idempotency, rate limiter, CLI entry points)? The convention now says there should be none, and only reports and the jobs store were converted here.
- Does `entries.create` do anything beyond the insert (event publish, account existence check, validation) that `createMany` now skips?
- Is the shared `createdAt` across all occurrences in a run acceptable to consumers that order by `created_at`?
- Which list or report queries use `invoices_status_issued_idx`, and which use `invoices_status_due_number_idx`? Both start with `status`, so please confirm the first is needed and justify the write overhead.
- Does the budgets report's join `e.category = w.category AND ... occurred_at` use an index on entries? It was out of scope for finding 4, but the report now joins entries once for all budgets, so a missing category index would turn it into a large scan.
