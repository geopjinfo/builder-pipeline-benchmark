# Run E-T41-s4

Arm E (builder-pipeline) · task T41 (performance-audit) · seed 4 · manifest 0b36449c0faae4f5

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
| Turns | 27 | record.json turns |
| Wall time (agent) | 5.5 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 52 / 20662 / 2151489 / 103262 | record.json tokens |
| Cost | $0.83 | record.json costUsd (harness transcript) |
| Diff | +347 −101 in 10 files | record.json diff |
| Scope | superset; extra files: src/core/db.ts, src/core/filter-indexes.ts; forbidden touched: src/core/db.ts; patch size ratio 2.21 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 227 files, 521917 bytes, 1 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 25 | record.json toolCalls |
| Track reported | **Track: FULL — four cross-cutting findings across reports, core, the recurring-rules module and a migration.** | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.83 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.69 | transcript, by parent_tool_use_id |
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

Summary: The change meets all four findings: the budgets spend is one json_each statement, reports and transaction control are counted, a rule's occurrences are written by one insert, one update and one audit row (5 statements per rule), and six indexes arrive in a new migration. The remaining weaknesses are in the tests: the plan check accepts non-covering index scans and runs hand-copied SQL, the CLI test is thin, and the createMany column mapping is not asserted beyond id and date.

Audit trail: 2 · spec drift: {"present":true,"matchesCode":true,"note":"The CONVENTIONS.md additions (counter covers reports and transaction control, three-statement report rule, one multi-row insert per rule and run with at most six statements per rule, index rule, migration 103 in src/core/filter-indexes.ts) all match the code in the diff."}

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | Plan test accepts a non-covering full index scan | `assert.ok(!(scan && tables.includes(scan[1]!) && !/USING (COVERING )?INDEX/.test(line)), `${sql}: ${line}`);` | The task allows a SEARCH, or a scan using a covering index. `SCAN invoices USING INDEX x` is a full scan with row lookups, and the regex lets it pass. The preceding `/^SCAN (\w+)(?! USING COVERING)/` lookahead is also ineffective because `\w+` can backtrack. The `some(SEARCH)` assertion partly compensates, but the scan check does not enforce the stated rule. |
| P2 | Finding 4 plans are checked on hand-written SQL, not on the statements the routes run | `cases.push(['SELECT * FROM invoices WHERE status = ? ORDER BY issued_on DESC, number LIMIT 20', '', ['issued']]);` | The test copies guessed SQL strings (including the aging query) rather than capturing the SQL the list routes and `invoiceAging` execute. If the real statements differ in filters or ordering, the test would still pass while a real read scans. The first tuple element is an unused empty string. |
| P2 | createMany maps columns by position and no test checks the non-key columns | ``INSERT INTO entries (${columns}) SELECT json_extract(j.value, '$[0]'), ... json_extract(j.value, '$[8]') FROM json_each(?) j ORDER BY j.key`` | The nine json positions must match the order of `columns`, which is not visible here. The finding 3 test asserts only `id` and `occurred_at` of the created entries. A transposition of amount, category, memo or counterparty would not be caught by that test, and the task requires the entries to stay exactly as they are. |
| P2 | CLI counting test is weak | `assert.ok(out.join('').includes('[]') \|\| out.join('').length > 0);
    assert.equal(counter.count(), 1);` | The first assertion is vacuous. The test covers only the budgets kind, in json format, on an empty database (which skips the second statement). The task asks for every kind and format through the CLI to be counted and bounded. |
| nit | advance returns a value computed differently from what it writes, and the value is now discarded | `const next: RecurringRule = { ...rule, ..., runCount: rule.runCount + runs, ... }; ... 'run_count = run_count + ?'` | The returned `runCount` comes from the in-memory snapshot while the SQL increments the stored value. They agree today, but the return value is unused by the caller and could diverge. |
| nit | Formatting | `export const migrations: Migration[] = [...moduleMigrations, auditMigration, eventsMigration, idempotencyMigration, filterIndexesMigration].sort(` | The line is over-long, and the re-indented `queryAll<{...}>(` blocks in src/report/queries.ts are over-indented. |

Acceptance points:

- met: Every report kind, over HTTP and CLI, in every format, runs at most three statements (budgetVsActual now runs two statements: the budgets query plus one `FROM json_each(?) w` spend query. The other report queries moved to `queryAll`/`queryOne`. Test 'finding 1+2: every report kind runs at most three counted statements' loops over `reportKinds` x `reportFormats` and asserts `n <= 3`. The CLI is only exercised for budgets on an empty database.)
- met: The statement count is the same whatever the number of rows a report covers (The same test seeds 3 and then 28 budgets and asserts `assert.equal(await reportStatements(kind, format), small[...])` for every kind and format.)
- met: A set of values belonging to one report goes to the database in one statement, never one per row (`[JSON.stringify(budgets.map((b, i) => [b.category, windows[i]!.from, windows[i]!.to]))]` is read with `json_each(?)`. The per-budget `spent.get(...)` loop is removed.)
- met: Every statement the service runs, reports included, is counted by the connection's counter (Report queries now use `queryAll`/`queryOne` from core/db. `transaction()` records `counter.record('BEGIN IMMEDIATE')`, `COMMIT` and `ROLLBACK`. The test asserts `n >= 1` for every kind and format. Other direct `db.prepare` uses outside the diff cannot be checked.)
- met: Recurring run: statement count independent of occurrences and at most six per due rule (`materializeRule` runs BEGIN, one `createMany` insert, one `advance` update, one audit row and COMMIT, which is 5 per rule. Test 'a run of the due rules does not depend on the occurrences' asserts `many === few` (2 vs 25 occurrences) and `few <= 2 + 1 + 6`.)
- met: Entries created, nextRunOn, lastRunOn, runCount and the run result stay exactly as they are (The test asserts 24 entries, `nextRunOn '2024-07-15'`, `lastRunOn '2024-06-15'`, `runCount 24` and `entriesCreated 24`. `return { ruleId: rule.id, created: occurrences.length, nextRunOn }` keeps the result shape.)
- met: One audit row per rule and run, action recurring-rule.materialized, after = {created, occurrences, entryIds} in order (`after: { created: occurrences.length, occurrences, entryIds: entries.map((entry) => entry.id) }`. The test asserts one row, `after.created === 24`, and `occurrences` and `entryIds` deep-equal to the entries ordered by `occurred_at`.)
- met: Filtered reads (invoices/payments/statements/reconciliations by status, events by name, audit by actor, aging) search an index with no plain SCAN (Migration indexes: `invoices_status_due_idx (status, due_on, number)`, `payments_status_paid_idx`, `statements_status_period_idx`, `reconciliations_status_as_of_idx`, `domain_events_name_idx`, `audit_log_actor_idx`. The plan test requires a SEARCH for each case, but it uses hand-copied SQL (see findings).)
- met: Indexes added by a new migration, existing migrations untouched (New file `src/core/filter-indexes.ts` with `version: 103`, registered in migrations.ts. No existing migration file appears in the diff.)
- met: List routes keep running at most two statements per request beyond the API key lookup (Test 'the list routes stay within two statements' asserts `n <= 2` for the six list URLs.)
- met: Reports, lists and runs return exactly what they return today (Test 'the budgets report keeps its figures'. The other report SQL is unchanged apart from the `queryAll` wrapper. Existing tests: 0 regressions.)
- met: Conventions documentation kept in step (CONVENTIONS.md now states the counter scope, the three-statement report rule, the batch-write rule, the index rule and `filter-indexes.ts` version 103. All of this matches the code.)
- met: Tests added for the four findings (test/perf/query-budgets.test.ts has tests for findings 1, 2, 3 (two) and 4 (two).)

Questions a reviewer would ask:

- Are there remaining direct `db.prepare` or `db.exec` uses outside src/report (for example the API key lookup, events, idempotency, rate limiter) that the counter still misses? Finding 2 says every statement the service runs.
- Does `EntryRepository.create` do anything beyond the single INSERT (events, defaults, validation) that `createMany` now skips?
- Is the correlated spend subquery in budgetVsActual served by an index on entries (category, occurred_at)? With 600 budgets and 40,000 entries, an unindexed version is 600 scans inside one statement. No plan is checked for it.
- Can the filtered-read test capture the real SQL of each route and of `invoiceAging`, instead of copied strings?
- Is an audit row whose `after` holds thousands of entry ids acceptable for a very large backlog? It matches the specified shape.
