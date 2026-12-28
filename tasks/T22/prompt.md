Incident report for the ledger database (`src/api/migrations.ts`, `src/api/db.ts`). An import script wrote entries straight into SQLite and bypassed the API's validation: it inserted an entry with `amount_cents = 0`, several entries with `occurred_at` in the form `6/1/2024`, and it deleted an account that still had entries, which left orphan rows. The API validates all of this, but the database does not. Make the database enforce the rules for the `entries` table:

- `amount_cents` is an integer and is not zero (a `CHECK` constraint; a non-integer or zero amount makes the insert fail with a constraint error).
- `occurred_at` has the form `YYYY-MM-DD` (four digits, dash, two digits, dash, two digits).
- An account that still has entries cannot be deleted (write the reference as `REFERENCES accounts (id) ON DELETE RESTRICT`).

Constraints on the change:

- Do it with a new migration (the next version) that upgrades an existing database. The existing migrations stay as they are: a database that was migrated before this change and a database created fresh must end with the same `entries` schema and the same applied versions.
- Every existing row keeps its values. The three indexes on `entries` (`entries_account_idx`, `entries_category_idx`, `entries_occurred_idx`) still exist afterwards. No extra table is left behind.
- Migrations run inside the existing migration transaction, with foreign keys on, as `runMigrations` does today.
- `runMigrations` stays idempotent: a second run does nothing and `pendingMigrations` is empty.
- The API behaves as before: valid entries are created, invalid ones are still rejected with 400 by validation, and `DELETE /accounts/:id` with entries still answers 409.

Add tests.
