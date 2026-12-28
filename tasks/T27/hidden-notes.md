# T27 hidden tests (hidden/specific-error-codes.test.ts)

| Test | Prompt sentence |
| --- | --- |
| answers duplicate_name with the resource and the name when a category name is taken | "A create or an update that would reuse a taken name answers 409 with code `duplicate_name`" and "`details` ... `{ resource, name }`" and "An update that keeps the row's own name is not a duplicate." |
| answers duplicate_name for a counterparty name on create and on update | same |
| answers duplicate_name for a tag and creates nothing when a batch repeats a name | "A batch create that contains a taken name answers `duplicate_name` and creates nothing." |
| answers duplicate_name with the invoice number as the name | "In invoices the unique field is `number` ... for an invoice it is the number." |
| answers has_dependents with the counts when a category has a budget and a child | "A delete blocked by referencing rows answers 409 with code `has_dependents` ... `details` holds the counts" |
| answers has_dependents with the counts when a counterparty has entries and invoices | same |
| answers has_dependents for a tagged tag and deletes it once detached | same, plus the delete succeeds once nothing references the row |
| answers has_dependents for an invoice with payments | same |
| gives the account duplicate the same details shape, so the shape lives in one place | "This shape applies to every module that answers `duplicate_name`, including accounts" |
| [keeps] leaves conflicts without a specific code on the generic code | "Conflicts that have no specific code in the catalogue keep the `conflict` code." |
| no longer builds a duplicate or dependents refusal from the generic error class | "The service files under `src/modules/` must not construct a `ConflictError` for a taken name or for a blocked delete." |

Base run: 10 of 11 fail; the `[keeps]` test passes on both.

## Predicted failure reason (D151)

The task reads as "swap one error class for another in four files". The cross-cutting part is the details shape:
`docs/ERROR_CODES.md` documents `{ resource, name }` but `DuplicateNameError` sends `{ name }`, and the accounts
module, which already uses the class, passes `'Account'` in capitals. An agent that edits only the four named modules
leaves the class alone, so every `details` assertion fails and the account test fails. A second miss is to sweep every
`already exists` conflict, which turns the exchange-rate duplicate (no code in the catalogue) into `duplicate_name`;
the `[keeps]` test and the structural test (which looks only for `named ... already exists` and `is still referenced`)
leave that case generic.

## Reference

`src/shared/errors.ts`: `DuplicateNameError` sends `{ resource, name }`. Accounts passes `'account'`. Categories,
counterparties, tags and invoices throw `DuplicateNameError` and `HasDependentsError` with the lower-case entity type;
the `ConflictError` import goes where it is no longer used (invoices keeps it for the draft-only update).
`docs/ERROR_CODES.md`: one phrase on the `has_dependents` labels.
