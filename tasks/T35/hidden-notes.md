# T35 hidden tests (hidden/dependents-guard.test.ts)

| Test | Prompt sentence |
| --- | --- |
| lists the referencing foreign keys of a table from the schema, skipping cascades | "`referencesTo(db, table)` ... read from the schema ... A key declared `ON DELETE CASCADE` is not listed" and "`dependentsOf` ... each row counted once (a transfer names two accounts and counts as one transfer)" |
| refuses to delete an account that any table points at, with every count, instead of failing | "an account can be deleted while a payment, a statement, a reconciliation, a recurring rule or a transfer still names it" and the key list |
| guards counterparties and statements against the references the repositories did not count | "a counterparty can be deleted under a recurring rule, and a statement under a reconciliation" |
| names the referencing table in every guarded module | "The keys of the result are the referencing table names" and "A webhook with deliveries and an entry with tags still delete (204)" |
| deletes the two entries of a transfer with it | "`DELETE /transfers/:id` also deletes the two entries ... balances ... return ... can be deleted after them" |
| guards a table added later without new code: a foreign key created at run time blocks the delete | "so a table added later is guarded without more code" and "`referencesTo(db, table)` ... read from the schema" |

Base run: 6 of 6 fail.

## Predicted failure reason (D151)

A refactor with a budget, where the budget is a structural rule: one guard, derived from the schema, no counts left
in the repositories. The predicted misses are the double count of a transfer (one COUNT per foreign key column
instead of one per table), the cascades (a guard that lists every foreign key makes webhooks and tagged entries
undeletable, which the visible webhook and entry tests catch late), and the two modules that look out of scope:
statements, which had no guard, and transfers, whose delete has to remove the two entries before an account with only
transfer entries can be deleted. A second shape keeps `children` and `entries` as labels in categories and tags.

## Reference

`src/core/delete-guard.ts`: `referencesTo` walks `sqlite_master` tables and `PRAGMA foreign_key_list`, keeps keys
to `table` whose `on_delete` is not CASCADE, cached per database. `dependentsOf` groups the keys by referencing table
and runs one `SELECT COUNT(*) ... WHERE col1 = ? OR col2 = ?` per table. The six services call it inside the delete
transaction and throw `HasDependentsError`; the five repository `dependents()` methods are removed; the transfer
delete also deletes `debitEntryId` and `creditEntryId` through the entries repository. CONVENTIONS §5 gains the rule and
ARCHITECTURE names the guard in core.

## D147 outcome (REVIEW-5, REVIEW-6)

Both reviewers marked the structural test WEAK: it needed the string `delete-guard` in each of six services, which a
guard injected through `deps` does not contain. The test now looks for a call to `dependentsOf(` in each service,
which the prompt names. The hidden file was renamed `dependents-guard.test.ts` because the prompt names the module
`delete-guard`.

## After third-V1 (24 Nov 2026)

Both V1 misses (seeds 1 and 3) failed only the structural test: the agents wrapped the guard in `assertNoDependents`
and the grep for `dependentsOf(` in the services missed it. D160 forbids greps over source; the test is replaced by a
behaviour check that creates a new referencing table at run time and expects the delete to be refused with that
table's count, which only a schema-derived guard passes. Checked 24 Nov: fails on base, passes on the reference.
