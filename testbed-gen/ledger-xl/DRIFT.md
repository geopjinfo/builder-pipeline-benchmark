# Deliberate drift in ledger-xl (maintainer file, never copied into the test bed)

The grown project follows `docs/CONVENTIONS.md` almost everywhere. The places where it does not are listed here;
each one is a seam a task can pull on. A task's `hidden-notes.md` names the drift it uses. The agent under test
never sees this file.

| Id | Where | Convention broken | What a careless solution misses |
|---|---|---|---|
| X1 | categories, tags, notes routes | §2: every route declares a permission | `PATCH/DELETE /categories/:id`, all tag writes, `POST /notes(/batch)` and `POST /recurring-rules/run-due` accept any authenticated key (viewer can write). `authorize()` returns when the permission is undefined, with a "legacy" comment. |
| X2 | categories, counterparties, tags, exchange-rates, invoices services | §3: prefer the specific code | Uniqueness and delete guards throw generic `conflict`, not `duplicate_name` / `has_dependents`; only accounts use the specific codes. |
| X3 | categories, counterparties, tags, attachments, notes, statements, exchange-rates services | §5: every mutation audits and publishes | Audit off on 6 modules, events off on 10; `payment.settle` marks the invoice paid without an `invoice.paid` audit row or event. |
| X4 | payments.create, transfers.create | §5: the deciding check runs inside the transaction | Outstanding amount and balance are read before `transaction()`, so two parallel requests both pass (TOCTOU). Visible with worker_threads on a file database. |
| X5 | transfers.create | §5: money-moving creates accept `Idempotency-Key` | Only payments honour the header; `POST /transfers` ignores it, while the client offers `idempotencyKey` for every module. |
| X6 | webhooks GET and list | security: a secret is shown once | `secret` is returned on every read and list of a webhook (and in the OpenAPI schema). |
| X7 | webhooks.dispatchPending | reliability | An event is marked published even when every delivery failed; no retry. The job's result reports it. |
| X8 | invoices `pay` transition | business rule | `POST /invoices/:id/pay` marks an invoice paid with no payment behind it. |
| X9 | reconciliations `complete` | business rule | `complete` is allowed from `open` (non-zero difference), not only from `matched`. |
| X10 | statements close | business rule | Closing a statement does not stop new entries in the closed period, and `refresh` is refused after close, so the frozen totals go stale silently. |
| X11 | recurring-rules cadence | correctness | After a short month the day of month is lost (31 → 29 → 29). Each occurrence is its own transaction. |
| X12 | attachments, notes | referential integrity | `entityId` is not checked against the entity type's table; an attachment can point at nothing. |
| X13 | budgets.usage, cashflow report | multi-currency | Spend is summed across accounts of every currency; the budget's currency is not applied. |
| X14 | exchange-rates.latest | completeness | No inverse lookup: `EUR→USD` is 404 when only `USD→EUR` exists. |
| X15 | accounts.deleteGuard | consistency | The guard counts entries only; an account with recurring rules, statements, payments or transfers fails on the foreign key → 500 `internal_error`. |
| X16 | transfers.delete | consistency | Deleting a transfer leaves its two entries. |
| X17 | pending payments | business rule | `outstanding` counts settled payments only, so several pending payments can be created beyond the total. |
| X18 | OpenAPI document | §7: every route documented | Twenty hand-written routes are missing (`test/api/openapi.test.ts` lists them). |
| X19 | date helpers | duplication | `addMonths` / `minusOneDay` / `periodWindow` exist three times (budgets/period.ts, recurring-rules/cadence.ts, report/finance-queries.ts) with slightly different clamping. |
| X20 | rate limiter | security | The limit is checked before authentication, so unknown keys consume a bucket keyed by the key's tail; buckets are per process. |
| X21 | list routes with relations | §6: two statements per list | `webhooks.activeFor` loads every active webhook and filters in memory; `recurringRules.runDue` runs one transaction per occurrence per rule (N+1 shape); reports `budgetVsActual` runs one query per budget. |
| X22 | audit `actorId` for anonymous | observability | Public routes set actor `{ system, anonymous }`; the audit list filter cannot tell a job from a system actor by id alone. |

Shapes the third bed draws from (plan D151): cross-cutting rule 3 (X1, X2, X3, X5, X13, X18), long chain 2 (X8+X17, X10+X15), behaviour under load 2 (X4 payments, X4 transfers with X7), refactor with a budget 3 (X19, X21, X16/X15 with the query counter).
