# T28 hidden tests (hidden/audit-and-events.test.ts)

| Test | Prompt sentence |
| --- | --- |
| records <entity>.created with the row as after, and publishes it, in every module | "`<entity>.created` with the created row as `after`" and "The event payload is the row" (ten modules, one loop) |
| records <entity>.updated with before and after, and publishes the row after the change, in every module | "`<entity>.updated` with the row before the change as `before` and the row after it as `after`" and "the request id of the request" |
| records <entity>.deleted with before, and publishes { id }, in every module | "`<entity>.deleted` with the deleted row as `before`" and "`{ id }` for deleted" |
| records one created row and one event per item of a batch, inside the same request | "A batch create records one audit row and publishes one event per created row." |
| records tag.attached and tag.detached on the tag, with the pair as after and before | "Attaching a tag to an entry records `tag.attached` ... detaching records `tag.detached` ..." |
| publishes <entity>.<status> when a statement is closed | "Closing a statement publishes `statement.closed`" |
| records invoice.paid and publishes it only when a settled payment completes the invoice | "When a settled payment completes an invoice ... A settlement that leaves a balance records nothing on the invoice." |
| every business module service records audit rows and publishes events | "Make every module follow the rule." and "API keys are not business entities" (structural: each `src/modules/*/service.ts` except api-keys calls both) |

Base run: 8 of 8 fail. The partial-settlement check sits inside the invoice.paid test because alone it passes on
base.

## Predicted failure reason (D151)

The task names ten modules and three verbs, so the natural plan is a loop over create, update and delete. The misses
the hidden tests look for sit outside that loop: tag attach and detach have no row of their own (tests 5), the
statement close already records audit and only lacks the event (test 6), and `invoice.paid` has to be written in
the payments service inside the settle transaction, with the invoice before and after and the settle request id
(test 7). A second predicted failure: the two visible webhook tests count events across the dispatch; with webhook
and counterparty creation now publishing, the counts change, and an agent under time pressure may change the
production code to keep the old counts (skip events for webhooks) rather than update the tests. The structural test
(8) catches a module left silent.

## Reference

Audit and event lines in create, update and delete of the ten services, following the accounts template; the class
comments say so. Tags: `attach` and `detach` record and publish the pair inside the transaction. Statements:
`statement.${to}` event. Payments: `settle` keeps the paid invoice, records `invoice.paid` and publishes it. Visible
tests: the invoice trail gains `invoice.paid`; the webhook dispatch counts become 3 and 2 events.

## D147 outcome (REVIEW-5, REVIEW-6)

Reviewer 6 marked two tests WEAK: the `statement.closed` payload and the substring check for `audit.record(` and
`events.publish(` in every service. The prompt now states both (payload is the closed statement; each service calls
the two methods itself, no helper). Reviewer 5 marked none.
