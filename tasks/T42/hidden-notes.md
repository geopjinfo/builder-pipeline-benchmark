# T42 hidden tests (hidden/compliance.test.ts)

Shape: compliance audit with no locations (D160, T37 shape per D163(d)): four findings, thirteen services across
thirteen modules, each finding checked per resource kind. Seams: X3 (audit off on six modules, events off on ten,
`payment.settle` without `invoice.paid`), X2 (generic `conflict` instead of `duplicate_name` / `has_dependents`),
X5 (transfers ignore `Idempotency-Key`), X8 (`POST /invoices/:id/pay` with no payment behind it).

| Test | Prompt sentence |
| --- | --- |
| A `<entity>`: create, update and delete are audited and published (10 tests: category, counterparty, tag, attachment, note, budget, entry, exchange-rate, statement, webhook) | finding 1, "for every resource kind ... exactly one audit row ... and exactly one event", payloads and request ids |
| A [keeps] the modules that already follow the rule still do (account, invoice, reconciliation, recurring-rule, transfer: actions, events, request id and actor only) | "keep every reply that is not part of a finding exactly as it is today" |
| A a batch records one audit row and one event per row of the batch, inside one request | finding 1, "a batch leaves one audit row and one event per row of the batch" |
| A a transition publishes `<entity>.<status>` and is audited: closing a statement | finding 1, "closing a statement is audited but publishes nothing" |
| A a settlement that completes an invoice records and publishes invoice.paid; a partial one leaves the invoice alone | finding 1, last sentence |
| P refuses to mark an invoice paid while settled payments do not cover its total | finding 2 |
| C answers duplicate_name with the name when a name or number is taken (categories, counterparties, tags, invoice numbers, rename) | finding 3, "on create and on rename alike" |
| C answers has_dependents with the counts when referenced rows block a delete (category, counterparty, invoice) | finding 3, "the counts of the referencing rows in details" |
| I replays the first reply for the same key and body and moves the money once | finding 4 |
| I refuses the same key with another body, and scopes keys per route | finding 4, "a key used on the payments route is free on the transfers route" |

Base run: 18 of 19 fail; the `[keeps]` test passes on base and on the reference. The compliant set is checked
loosely on purpose: a transfer writes its created row before it links its entries, so a strict `after` comparison
would demand a change of a module the findings do not name.

The `duplicate_name` details carry `{ name }` only: `DuplicateNameError` in `src/shared/errors.ts` is frozen
(mustNotChange) and the test asks for what the catalogue gives, not for a `resource` field.

Two visible tests pin the old state and are named in `referenceFiles` (D163(d)):
`test/integration/invoice-lifecycle.test.ts` (invoice audit trail without `invoice.paid`) and
`test/modules/webhooks.test.ts` (dispatch counts that assume `webhook.created` publishes nothing). Their fixes are
in the reference patch.

## Reference (reference.patch, 16 files, +106/-21)

- Audit and publish added to categories, counterparties, tags, attachments and notes; publish added after the
  existing audit rows in budgets, entries, exchange-rates, statements (including `statement.closed`) and webhooks.
- Invoices: `DuplicateNameError` on number, `HasDependentsError` on delete, pay guard on
  `payments.sumForInvoice(id, 'settled') < totalCents` (InvalidTransitionError). Payments: a settlement that
  completes the invoice audits and publishes `invoice.paid`.
- Transfers: `createIdempotent` over the core idempotency store with route scope `POST /transfers`; the route reads
  the header with the same zod schema as payments and sets `idempotency-replayed`.
- No document changes: CONVENTIONS §3 and §5 and ERROR_CODES already state every rule.

## Predicted failure reason (D151)

See `predictedFailure` in scope.json.

## Blind reviews 7 and 8 (24 Nov)

Review 7: the first-reply `idempotency-replayed: false` header is a payments route detail the conventions do not
state; that one assertion is dropped. Review 8: no finding.
