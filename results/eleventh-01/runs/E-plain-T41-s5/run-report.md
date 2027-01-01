# Run E-plain-T41-s5

Arm E-plain (builder-pipeline-plain) · task T41 (performance-audit) · seed 5 · manifest 1ee39306c0a9dca0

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
| Turns | 22 | record.json turns |
| Wall time (agent) | 3.9 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 42 / 18812 / 1306864 / 78714 | record.json tokens |
| Cost | $0.63 | record.json costUsd (harness transcript) |
| Diff | +363 −100 in 11 files | record.json diff |
| Scope | superset; extra files: src/core/db.ts, src/report/cli.ts; forbidden touched: src/core/db.ts; patch size ratio 2.28 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 4; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 4 files, 18639 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 1 | record.json denied |
| Tool calls | 21 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.63 | record.json modelUsage |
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

Summary: The change closes all four findings: set-based json_each queries for the budget spend and the entry inserts, a counted BEGIN/COMMIT/ROLLBACK and report path, one audit row per rule and run, and a new index migration. The tests and docs back the statement bounds. The main weaknesses are that the no-SCAN test misses aliased tables, the aging report may lack a payments(invoice_id) index, and the CLI path is untested.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | The no-SCAN assertion cannot see aliased tables | ``/^SCAN (entries\|invoices\|payments\|statements\|reconciliations\|domain_events\|audit_log)\b(?!.*COVERING INDEX)/`` | EXPLAIN QUERY PLAN prints the alias for aliased tables (`SCAN i`, `SCAN p`, `SCAN e`). The aging and budgets queries alias invoices, payments and entries, so a regression to a full scan of those tables would not match this regex. The tests also run on near-empty tables. The F4 guarantee for /reports/aging and /reports/budgets is therefore only weakly checked. |
| P2 | The aging report's correlated payments lookup has no supporting (invoice_id, status) index | ``COALESCE((SELECT SUM(p.amount_cents) FROM payments p WHERE p.invoice_id = i.id AND p.status = 'settled'), 0) AS paid` with only `CREATE INDEX payments_status_i` | Unless a payments(invoice_id) index already exists in a module migration, which this diff does not show, the planner can only use the status index. Each issued invoice then walks every settled payment. That is a SEARCH in the plan but still roughly O(invoices × settled payments) on a production-size table. An index on payments(invoice_id, status) would fit the lookup. |
| P2 | No test covers the CLI report path or the CLI formats | ``export function buildReport(db: Database, options: ReportOptions, clock: Clock = systemClock): Report`` | The task asks for the statement bound over HTTP and through the reporting CLI. The new tests only use `/reports/:kind` via `app.inject`. The CLI uses the same query functions, so the risk is low, but it is untested. |
| P2 | createMany bypasses whatever create() does beyond the insert | ``execute(this.db, `INSERT INTO entries (${columns}) SELECT ${columns.split(', ').map(...)} FROM json_each(?) ORDER BY key`, ...)`` | It duplicates the entry-building logic of `create`. If `create` normalises input, validates or emits anything, `createMany` silently diverges. The column list is also derived by splitting a string on ', ', which breaks if that constant is ever reformatted. |
| nit | `advance` is likely dead code after this change | ``advanceBy(id: string, nextRunOn: string, lastRunOn: string, count: number): boolean`` | The per-occurrence `advance` method is no longer called from the service. It is either dead or should share an implementation with `advanceBy`. |
| nit | Formatting | ``export const migrations: Migration[] = [...moduleMigrations, auditMigration, eventsMigration, idempotencyMigration, filterIndexesMigration].sort(`` | The line is far over the width used elsewhere. The `budgetVsActual` return block is also mis-indented after the refactor. |

Acceptance points:

- met: F1: every report kind, over HTTP and CLI, in every format, runs at most 3 statements, independent of row count (budgetVsActual now runs one budgets query plus `spendPerWindow` (`FROM json_each(?) w LEFT JOIN entries e ...`), so 2 statements. The other report functions each run 1 to 2. Test 'runs at most three statements per kind and format, whatever the row count' seeds 2 then 12 budgets and checks `count >= 1 && count <= 3` and equal counts. Only the HTTP path is exercised.)
- met: F1: the budgets report returns the same figures as before (`COALESCE(-SUM(e.amount_cents), 0)` with `e.amount_cents < 0` and the same window bounds. The `ends_on` filter is applied before the windows are built. Test 'reads the spend of every budget in one statement and keeps the figures' expects [100..104].)
- met: F2: every statement, reports included, is counted by the connection counter (Report modules switch from `db.prepare(...)` to `queryAll`/`queryOne`. `control(db, sql)` calls `queryCounter(db).record(sql)` before `db.exec` for BEGIN, COMMIT and ROLLBACK. The report tests reset the counter, run a report and read `counter.statements()`.)
- met: F3: statement count of a run does not depend on the occurrences, and is at most 6 per due rule (materializeRule runs BEGIN, one `createMany` INSERT ... FROM json_each, one `advanceBy` UPDATE, one audit insert and COMMIT, plus one `due()` query per run. Test 'does not run more statements for more occurrences' asserts `many === few` and `many <= 1 + 6`.)
- met: F3: entries, nextRunOn, lastRunOn, runCount and the run result are unchanged (`nextRunOn = nextOccurrence(occurrences[occurrences.length - 1]!, rule.cadence)`. `advanceBy` sets `run_count = run_count + ?`. The result is `{ ruleId, created: occurrences.length, nextRunOn }`. Test checks `nextRunOn '2024-07-15'`, `lastRunOn '2024-06-15'`, `runCount 25` and `entriesCreated: 25`.)
- met: F3: one audit row per rule and run, action recurring-rule.materialized, after = {created, occurrences, entryIds} in order (`const after = { created: entries.length, occurrences, entryIds: entries.map((entry) => entry.id) };` Test asserts one row, `occurrences[0]`/`[24]` and that `findMany(after.entryIds)` has the same dates in the same order.)
- met: F4: the filtered reads search an index and the migration is new, with existing migrations untouched (New `filterIndexesMigration` at version 103 adds indexes on invoices(status,due_on,number), payments(status), statements(status), reconciliations(status), domain_events(name,occurred_at) and audit_log(actor_id,recorded_at). It is registered in migrations.ts. The plan test covers 8 URLs, but see the alias finding below.)
- met: F4: list routes keep at most two statements beyond the API key lookup (The test asserts `count <= 3` after filtering out `api_keys` statements. No list code changed, and BEGIN/COMMIT are not run on reads.)
- met: Conventions documentation kept in step; tests added for the four findings (docs/CONVENTIONS.md gains the counter, report, recurring-run and index rules. test/performance/findings.test.ts has four describe groups.)

Questions a reviewer would ask:

- Does a payments(invoice_id) index already exist? If not, should the aging report's correlated lookup get one?
- Does `entries.create` do anything beyond the insert (events, normalisation) that `createMany` now skips?
- A run is now one transaction per rule, where before each occurrence committed on its own. Is the all-or-nothing behaviour for a failing rule intended? I think it is better, but it is a change.
- Can the alias-blind scan check be tightened, for example by matching the table through the alias or by running on seeded data with ANALYZE?
- The convention 'never call db.prepare in a repository, service or report' has no enforcement. Is a lint rule or a test planned?
