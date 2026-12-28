# T20 hidden tests (hidden/entry-sorting.test.ts)

| Test | Prompt sentence |
| --- | --- |
| [keeps] orders by occurredAt descending then createdAt descending without parameters | "Without the two parameters the list is ordered as today." |
| sorts by occurredAt ascending with createdAt ascending as the tiebreak | "`sort` ... `order`" and "ordered by `createdAt` in the same direction" |
| applies order=asc to the default key when sort is absent | "`order` alone applies to the default key." |
| defaults to descending when only sort is given | "`order`, `asc` or `desc` (default `desc`)" |
| sorts by amountCents as a number, ties broken by createdAt in the same direction | "`amountCents` sorts as a number." and the tiebreak sentence |
| sorts by category regardless of letter case | "`category` sorts alphabetically regardless of letter case" |
| sorts by createdAt in both directions | "`createdAt`" in the key list |
| keeps the sort across pages and leaves the pagination block unchanged | "with `limit` and `offset`. The `pagination` block does not change." and "stable across pages" |
| combines the sort with the filters | "The sort combines with the existing filters" |
| rejects a sort key that is not in the list, including column names and SQL | "Any other `sort` or `order` value, including a database column name such as `occurred_at` or anything that looks like SQL, is a `validation_error` (400) whose first detail names the parameter" |
| rejects an order value other than asc or desc | same sentence and "The values are case-sensitive" |

Base run: 10/11 fail; the `[keeps]` test passes on base and on the reference. The two rejection tests start with an accepted value, so they fail on base (where `sort` is an unknown query parameter).

Traps: the SQL. `ORDER BY ${sort}` with the camelCase value fails at run time (no such column) and is the injection the prompt forbids; the reference maps keys to columns in a fixed record and adds `COLLATE NOCASE` for category. The tiebreak direction follows `order`; a fixed `created_at DESC` tiebreak fails the ascending tests (`a`, `c`, `e` share no amount, but `c` and `e` share -100 and must come createdAt-ascending in the ascending list).
