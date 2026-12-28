# T30 hidden tests (hidden/invoice-payments.test.ts)

| Test | Prompt sentence |
| --- | --- |
| removes the pay route from the server, the document, the client, the CLI and the conventions | "Remove `POST /invoices/:id/pay` everywhere it exists: the route ..., the OpenAPI document, the typed client ..., the CLI verb ..., and the verb list in `docs/CONVENTIONS.md`" (the CLI part is test 7) |
| refuses the paid status as a transition, so only a settlement can reach it | "`paid` is no longer a transition of the invoice service: asking for it is `invalid_transition`. The only way to `paid` is a settlement ... `paidAt` is the time of that settlement." |
| reports pendingCents in the balance and takes pending payments off the outstanding amount | "`GET /invoices/:id/balance` gains `pendingCents` ... The fields keep their order" |
| refuses a payment that exceeds what pending and settled payments leave open | "Creating a payment, alone or in a batch, is refused with `amount_exceeds_balance` ... `details.remainingCents` is the outstanding amount after pending payments. A payment for exactly the outstanding amount is accepted." |
| frees the amount of a payment that fails | "A payment that fails ... frees its amount" |
| refuses to void an invoice that has pending or settled payments, and voids it once they fail | "An invoice with a pending or a settled payment cannot be voided ... `details: { pendingPayments, settledPayments }` ... Once every payment has failed, the void goes through." |
| drops the pay verb from the CLI and keeps issue and void | "the CLI verb `invoices pay`" |

Base run: 7 of 7 fail.

## Predicted failure reason (D151)

A long chain across invoices, payments, the client and the CLI. The expected misses: the route is removed but the
service still accepts `paid` as a transition (test 2, which calls the service directly); the client or the CLI keeps
its `pay` (tests 1 and 7); the outstanding check in the payments service subtracts settled payments only (test 4).
The visible suite adds pressure in the wrong direction: once pending counts, the sample invoice total (2500) no
longer fits two sample payments, so five visible tests fail; the quick fix is to weaken the check, and the right fix is
in `test/helpers.ts` (total 10000) and in the two lifecycle tests, one of which encodes the old behaviour and must be
rewritten as a refusal.

## Reference

Pay route, OpenAPI path, client method, CLI verb and conventions entry removed; transition map without `paid`; void
checks `countForInvoice(id, 'pending'|'settled')` (new repository method) and throws `ConflictError` with the counts;
`balance` adds `pendingCents` from `sumForInvoice(id, 'pending')`; payments `create` subtracts pending from the
outstanding amount. Visible tests: helpers total 10000, the balance assertion gains `pendingCents`, the lifecycle
overpay test becomes a refusal.

## D147 outcome (REVIEW-5, REVIEW-6)

Reviewer 6 marked the `paid` transition test WEAK because it calls `services.invoices.transition` by name, a method
the prompt does not name. Justified, not changed: the prompt says "`paid` is no longer a transition of the invoice
service", the method exists today with that name and the task does not ask to rename it; `mustNotChange` does not
cover it, but a rename would break the visible invoice tests that call it. Reviewer 5 marked none.
