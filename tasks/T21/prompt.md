Users move money between their own accounts (checking to savings, checking to credit card) and today they book it as two unrelated entries. The two halves drift apart when one is edited, and the monthly report shows the move as income and expense at the same time. Add transfers.

Behaviour:

- `POST /transfers` with body `{ "fromAccountId", "toAccountId", "amountCents", "occurredAt", "memo" }` (`amountCents` a positive integer, `occurredAt` a date like entry dates, `memo` optional, unknown fields rejected) answers 201 with `{ "id", "from", "to" }`: the transfer id and its two entries. The `from` entry carries `-amountCents` on the source account, the `to` entry `+amountCents` on the target account. Both have the category `transfer`, the given `occurredAt` and `memo`, and both carry the transfer id in a new entry field `transferId`. Every other entry has `transferId: null`.
- The two accounts must differ, must exist and must use the same currency; otherwise the request is a `validation_error` (400) in the shape the entry routes use (the detail `path` names the offending field, `fromAccountId` or `toAccountId`), and nothing is written. The two entries are written together: a failure writes neither.
- `GET /transfers/:id` answers `{ "id", "from", "to" }`. `DELETE /transfers/:id` removes both entries and answers 204. An unknown transfer is `not_found` (404) with the message `Transfer <id> not found`; a malformed id is a `validation_error`.
- A transfer leg is not edited or deleted on its own. `DELETE /entries/:id` on a leg answers 409 `conflict` with the message `Entry belongs to transfer <transferId>`. `PATCH /entries/:id` on a leg may change `memo` only; a request that changes any other field answers the same 409 and changes nothing.
- Account balances include transfer legs. The `monthly` and `categories` reports of the reporting CLI leave transfer legs out; the `accounts` report keeps them (it reports balances).
- The routes need an API key like the other routes.
- Add the new column `transfer_id` with a new migration in `src/api/migrations.ts` (the next version); existing entries are not transfers.
- Document the routes and the rule in `README.md`.

Add tests.
