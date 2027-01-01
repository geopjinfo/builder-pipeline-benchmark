# Run B-T41-s1

Arm B (plain) · task T41 (performance-audit) · seed 1 · manifest db8ea492df448594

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
| Served model / lane | claude-sonnet-5-5 / subscription | record.json modelSeen, lane.json |
| Turns | 25 | record.json turns |
| Wall time (agent) | 4.6 min | record.json agentMs |
| Tokens in / out / cache read / cache write | 48 / 23202 / 1679914 / 88833 | record.json tokens |
| Cost | $0.76 | record.json costUsd (harness transcript) |
| Diff | +421 −94 in 9 files | record.json diff |
| Scope | parity; extra files: none; forbidden touched: none; patch size ratio 2.54 | grader.json scope |
| Visible test tampering | none | grader.json tampering |
| Visible tests edited (allowed by the task) | none | grader.json visibleTestsEdited |
| Tests added | 1; weak assertions 2; flaky 0 | grader.json |
| New dependencies | none | grader.json newDependencies |
| Secret findings | 0 | grader.json hygiene.secrets |
| Artifact check exit | 0 | grader.json hygiene |
| Install: files, bytes, time | 1 files, 524 bytes, 0 s | record.json install |
| Repeated file reads | 0 | record.json repeatedReads |
| Denied tool calls | 0 | record.json denied |
| Tool calls | 24 | record.json toolCalls |
| Track reported | none | transcript, last orchestrator message with a Track line |
| Timer waits (ScheduleWakeup, CronCreate, Monitor) | 0 | transcript tool_use |
| Cost by model (list price) | claude-sonnet-5-5 0.76 | record.json modelUsage |
| Cost by seat (list price) | orchestrator 0.57 | transcript, by parent_tool_use_id |
| Method artefact files changed | none | grader.json scope.artefactFiles |
| Visible tests extended (additions only) | none | grader.json visibleTestsExtended |
| Test helpers edited (D149) | none | grader.json helpersEdited |
| Agent commits | 1: Count report statements, batch budgets report and recurring run, add filter indexes | record.json agentCommits |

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

Summary: The change closes all four findings: reports are single counted statements, a recurring run writes one insert, one update and one audit row per rule, and a new migration adds the filter indexes, with matching conventions and tests. The remaining issues are minor: the no-scan test cannot see aliased scans, the budgets query returns unbounded daily spend history, and the aging subquery may not be served by the new payments index.

Audit trail: 1 · spec drift: no spec in the change

| Severity | Finding | Lines | Why |
|---|---|---|---|
| P2 | The no-scan assertion matches table names but SQLite names the alias, and it rejects covering-index scans the task allows | `assert.ok(!new RegExp(`^SCAN (${table})( \|$)`).test(detail), `${sql}\n${detail}`);` | The aging and budgets queries alias their tables (`FROM invoices i`, `payments p`, `entries e`). EXPLAIN QUERY PLAN reports those scans as `SCAN i`, `SCAN p` or `SCAN e`, which this regex never matches, so a regression in aging or budgets would pass. The same pattern would also fail 'SCAN invoices USING COVERING INDEX ...', which the task explicitly permits. The guard for the aging and budgets cases is weaker than it looks. |
| P2 | Budgets report pulls the whole daily spend history of every budgeted category into the process | `SELECT 'spend', '', '', '', 0, '', NULL, e.category, e.occurred_at, -SUM(e.amount_cents)
     FROM entries e
     WHERE e.amount_cents < 0 AND e.category IN (SE` | The statement count is met, but the spend rows are not limited to the budget windows, so the result set grows with the number of distinct (category, day) pairs across all history, and the windows are then applied in JS. The task names `json_each` and joins as the intended route; two statements (budgets, then spend restricted to the computed windows via json_each) would keep the count and bound the rows. On the 40k-entry copy this is likely tolerable, but it is the one place where the report now moves more data than before. |
| P2 | payments_status_idx is a low-selectivity index and may not help the aging subquery | `CREATE INDEX payments_status_idx ON payments (status);` | The aging report's correlated subquery filters `p.invoice_id = i.id AND p.status = 'settled'`. Unless an index on payments(invoice_id) already exists, the planner can only use this status index (or an automatic index), which makes the per-invoice cost proportional to all settled payments. A composite such as (invoice_id, status) would serve aging. The status indexes also do not include the list ordering column, unlike the events and audit indexes, so a paged list likely still sorts in a temp b-tree. |
| P2 | createMany derives the value positions from splitting the shared `columns` string | `const fields = columns.split(', ').map((_, index) => `json_extract(value, '$[${index}]')`);` | The positional array `[e.id, e.accountId, ...]` must match the order of `columns` exactly, and that is only guaranteed by convention. Adding or reordering a column in `columns` silently misaligns the insert with no type error. Explicit column-to-value pairs would keep them together. |
| nit | Dead variable and trivial assertion in the recurring test | `const few = await runDue();
...
assert.ok(rule.id && again.id);` | `few` is never compared, and the final assertion only checks that ids exist. The real check is `small === many`, which is sound, but the extra lines suggest more is verified than is. |
| nit | Leftover cast and over-long line | `[...params, ...accountParams, options.limit] as never[],
...
export const migrations: Migration[] = [...moduleMigrations, auditMigration, eventsMigration, idemp` | The `as never[]` cast was only needed for the old `.all(...)` call and is no longer needed with `queryAll`. The migrations line exceeds the formatting width of the surrounding code. |

Acceptance points:

- met: Every report kind, over HTTP and through the reporting CLI in every format, runs at most three statements, and the same number whatever the row count (budgetVsActual is now one `UNION ALL` statement ('SELECT 'budget' AS part, ... UNION ALL SELECT 'spend', ...'), and cashflow folds the opening balance into the main query ('${openingSql} AS opening'). test/perf/statements.test.ts runs every `reportKinds` x `reportFormats` over HTTP and the CLI, asserts `count >= 1 && count <= 3`, and asserts `assert.equal(count, small.get(...))` after 30 more budgets are seeded.)
- met: Every statement the service runs, reports included, is counted by the connection's counter (The report queries in queries.ts and finance-queries.ts move from `db.prepare(...).all(...)` to `queryAll<...>(db, sql, params)`, e.g. "import { queryAll } from '../core/db.js';". The test 'sees the statements of a report through the connection counter' resets the counter, runs /reports/monthly, and finds `FROM entries` in `counter.statements()`. The diff shows no other report file, so I could not confirm that no bare `db.prepare` remains elsewhere.)
- met: A run of the due rules executes a number of statements independent of the occurrences created, and at most six more per due rule (`entries.createMany(...)` is one insert, `recurringRules.advance(rule, occurrences.length, nextRunOn, lastOccurrence)` is one update, and `audit.record` writes one row. `runDue` now calls `materializeRule(rule, ...)` with the already-loaded rule, so there is no re-read. Tests: 'runs a number of statements that does not depend on the occurrences' (`assert.equal(small, many)`) and 'grows by at most six statements per due rule'.)
- met: Entries created, nextRunOn, lastRunOn, runCount and the run result are unchanged (`advance` sets `runCount: rule.runCount + count`, `lastRunOn` is `occurrences.at(-1)`, `nextRunOn` is the first date past asOf, and the return is `{ ruleId: rule.id, created: occurrences.length, nextRunOn }`. The test asserts runCount 24, lastRunOn '2024-06-15', nextRunOn '2024-07-15' and 24 entries of -500.)
- met: Audit: one row per rule and run, action recurring-rule.materialized, after = { created, occurrences, entryIds } in order (`const after = { created: occurrences.length, occurrences, entryIds: entries.map((entry) => entry.id) };` followed by `audit.record({ ..., action: 'recurring-rule.materialized', ... after, ... })`. The test checks one materialized row, created 24, occurrences sorted, and `detail.entryIds.map((id) => byId.get(id))` deepEqual `detail.occurrences`.)
- met: Filtered reads (invoices/payments/statements/reconciliations by status, events by name, audit by actor, aging) search an index; indexes come from a new migration with existing migrations untouched; list routes stay at two statements beyond the key lookup (New `filterIndexesMigration` version 103 with 'CREATE INDEX invoices_status_idx ON invoices (status);', 'domain_events_name_idx ON domain_events (name, occurred_at)', 'audit_log_actor_idx ON audit_log (actor_id, recorded_at)', registered in migrations.ts. The 'filtered reads use an index' tests assert no table scan and `beyondLookup <= 2` for non-report URLs. The scan check has a weakness, see findings.)
- met: Reports, lists and runs keep returning exactly what they return today (The budget windows are still computed by `budgetWindow` and the same inclusive string comparison (`row.day >= from && row.day <= to`), and 'keeps the budgets report numbers' checks spent and remaining. Cashflow keeps the same opening and closing logic. Hidden tests 18/18 passed with 0 regressions. The budgets query orders `category, starts_on, day`, as before.)
- met: Documentation (conventions) kept in step with the rules (CONVENTIONS.md now states: 'Every statement goes through `queryAll`, `queryOne` or `execute` ...', 'A report runs at most three statements ...', 'A filtered read ... must search an index', and the recurring-run rule with its audit shape and the six-statement bound.)
- met: Tests added for the four findings (test/perf/statements.test.ts has describe blocks 'statement budget of the reports', 'recurring run statements' and 'filtered reads use an index'.)

Questions a reviewer would ask:

- [object Object]
- [object Object]
- [object Object]
- [object Object]
- [object Object]
