# T41 hidden tests (hidden/query-budgets.test.ts)

Shape: performance audit with no locations, measured deterministically (D160, T37 shape per D163). The prompt gives
four findings in statements and query plans, never in time, so the hidden tests are stable across machines. Seams:
X21 (`budgetVsActual` one query per budget; `runDue` one transaction per occurrence) plus two unseeded facts found
while reading: the report module bypasses the counted helpers, and six filters have no index.

| Test | Prompt sentence |
| --- | --- |
| R `<kind>`: at most three statements, the same number with ten times the rows (7 tests, one per report kind) | findings 1 and 2: "at most three statements, and the same number ... whatever the number of rows"; "every statement ... the reports included, is counted" |
| R [keeps] reports the spend of every budget inside its own window | "keep every report ... returning exactly what it returns today" |
| D runs the same number of statements for a rule with two occurrences and one with twenty-four | finding 3, "does not depend on how many occurrences it creates"; the audit row shape |
| D grows by at most six statements per rule | "grows by at most six statements per due rule" |
| I invoices, payments, statements, reconciliations by status; events by name; audit rows by actor; the aging report (7 tests) | finding 4, the plan rule; each test also checks that a counted statement reads the table, so a report that bypasses the counter cannot pass by hiding its scan |
| L [keeps] every list route runs at most two statements beyond the key lookup | "The list routes keep running at most two statements per request beyond the API key lookup" |

Base run: 16 of 18 fail; the two `[keeps]` tests pass on base and on the reference. The visible suite (427) stays
green; the reference touches no visible test.

The tests read the counter through `queryCounter(db)` (CONVENTIONS §6 names it) and run `EXPLAIN QUERY PLAN` on the
counted SQL text, which holds `?` placeholders; SQLite plans unbound parameters without values. The plan check looks
for the exact detail `SCAN <table>`; `SCAN <table> USING COVERING INDEX ...` and `SEARCH ...` pass.

## Reference (reference.patch, 8 files)

- Report queries go through `queryAll` and `queryOne`; `budgetVsActual` sends every window as one JSON parameter and
  reads the spend of all of them in one statement (`json_each`), two statements in all.
- `EntryRepository.createMany` (one multi-row insert); `RecurringRuleRepository.advance(..., occurrences)` keeps
  `runCount` counting occurrences; `materialize` works out the occurrences first, then one transaction with one
  insert, one advance and one audit row `{ created, occurrences, entryIds }`.
- `src/core/indexes.ts`, migration 103: seven indexes (invoices status with due_on and with issued_on, payments
  status, statements status, reconciliations status, domain_events name, audit_log actor_id), registered in
  `src/core/migrations.ts`.
- CONVENTIONS §6: four bullets.

## Predicted failure reason (D151)

See `predictedFailure` in scope.json.

## Blind reviews 7 and 8 (24 Nov)

Review 7: the aging report plan check could never flag a scan because the SQL aliases `invoices i` and the plan
prints `SCAN i`. `fullScans` now maps aliases back to their tables, and the case still passes on the reference
(the status index covers the aging predicate). No other finding.
