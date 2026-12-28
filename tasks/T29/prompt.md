Closing a statement must lock the books for its period. Today a statement goes from `open` to `closed` (`POST /statements/:id/close`), but nothing changes: entries on the account can still be created, changed or deleted inside the period, and the closing balance the statement reported no longer matches the ledger. Make a closed statement lock its account for its period, on every path that writes entries.

Behaviour:

- A new error code `period_locked` (409) joins the catalogue in `src/shared/errors.ts` and the table in `docs/ERROR_CODES.md`. Its `details` are `{ accountId, statementId, periodStart, periodEnd }` of the closed statement that covers the date. An open statement does not lock anything.
- An entry whose `occurredAt` falls inside the period of a closed statement on its account (both ends inclusive) cannot be created, changed or deleted: `POST /entries`, `POST /entries/batch`, `PATCH /entries/:id` and `DELETE /entries/:id` answer `period_locked`. For an update, the lock applies to the entry as it is and to the entry as it would be, so an entry cannot be moved into or out of a locked period, or to another account from one. A batch that contains one locked entry creates nothing.
- A transfer is refused when either account is locked on its `occurredAt`, before any entry is written. Deleting a transfer whose date is locked on either account is refused.
- Settling a payment writes an entry on the payment's account at `paidOn`; when that date is locked, `POST /payments/:id/settle` answers `period_locked`, the payment stays `pending` and the invoice does not change.
- `POST /recurring-rules/:id/run` answers `period_locked` when any occurrence it would create falls in a locked period of the rule's account, and creates nothing for that rule. `POST /recurring-rules/run-due` skips such rules, runs the others, and reports the skipped count in a new field `lockedRules` beside `asOf`, `rules` and `entriesCreated`; `rules` keeps counting every due rule, skipped ones included. The materialize job logs the same count.
- The check runs inside the transaction of the write, as `docs/CONVENTIONS.md` section 5 asks for checks that decide a write. Put the check in one place and call it from every path; do not copy the query into each module.
- Entries made before the close stay as they are. Document the rule in the statements row of `docs/ARCHITECTURE.md`.

One existing test asserts the run-due result without `lockedRules`; update it. Keep the rest passing and add tests.
