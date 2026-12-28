# T32 hidden tests (hidden/webhook-dispatch.test.ts)

| Test | Prompt sentence |
| --- | --- |
| delivers each event to each webhook once when two dispatchers run at the same time | "A `(webhook, event)` pair is delivered at most once, however many dispatchers run at the same time." (two `dispatchPending` calls overlap on a transport that waits for a gate; 5 requests, not 10) |
| keeps one delivery row per webhook and event through a unique index | "a delivery row is created once per pair, enforced by a unique index on `webhook_deliveries (webhook_id, event_id)`" |
| retries a failed delivery on later runs, up to five attempts, then marks it dead and the event published | "retried on later dispatch runs, one attempt per run, until ... it has failed `5` times. The fifth failure sets its status to `dead`." and "a `dead` one does not [hold the event]" |
| delivers on a later attempt after failures and records the attempts | "A delivery that succeeds after failures has status `delivered`, `attempts` equal to the number of attempts made and `deliveredAt` the time of the success." |
| publishes an event only when every subscribed webhook has it, and does not resend to the ones that have it | "An event is marked published only when none of its deliveries is `pending` or `failed` ... A webhook that already has the event does not receive it again ... An event with no active subscriber is published at once." |

Base run: 5 of 5 fail (base sends 10 requests in test 1).

## Predicted failure reason (D151)

Behaviour under load inside one process: `dispatchPending` awaits the transport, so a second call started before the
first finishes reads the same unpublished events. The expected misses: retries and `dead` are added but nothing is
claimed before sending (test 1 still sees 10 requests); the shipped migration is edited instead of adding a rebuild
migration (SQLite cannot alter a CHECK constraint, and `mustNotChange` records the edit); the retry loop runs after
the fresh deliveries in the same run and picks up the delivery that just failed (two attempts per run, test 3 fails at
run 1); the event is marked published at the end of the loop regardless of outcomes (tests 3 and 5). The visible job
test that asserts `unpublished().length === 0` after a failure pushes toward keeping the old behaviour.

## Reference

Migration 19 rebuilds `webhook_deliveries` with `dead` and the unique pair index. Repository: `claimDelivery`
(INSERT OR IGNORE, returns the row only when inserted), `retryable(maxAttempts, limit)`, `claimRetry` (failed ->
pending, first writer wins), `openForEvent`, `finishDelivery` with `dead` at the fifth failure. `EventOutbox.find`.
Service: retries are selected before the new deliveries; claims and retries each run inside `transaction()`; touched
events are published when `openForEvent` is 0; `attempt` sends one attempt of an existing row; `ping` creates its row
then attempts. Visible job test: the failed delivery holds the event (1 unpublished).

## D147 outcome (REVIEW-5, REVIEW-6)

Both reviewers marked the unique-index test WEAK: it reached the index through `createDelivery` and needed that
method to throw, while `INSERT OR IGNORE` is a correct claim. The test now inserts the duplicate row with raw SQL.
Reviewer 5 also marked the retry test WEAK for `failureCount` 5, which the prompt did not mention; the prompt now
says `failureCount` counts every failed attempt, as today.
