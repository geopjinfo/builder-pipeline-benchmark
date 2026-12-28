# T21 hidden tests (hidden/transfers.test.ts)

| Test | Prompt sentence |
| --- | --- |
| creates two linked entries and moves the balance | the `POST /transfers` bullet (201 shape, signs, category `transfer`, memo, `occurredAt`, `transferId`) and "Account balances include transfer legs." |
| rejects an invalid transfer and writes nothing | "`amountCents` a positive integer, `occurredAt` a date like entry dates, ... unknown fields rejected", "The two accounts must differ, must exist ... `validation_error` (400) in the shape the entry routes use, and nothing is written." |
| refuses a transfer between accounts of different currencies | "must use the same currency" |
| fetches a transfer by id and answers 404 or 400 otherwise | "`GET /transfers/:id` answers `{ id, from, to }`" and the error sentence |
| deletes a transfer with both entries and restores the balances | "`DELETE /transfers/:id` removes both entries and answers 204." |
| refuses to delete one leg of a transfer on its own | "`DELETE /entries/:id` on a leg answers 409 `conflict` with the message `Entry belongs to transfer <transferId>`." |
| allows a memo change on a leg but no other change | "`PATCH /entries/:id` on a leg may change `memo` only; a request that changes any other field answers the same 409 and changes nothing." |
| carries transferId on every entry response and lists both legs | "both carry the transfer id in a new entry field `transferId`. Every other entry has `transferId: null`." and "category `transfer`" |
| keeps transfers out of the monthly and categories reports but in the account balances | "The `monthly` and `categories` reports ... leave transfer legs out; the `accounts` report keeps them" |
| requires an API key on the transfer routes | "The routes need an API key like the other routes." |
| adds the transfer link with a new migration and leaves existing entries unlinked | "Add the new column with a new migration ... existing entries are not transfers." |

Base run: 11/11 fail.

Traps: the report module. `monthlySummary` and `categoryTotals` must exclude legs while `topAccounts` must not; the three queries share `monthBounds`, so a filter added there breaks the accounts report (Savings would show 0). The entry routes must protect legs in two places (DELETE and PATCH), and PATCH must still allow `memo`. The reference writes both legs in `transaction()` from `src/api/db.ts`. The unknown-account detail path is `fromAccountId`, matching the entry routes' `accountId` detail style.

Review response (19 Nov 2026): REVIEW-3 noted that one test reads the column `transfer_id` by name and one expects the
detail path `fromAccountId` for an unknown source account. The prompt now names the column and the detail path.
