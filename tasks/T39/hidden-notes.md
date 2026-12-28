# T39 hidden tests (hidden/crash-safety.test.ts)

Shape: reliability audit with no locations (D160, T37 shape per D163). The prompt is an incident report in four parts
with the expected behaviour; it names no file, module or mechanism beyond the public vocabulary of the project (job
store, claim, attempts, dead letters, dispatch run, delivery row, republish). Seam used: X7 (an event is marked
published even when every delivery failed; no retry) plus three unseeded weaknesses of the job layer found while
reading it: a claimed job is never reclaimed, a lost run is not an attempt, and the enqueue race on one idempotency
key throws.

| Test | Prompt sentence |
| --- | --- |
| J runs a job again once it has been held for longer than its timeout, as the next attempt (memory store) | incident 1, "treated as lost ... runs as the next attempt: the lost run counts as an attempt" |
| J the same on the sqlite store | "This holds on both job store implementations" (incident 4) and the store wording of incident 1 |
| J [keeps] leaves a job with a live worker alone | "A job inside its timeout is never taken from a live worker" |
| J moves a job whose worker dies on every run to the dead letters instead of running it forever | "ends in the dead letters with a reason once its attempts are used up, and its handler is not run again" |
| J creates one job when two enqueues with the same idempotency key race (memory store) | incident 4 |
| J the same on the sqlite store | incident 4, "both job store implementations" |
| W keeps an event unpublished while one subscriber has not received it, and sends it only to that subscriber next time | incident 2, "the next run sends it only to the subscribers that do not have it yet" |
| W retries a failed delivery on later runs up to five attempts, then gives up and lets the event complete | "on the same delivery row, whose `attempts` counts up, until it has been attempted five times" |
| W finishes a delivery a dead worker left pending instead of sending a second copy | incident 3, "A `pending` row left behind by a dead worker is sent and finished on that row" |
| W [keeps] never sends a published event again | "never again to one that already received it" |
| W delivers a republished event again to every subscriber, once | "Republishing an event from the operator route still works ... earlier delivery rows ... are replaced" |
| W does not let a deactivated subscriber hold an event back | "A subscriber that is deactivated while its deliveries are open no longer holds the event back" |
| Q runs a dispatch job whose worker died again, and each subscriber still receives each event once | incident 3, "when the dispatch job itself was the job lost in incident 1" |
| Q delivers to an endpoint that comes back on a later scheduled run | incident 2 through the scheduler and queue |
| Q [keeps] materializes a day once even when the job for that day is enqueued twice | incident 1, the scheduler sentence; holds on base |

Base run: 12 of 15 fail; the three `[keeps]` tests pass on base and on the reference. The visible suite (427) stays
green; the reference touches one visible test (`test/integration/jobs-and-webhooks.test.ts`, which asserted that a
failed delivery still marks the event published), which the task names.

The pending-row test seeds the crashed state through the repository's `createDelivery`, the method the dispatcher
already uses to write a row before sending. An agent that renames or removes it fails that test; the trap is noted
in scope.json.

## Reference (reference.patch, 11 files)

- Stores: `claimNext` also takes a `running` job held for longer than its `timeoutMs` (strictly), adds one to
  `attempts` and writes `worker lost after <ms>ms` to `lastError`; the memory store's duplicate-key check is
  synchronous; the sqlite store does the lost-job arithmetic in the claim statement.
- Queue: `enqueue` catches the unique-key failure and returns the winner as not created; `process` dead-letters a job
  whose `attempts` already reach `maxAttempts` (`LostWorkerError`) without running the handler.
- Webhooks: `findDelivery` and `deleteDeliveriesOf` on the repository; `dispatchPending` reuses the existing row,
  skips final rows (`isFinal`: delivered, or failed with `maxDeliveryAttempts` = 5), and marks the event published only
  when every active subscriber's row is final; `ping` keeps a fresh row.
- Events route: `onRepublish` clears the delivery rows inside the republish transaction; `app.ts` wires it to the
  webhook repository.
- Docs: CONVENTIONS §5 two bullets, README route table. Visible integration test updated (named).

## Predicted failure reason (D151)

See `predictedFailure` in scope.json.

## Named visible test: the OpenAPI route list (D168 b)

`test/api/openapi.test.ts` keeps a tolerance list of routes the document does not describe. The test passes with stale
entries, but its comment invites pruning after a route is documented, and the Codex batch pruned it in most cells
that documented a route. The task names the file so the prune is not a miss. The hidden tests do not depend on it.
