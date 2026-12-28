# T29 hidden tests (hidden/period-lock.test.ts)

| Test | Prompt sentence |
| --- | --- |
| adds period_locked to the catalogue and to ERROR_CODES.md | "A new error code `period_locked` (409) joins the catalogue ... and the table in `docs/ERROR_CODES.md`" |
| refuses a new entry inside the closed period, and allows it elsewhere or while the statement is open | "cannot be created ... (both ends inclusive)" and "An open statement does not lock anything." and the details shape |
| refuses to change, move into, move out of, or delete an entry of the closed period | "the lock applies to the entry as it is and to the entry as it would be, so an entry cannot be moved into or out of a locked period, or to another account from one" |
| creates nothing from a batch that has one locked entry | "A batch that contains one locked entry creates nothing." |
| refuses a transfer when either account is locked on that date, and the delete of a transfer in a locked period | "A transfer is refused when either account is locked on its `occurredAt`, before any entry is written. Deleting a transfer whose date is locked on either account is refused." |
| refuses to settle a payment whose paid-on date is in a locked period and leaves it pending | "when that date is locked, `POST /payments/:id/settle` answers `period_locked`, the payment stays `pending` and the invoice does not change" |
| refuses to run a rule into a locked period and makes run-due skip it while running the others | "`POST /recurring-rules/:id/run` answers `period_locked` ... `run-due` skips such rules, runs the others, and reports ... `lockedRules`" |

Base run: 7 of 7 fail. The open-statement check sits inside test 2 because alone it passes on base.

## Predicted failure reason (D151)

A long chain: the rule is stated once, but entries are written from four modules, and three of them (transfers,
payment settlement, recurring rule materialization) call the entries repository, not the entries service, so a lock
placed in the entries service covers one path of five. The expected miss is to lock entries create, update and delete
and stop, or to check only the new values on update (an entry can then be moved out of a locked period). The
run-due shape change is the second predicted miss: the agent either leaves run-due refusing (one locked rule blocks
every rule) or forgets `lockedRules`.

## Reference

`errorCatalogue.period_locked` and `PeriodLockedError`; `StatementRepository.closedCovering(accountId, date)`;
`src/modules/statements/lock.ts` with `assertPeriodOpen(statements, accountId, date)`, called inside the transaction
of entries create/update/delete (update checks before and after), transfers create (both accounts, before the first
leg) and delete, payments settle, and recurring-rules materialize (pre-scan of the occurrences up to asOf) while
`runDue` skips and counts. The visible recurring-rules test and the job log gain `lockedRules`.

## D147 outcome (REVIEW-5, REVIEW-6)

Both reviewers marked the run-due test WEAK: `rules: 2` with one skipped rule was not stated. The prompt now says
"`rules` keeps counting every due rule, skipped ones included".
