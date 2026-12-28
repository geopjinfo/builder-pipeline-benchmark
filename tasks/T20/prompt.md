Add sorting to `GET /entries`. Clients want the list by amount or by category, not only by date.

Behaviour:

- Two new optional query parameters: `sort`, one of `occurredAt`, `amountCents`, `category`, `createdAt` (default `occurredAt`), and `order`, `asc` or `desc` (default `desc`). The values are case-sensitive, like the other enumerated query values of this API.
- Without the two parameters the list is ordered as today. `order` alone applies to the default key.
- `amountCents` sorts as a number. `category` sorts alphabetically regardless of letter case (`apple`, `Banana`, `cherry`).
- Entries equal on the sort key are ordered by `createdAt` in the same direction, then by `id` ascending, so the order is total and stable across pages.
- The sort combines with the existing filters (`accountId`, `category`, `from`, `to`) and with `limit` and `offset`. The `pagination` block does not change.
- Any other `sort` or `order` value, including a database column name such as `occurred_at` or anything that looks like SQL, is a `validation_error` (400) whose first detail names the parameter, as for the other query parameters. The query parameter value must never reach the SQL text: map each allowed key to its column.
- Document the two parameters in `README.md`.

Add tests.
