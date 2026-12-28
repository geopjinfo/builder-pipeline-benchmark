# T31 hidden tests (hidden/transfers-under-load.test.ts)

The file starts worker threads, each with its own app on one database file (WAL, busy_timeout 5000), released at
once through a shared gate, and collects their replies.

| Test | Prompt sentence |
| --- | --- |
| never lets a strict account go below zero when many transfers race for the same funds | "the number that succeed is exactly the number the balance covers, every other request answers `insufficient_funds` (422), and the account never ends below zero. Every successful transfer still writes its two entries." (12 workers, 10 transfers of 50 each, balance 1000: exactly 20 succeed) |
| replays a transfer for a repeated Idempotency-Key and refuses the key with another body | "the same key with the same body replays the first reply ... the same key with another body answers `idempotency_mismatch` (422) with `details: { key }`" |
| creates one transfer when the same Idempotency-Key arrives from many workers at once | "exactly one transfer is created, every request answers 201 with that same transfer, one of them with `idempotency-replayed: false` and the others with `true`. No request answers 500." (10 workers) |

Base run: 3 of 3 fail. The race reproduced in six of six base runs (24 to 27 transfers created instead of 20).
The reference passed four of four runs.

## Predicted failure reason (D151)

Behaviour under load. The visible suite runs requests one after another on one thread, so neither the overdraft nor
the duplicate key can show there, and the agent's own tests are likely sequential too. The predicted misses: the
funds check stays before `transaction()` (the agent "adds a transaction" around the existing code, which already has
one), or the idempotent create copies `PaymentService.createIdempotent`, whose lookup sits outside the transaction,
so parallel requests with one key both find nothing and the second `save` hits the primary key (500). The hidden
tests use worker threads on a file database to make both races visible.

## Reference

`TransferService.create` reads the balance inside `transaction()` (BEGIN IMMEDIATE). `createIdempotent` wraps
lookup, create and save in one transaction; the route reads the header as the payments route does; `transfersRoute`
scopes the keys. `docs/ARCHITECTURE.md` names transfers in the request flow. Run time about 5 seconds.
