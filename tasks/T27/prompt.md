Four modules still answer the generic `conflict` code where the error catalogue has a specific one. `docs/CONVENTIONS.md` section 3 and `docs/ERROR_CODES.md` say: a taken name is `duplicate_name`, a delete blocked by referencing rows is `has_dependents`, and `conflict` is only for cases the table does not name. The accounts module follows the rule. Categories, counterparties, tags and invoices do not. Clients that handle `duplicate_name` and `has_dependents` miss these cases. Make the four modules follow the rule, and make the error details match the documented shape everywhere.

Behaviour:

- A create or an update that would reuse a taken name answers 409 with code `duplicate_name` in categories, counterparties and tags. In invoices the unique field is `number`, and a reused number answers `duplicate_name` too. An update that keeps the row's own name is not a duplicate.
- `details` of `duplicate_name` is `{ resource, name }`, as `docs/ERROR_CODES.md` documents. `resource` is the entity type as the audit log names it (`account`, `category`, `counterparty`, `tag`, `invoice`). `name` is the value that was taken, so for an invoice it is the number. This shape applies to every module that answers `duplicate_name`, including accounts, which today sends `{ name }` only.
- A batch create that contains a taken name answers `duplicate_name` and creates nothing.
- A delete blocked by referencing rows answers 409 with code `has_dependents` in categories, counterparties, tags and invoices. `details` holds the counts the module's repository already computes (`{ <label>: count }`, one label per referencing table).
- Conflicts that have no specific code in the catalogue keep the `conflict` code. Do not add codes to the catalogue.
- Build these refusals from the error classes in `src/shared/errors.ts`, not from `ConflictError` with a message. The service files under `src/modules/` must not construct a `ConflictError` for a taken name or for a blocked delete.

Keep the existing tests passing and add tests.
