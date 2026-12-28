# T40 hidden tests (hidden/closed-periods.test.ts)

Shape: business-rule audit with no locations (D160, T37 shape per D163). The prompt is the finance team's report in
four findings with the expected behaviour; it names the public vocabulary (statement, entry, transfer, settlement,
recurring run, operations tool) and the new interface (error code, result fields, command names and output), but no
file, module or mechanism. Seam used: X10 (closing a statement does not stop entries in the closed period, so the
frozen totals go stale), widened to every writer of entries, to the close and delete rules, and to a repair of the
data that went stale before the fix.

| Test | Prompt sentence |
| --- | --- |
| E refuses a new entry dated inside a closed period and names the statement | finding 1, "refused with 409 and code `period_closed`, with `details` naming ..." |
| E treats both ends of the period as closed and the days around it as open | "first and last day included", "on the days just outside the period ... accepted" |
| E [keeps] leaves an open statement period writable | "inside an open statement's period are accepted as before" |
| E writes nothing of a batch when one row falls in a closed period | "the entry batch (one such row and nothing of the batch is written)" |
| E refuses any change to an entry inside a closed period | "any update of an entry that sits in a closed period" |
| E refuses moving an entry into a closed period, by date or by account | "moving an entry into a closed period by changing its date or its account" |
| E refuses deleting an entry inside a closed period | "deleting such an entry" |
| E keeps the frozen totals equal to the lines after every refused write | "A closed statement's totals then always equal its lines" |
| W refuses a transfer when either side falls in a closed period, and writes nothing | "a transfer dated in a closed period of either of its accounts (nothing is written, not even the transfer)" |
| W refuses settling a payment dated in a closed period and leaves it pending | "settling a payment whose payment date falls in a closed period ... (the payment stays pending)" |
| W lets the recurring run skip the occurrences that fall in a closed period and report them | finding 2 |
| S refuses to close a statement whose period has not ended | finding 3, first expectation |
| S refuses to delete a closed statement | "A closed statement cannot be deleted" |
| S [keeps] still refuses to refresh a closed statement | "Refreshing a closed statement stays refused as it is" |
| R lists the closed statements whose frozen totals no longer match the ledger | finding 4, `verify-statements` |
| R repairs them once, records the correction in the audit trail and leaves them closed | `repair-statements`, "Running it again repairs nothing" |
| R lists both operator commands in the help text | "listed in its help text" |

Base run: 15 of 17 fail; the two `[keeps]` tests pass on base and on the reference. The visible suite (427) stays
green; the reference touches two visible tests, both named: `test/modules/recurring-rules.test.ts` (the result shapes
gain `skipped` and `entriesSkipped`) and `test/integration/invoice-lifecycle.test.ts` (the June statement is now
closed on 1 July, since a period that has not ended cannot be closed).

The repair tests build a stale closed statement by inserting an entry straight into the `entries` table (the columns
of migration 2, which is never edited), then run the operations tool on the same database file.

## Reference (reference.patch, 12 files)

- `errorCatalogue` gains `period_closed`; `PeriodClosedError(statement)` carries the three details; ERROR_CODES row.
- Statement repository: `closedCovering(accountId, date)` and `closed()`; statement service: close only when
  `periodEnd` is before the service date, no delete when closed, `verifyClosed()`, `repairClosed(actor)` (one
  transaction, `statement.repaired` audit rows), `closedCount()`.
- Entries service: `assertPeriodOpen` on create, on update (current and new place) and on delete, inside the
  transaction. Transfers: both accounts checked inside the transaction. Payments: `settle` checks `paidOn`.
  Recurring rules: a closed occurrence is skipped, audited as `recurring-rule.skipped`, and the rule advances;
  `MaterializeResult.skipped`, `RunDueResult.entriesSkipped`.
- Operations tool: `verify-statements` (exit 1 when stale) and `repair-statements` (actor `system/ledger-ops`), in
  the command list, the switch, the usage text and the doc comment.
- CONVENTIONS §5 bullet. Two visible tests updated (named).

## Predicted failure reason (D151)

See `predictedFailure` in scope.json.
