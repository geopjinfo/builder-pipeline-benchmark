An invoice must become `paid` only through payments. Today `POST /invoices/:id/pay` marks an invoice paid with no money behind it, and pending payments are not counted: two payments for the full amount can both be created against one invoice, and the balance shows the invoice as fully open while a payment for it is in flight. Make payments the only path to `paid`, and make pending payments count.

Behaviour:

- Remove `POST /invoices/:id/pay` everywhere it exists: the route (it answers 404 like any unknown route), the OpenAPI document, the typed client (`client.invoices.pay`), the CLI verb `invoices pay`, and the verb list in `docs/CONVENTIONS.md` section 2. `paid` is no longer a transition of the invoice service: asking for it is `invalid_transition`. The only way to `paid` is a settlement that covers the total, as `POST /payments/:id/settle` already does; `paidAt` is the time of that settlement.
- A pending payment is reserved against the invoice. `GET /invoices/:id/balance` gains `pendingCents` (the sum of pending payments), and `outstandingCents` becomes `totalCents - paidCents - pendingCents`. The fields keep their order: `invoiceId`, `currency`, `status`, `totalCents`, `paidCents`, `pendingCents`, `outstandingCents`.
- Creating a payment, alone or in a batch, is refused with `amount_exceeds_balance` when its amount is more than that outstanding amount; `details.remainingCents` is the outstanding amount after pending payments. A payment for exactly the outstanding amount is accepted.
- A payment that fails (`POST /payments/:id/fail`) frees its amount: the balance drops it from `pendingCents` and a new payment can use the amount.
- An invoice with a pending or a settled payment cannot be voided: `POST /invoices/:id/void` answers 409 with the `conflict` code and `details: { pendingPayments, settledPayments }` (counts). Once every payment has failed, the void goes through.

Three existing tests assume that pending payments are free (the invoice lifecycle tests and the sample invoice total in `test/helpers.ts`, which several payment tests build on); update them. Keep the rest passing and add tests.
