# T34 hidden tests (hidden/query-budgets.test.ts)

| Test | Prompt sentence |
| --- | --- |
| runs the due rules within 1 + rules x (2 + 2 x occurrences) statements and counts every occurrence once | the run-due budget, "`runCount` still counts occurrences, `lastRunOn` is the date of the last occurrence created, and the audit rows ... stay" (4 rules x 6 occurrences: budget 57, base 101) |
| materializes a rule in one transaction, so a failure midway leaves no entry and does not advance the rule | "The whole run of one rule is one transaction: when an insert fails midway, no entry of that rule remains, `nextRunOn`, `lastRunOn` and `runCount` are unchanged, and the request answers 500." (a trigger refuses the fourth entry) |
| dispatches webhooks within 3 + events + webhooks + 2 x deliveries statements | the dispatch budget and "Results, delivery rows and the counters on the webhook stay as they are." (4 events, 3 webhooks, 12 deliveries: budget 34, base 58) |
| computes budget versus actual in at most two statement executions for any number of budgets | "`budgetVsActual` ... executes at most two statements for any number of budgets, with the same rows and values as today, in the same order." (6 budgets: base 7) |
| records the three budgets in CONVENTIONS.md section 6 | "Record the three budgets in `docs/CONVENTIONS.md` section 6" |

Base run: 5 of 5 fail.

## Predicted failure reason (D151)

A refactor with a budget. The budgets are formulas measured by `queryCounter`, and each operation has two N+1
shapes, so removing one leaves the count above the line: run-due still re-reads or re-writes the rule per occurrence;
dispatch still reads each delivery back or still updates the webhook per delivery. The second predicted miss is the
atomic rule run: the loop keeps a transaction per occurrence (the trigger test shows three entries left behind), or the
agent makes the run atomic but counts the run as one occurrence (`runCount` 1, the visible test expects 3). For the
report, a one-query rewrite that applies one window to every budget passes the count and fails the values.

## Reference

Recurring rules: `materialize` runs the loop inside one `transaction()`, inserts entry and audit row per occurrence
and calls `advance(rule, nextRunOn, lastRunOn, created)` once (one UPDATE, `runCount + created`). Webhooks:
`active()` once per run, deliveries filtered in memory, `finishDelivery(delivery, ...)` returns the rebuilt row,
outcomes collected per webhook and written with `noteResults(hookId, delivered, failed)` (one UPDATE with CASE for
`last_delivered_at`); `ping` keeps the per-delivery `noteResult`. Report: windows computed in JS, one `WITH w(...) AS
(VALUES ...)` statement sums the spend of every window. CONVENTIONS §6 lists the three budgets.
