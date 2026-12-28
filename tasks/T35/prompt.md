Six modules refuse to delete a row that other rows point at, and each one counts the pointing rows itself in its repository. The lists are incomplete: an account can be deleted while a payment, a statement, a reconciliation, a recurring rule or a transfer still names it (the foreign key then makes the request fail with a 500), a counterparty can be deleted under a recurring rule, and a statement under a reconciliation. The labels also disagree with each other (`children`, `entries` for tag links). `docs/CONVENTIONS.md` section 5 says the answer is `has_dependents` (409) with the counts in `details`.

Replace the six hand-written counts with one guard that derives the dependents from the database schema, so a table added later is guarded without more code.

Behaviour:

- `src/core/delete-guard.ts` exports `referencesTo(db, table)`, the foreign keys in other tables that point at `table` as `{ table, column }`, read from the schema (SQLite's `foreign_key_list`). A key declared `ON DELETE CASCADE` is not listed: those rows go with the parent. It also exports `dependentsOf(db, table, id)`: for each referencing table, the number of rows that point at `id` through any of its keys to `table`, each row counted once (a transfer names two accounts and counts as one transfer). The keys of the result are the referencing table names (`entries`, `payments`, `reconciliations`, `recurring_rules`, `statements`, `transfers`, `budgets`, `categories`, `entry_tags`, `invoices`); a table with no pointing rows is absent.
- The `delete` of accounts, categories, counterparties, invoices, statements and tags uses the guard and answers `has_dependents` (409) with `dependentsOf` as `details` when the result is not empty. The check runs inside the delete's transaction (section 5). No `repository.ts` under `src/modules` counts another table any more: remove the `dependents()` methods.
- A webhook with deliveries and an entry with tags still delete (204): both are cascades.
- `DELETE /transfers/:id` also deletes the two entries the transfer created, in the same transaction, so the balances of both accounts return to what they were and an account whose only entries came from transfers can be deleted after them.
- Record the rule in `docs/CONVENTIONS.md` section 5.

Keep the existing tests passing (the visible category test asserts the 409 only) and add tests for the guard.
