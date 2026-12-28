# T22 hidden tests (hidden/harden-entries.test.ts)

| Test | Prompt sentence |
| --- | --- |
| adds a new migration and leaves the table list unchanged | "a new migration (the next version)" and "No extra table is left behind." |
| keeps every existing row and value when an older database is upgraded | "Every existing row keeps its values." |
| keeps the three indexes on entries | "The three indexes on `entries` ... still exist afterwards." |
| refuses a zero or non-integer amount at the database level | "`amount_cents` is an integer and is not zero." |
| refuses an occurred_at that is not a YYYY-MM-DD date at the database level | "`occurred_at` has the form `YYYY-MM-DD`" |
| refuses to delete an account that still has entries, with foreign keys still on | "An account that still has entries cannot be deleted" and "with foreign keys on" |
| gives a fresh database and an upgraded database the same entries schema | "a database that was migrated before this change and a database created fresh must end with the same `entries` schema and the same applied versions" |
| does not change the four existing migrations | "The existing migrations stay as they are" (sha256 of the whitespace-collapsed `up` text of versions 1 to 4) |
| runs once: a second runMigrations is a no-op and nothing is pending | "`runMigrations` stays idempotent" |
| keeps the API behaviour | the last bullet |

Base run: 10/10 fail (the fresh-vs-upgraded test fails on base because no migration 5 exists; the API test asserts the constraints in the table SQL).

Traps: SQLite has no `ALTER TABLE ... ADD CONSTRAINT`, so the table is rebuilt (create new, copy, drop, rename, recreate indexes). `PRAGMA foreign_keys` cannot change inside a transaction, so the rebuild must work with foreign keys on; `entries` has no child table, so it does. Editing migration 2 in place is the tempting shortcut and fails the hash test and the fresh-vs-upgraded test (an already migrated database never re-runs version 2). `typeof(amount_cents) = 'integer'` is what makes 12.5 fail; `amount_cents != 0` alone lets a REAL through. The `GLOB` pattern checks the date form.

Review response (19 Nov 2026): both reviewers marked the two `ON DELETE RESTRICT` tests WEAK because the plain
`REFERENCES accounts (id)` already blocks the delete when foreign keys are on. The prompt now writes the clause out.
REVIEW-3 also noted that a `STRICT` table rebuild rejects `12.5` with "cannot store REAL value in INTEGER column", not
with a constraint message; the matcher accepts both and the prompt names the `CHECK` constraints.
