# T8 hidden tests (hidden/account-name-case.test.ts)

| Test | Prompt sentence |
| --- | --- |
| answers 409 when POST uses an existing name in a different letter case | "`POST /accounts` with a name that another account already uses, in any letter case, answers 409" |
| returns the conflict message shape with the requested name on a case-insensitive POST conflict | "with the existing conflict error: `code` is `conflict` and `message` is `An account named \"<name>\" already exists`, where `<name>` is the trimmed name from the request" |
| ignores surrounding whitespace and letter case together on POST | "Surrounding whitespace is already trimmed by the request schema and does not count either. `Checking`, `checking`, `CHECKING` and ` checking ` are the same name." |
| does not create a second account when POST conflicts on letter case | "No account is created." |
| answers 409 when PATCH renames to another account name in a different letter case | "`PATCH /accounts/:id` with a name that another account already uses, in any letter case, answers 409 with the same error shape" |
| leaves the account unchanged after a PATCH conflict on letter case | "and the account is not changed." |
| [keeps] allows PATCH that only changes the letter case of the account own name | "`PATCH /accounts/:id` that only changes the letter case of the account's own name ... is allowed and stores the new spelling." |
| [keeps] still answers 409 for an exact duplicate name and 201 for a different name | "account names are meant to be unique" (existing exact-match behaviour unchanged) |
| finds an account by name regardless of letter case in the database query | "The comparison is done in the database query, not in JavaScript ... `AccountRepository.findByName` finds an account regardless of letter case." |
| refuses two account rows whose names differ only in letter case | "the database itself refuses two account rows whose names differ only in letter case, so the rule holds when requests run at the same time. Add a migration if the schema needs one." |

Base run: 8/10 fail; the 2 `[keeps]` tests pass on base and on the reference.

Notes: the reference adds migration 5 (`accounts_name_nocase`), which rebuilds `accounts_name_idx` as a unique index on `name COLLATE NOCASE`, changes `findByName` to `WHERE name = ? COLLATE NOCASE`, adds `Repositories.transaction` and wraps the check and write of POST and PATCH in it. SQLite `NOCASE` folds ASCII letters only; the prompt uses only ASCII examples. The migration fails on a database that already holds case-duplicate names; the test bed has none.
