Bug in the accounts API (`src/api`): account names are meant to be unique, but the check compares names with an exact match. `POST /accounts` with `{"name":"checking"}` when an account named `Checking` exists answers 201 and creates a second account. `PATCH /accounts/:id` has the same problem when it renames an account. The uniqueness check also runs outside any transaction, so two requests that arrive at the same time can both pass it.

Fix it so that:

- An account name is unique regardless of letter case. Surrounding whitespace is already trimmed by the request schema and does not count either. `Checking`, `checking`, `CHECKING` and ` checking ` are the same name.
- `POST /accounts` with a name that another account already uses, in any letter case, answers 409 with the existing conflict error: `code` is `conflict` and `message` is `An account named "<name>" already exists`, where `<name>` is the trimmed name from the request. No account is created.
- `PATCH /accounts/:id` with a name that another account already uses, in any letter case, answers 409 with the same error shape, and the account is not changed.
- `PATCH /accounts/:id` that only changes the letter case of the account's own name (for example `Checking` to `CHECKING`) is allowed and stores the new spelling.
- The comparison is done in the database query, not in JavaScript, and the database itself refuses two account rows whose names differ only in letter case, so the rule holds when requests run at the same time. `AccountRepository.findByName` finds an account regardless of letter case. Add a migration if the schema needs one.
- `GET /accounts` and its `?type=` filter are not part of this change.

Add tests.
