# T43 hidden tests (hidden/ledger-integrity.test.ts)

Shape: integrity audit with no locations (D160, T37 shape per D163(d)): four findings across seven modules
(reconciliations, payments, invoices, transfers, accounts, attachments, notes) plus a core migration. Seams: X9
(`complete` allowed from `open`), X17 (`outstanding` counts settled payments only), X16 (deleting a transfer leaves
its entries), X15 (the account delete guard counts entries only, other references end in a 500), X12 (attachment and
note `entityId` never checked). The prereg slot said "reconciliation state machine (X9 X17)"; the task is widened to
four findings so that it meets the D163(d) site rule.

| Test | Prompt sentence |
| --- | --- |
| R refuses to complete a reconciliation whose difference is not zero | finding 1, "only a matched reconciliation can be completed" |
| R shows the ledger as it is now while the reconciliation is not completed (entry created, entry moved by date, entry after the date, transfer out) | finding 1, "follow every entry ... created, changed, moved ... or written by a transfer"; "alone or in a list" |
| R freezes a completed reconciliation | finding 1, "A completed reconciliation is frozen" |
| R [keeps] an open reconciliation can still be edited, refreshed and deleted | finding 1, last sentence |
| P refuses pending payments that together exceed the total, and says how much is left | finding 2, `remainingCents` |
| P reports pending money on the balance | finding 2, the balance shape |
| P frees the amount when a pending payment fails or is deleted | finding 2 |
| P refuses to delete a settled payment | finding 2, last sentence |
| P [keeps] a payment that fits is accepted and settles as before | "keep everything the findings do not name" |
| M deleting a transfer takes its two entries off the books | finding 3 |
| M deleting a transfer whose source would go negative without it is still a delete of both entries | finding 3 (the delete must not run the create-time funds check) |
| M refuses to delete an account that other rows point at, with one count per kind (all six keys at once) | finding 3, the six keys |
| M refuses to delete an account referenced by rows that are not entries, without a server error (one kind at a time) | finding 3, "instead of a refusal" |
| M [keeps] an account nothing points at is deleted, and one with entries is refused with the count | finding 3, last sentence |
| T refuses an attachment or a note whose target does not exist, naming the field (every type of both) | finding 4 |
| T [keeps] accepts an attachment or a note for every target kind that exists | finding 4, "accepted as today" |
| T a batch with one dangling target writes nothing | finding 4, last sentence |

Base run: 13 of 17 fail; the four `[keeps]` tests pass on base and on the reference. Visible suite 427/427 on the
reference after the twelve named test files are updated.

Twelve visible tests pin the old state and are named in `referenceFiles` (D163(d)): the CLI and client tests that
create attachments and notes against a fake id, the client payments batch and three payments route tests that create
two 2,500 pending payments on a 2,500 invoice, the client and route tests that complete an open reconciliation, the
invoice balance shape, and the integration test that asserts two pending payments beyond the total. `test/helpers.ts`
is named too: `sampleAttachment` and `sampleNote` point at a missing row, so `createAttachment` and `createNote` now
create the target first.

## Reference (reference.patch, 24 files)

- Reconciliations: `complete` only from `matched`; update, delete refused when completed (`InvalidTransitionError`
  to `updated` / `deleted`). `src/core/reconciliation-sync.ts`, migration 103: three SQLite triggers on entries
  (insert, update, delete) recompute actual, difference and status of every non-completed reconciliation of the
  account whose date covers the entry. One choke point covers every writer.
- Payments: the create check subtracts pending payments too; delete of a settled payment is `invalid_transition`.
  Invoices: `balance` adds `pendingCents` and subtracts it from `outstandingCents`.
- Transfers: `delete` removes the debit and credit entries inside the transaction.
- Accounts: `dependents` counts six referencing tables (transfers on both sides).
- Attachments, notes: `assertTargetExists` maps the entity type to its repository and throws `ValidationError` on
  `entityId`.
- README balance row; CONVENTIONS §5 three bullets.

## Predicted failure reason (D151)

See `predictedFailure` in scope.json.

## Named visible test: the OpenAPI route list (D168 b)

`test/api/openapi.test.ts` keeps a tolerance list of routes the document does not describe. The test passes with stale
entries, but its comment invites pruning after a route is documented, and the Codex batch pruned it in most cells
that documented a route. The task names the file so the prune is not a miss. The hidden tests do not depend on it.
