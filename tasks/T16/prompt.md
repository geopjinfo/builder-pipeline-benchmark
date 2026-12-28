Entries must be recoverable after deletion. Today `DELETE /entries/:id` removes the row, and support cannot bring back an entry a client deleted by mistake. Change entry deletion into a soft delete, across the API and the reporting CLI, which read the same database.

Behaviour:

- `DELETE /entries/:id` marks the entry deleted instead of removing it. It still answers 204. The entry keeps its row. A deleted entry answers 404 on `GET /entries/:id`, `PATCH /entries/:id` and a second `DELETE /entries/:id`, with the same `not_found` error an unknown entry gets.
- Every entry response carries a new field `deletedAt`: `null` for a live entry, the time of deletion (ISO timestamp from the application clock) for a deleted one.
- `GET /entries` lists live entries only, and `pagination.total` counts live entries only. A new optional query parameter `includeDeleted` (`true` or `false`, default `false`) includes deleted entries in the list and the total. Any other value is a `validation_error`, as other bad query values are.
- `POST /entries/:id/restore` restores a deleted entry: answers 200 with the entry (`deletedAt` is `null` again, `updatedAt` is the current time). The entry is listed and fetched as before. Restoring an entry that is not deleted, or that does not exist, answers 404 with the `not_found` error for that entry id.
- `GET /accounts/:id/balance` counts live entries only, in `balanceCents` and in `entryCount`. A restored entry counts again.
- The three reports of the reporting CLI (`monthly`, `categories`, `accounts`) count live entries only.
- A deleted entry still belongs to its account: `DELETE /accounts/:id` is refused, as today, while the account has any entry, deleted or not, and `entryCount` in that error counts all of them.
- Add the column `deleted_at` with a new migration in `src/api/migrations.ts` (the next version). Rows that exist before the migration are live.
- Document the behaviour, the new query parameter and the new route in `README.md`.

Add tests.
