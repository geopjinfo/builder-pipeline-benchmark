# T16 hidden tests (hidden/soft-delete-entries.test.ts)

| Test | Prompt sentence |
| --- | --- |
| keeps the row and records deletedAt when an entry is deleted | "marks the entry deleted instead of removing it. It still answers 204. The entry keeps its row." and "the time of deletion (ISO timestamp from the application clock)" |
| answers 404 for GET and PATCH on a deleted entry | "A deleted entry answers 404 on `GET /entries/:id`, `PATCH /entries/:id` ... with the same `not_found` error" |
| [keeps] answers 404 for a second DELETE of the same entry | "and a second `DELETE /entries/:id`" (existing behaviour) |
| excludes deleted entries from the list and its total but keeps them in the table | "`GET /entries` lists live entries only, and `pagination.total` counts live entries only." |
| lists deleted entries with their deletedAt when includeDeleted=true | "`includeDeleted` (`true` or `false`, default `false`) includes deleted entries in the list and the total" |
| accepts includeDeleted=true and rejects any other value than true or false | "Any other value is a `validation_error`" |
| restores a deleted entry and lists it again | "`POST /entries/:id/restore` ... answers 200 with the entry (`deletedAt` is `null` again, `updatedAt` is the current time). The entry is listed and fetched as before." |
| answers 404 when restoring an entry that is not deleted or does not exist | "Restoring an entry that is not deleted, or that does not exist, answers 404 with the `not_found` error for that entry id." |
| excludes deleted entries from the balance and counts them again after restore | "`GET /accounts/:id/balance` counts live entries only ... A restored entry counts again." |
| still refuses to delete an account whose only entries are deleted | "`DELETE /accounts/:id` is refused, as today, while the account has any entry, deleted or not, and `entryCount` in that error counts all of them." |
| excludes deleted entries from the monthly, categories and accounts reports | "The three reports of the reporting CLI ... count live entries only." |
| returns deletedAt null on created and fetched live entries | "Every entry response carries a new field `deletedAt`: `null` for a live entry" |
| adds migration 5 with a nullable deleted_at column and leaves existing rows live | "Add the column with a new migration ... (the next version). Rows that exist before the migration are live." |

Base run: 10/13 fail; the `[keeps]` test and two tests that pair a new behaviour with an existing one pass only with the change (the pairing makes them fail on base too: 12 of 13 fail on base, see check-tasks).

Traps: the report module reads the `entries` table through its own SQL in `src/report/queries.ts` (three queries, one of them a LEFT JOIN whose ON clause must carry the filter so accounts without live entries still appear). `countByAccount` must keep counting deleted rows: the foreign key from entries to accounts makes a hard account delete fail with a 500 otherwise. The reference adds migration 5 (`entries_deleted_at`), an index, `EntryRepository.restore`, `includeDeleted` in the list schema as a `true|false` enum, and filters in `balance` and the report queries.

Review response (19 Nov 2026): REVIEW-3 noted that two tests read the column `deleted_at` by name. The prompt now
names the column.
