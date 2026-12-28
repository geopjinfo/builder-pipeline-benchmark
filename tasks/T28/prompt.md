`docs/CONVENTIONS.md` section 5 says that every mutation of a business entity records an audit row with `before` and `after` and publishes a domain event named `<entity>.<verb>`, and that a transition publishes `<entity>.<status>`. Accounts, invoices, payments, reconciliations, recurring rules and transfers follow the rule. Ten modules do not, in part or in full, and one state change happens with no trace at all. Support cannot answer "who changed this" for those rows, and webhook subscribers never hear about them. Make every module follow the rule.

Behaviour:

- Create, update and delete in categories, counterparties, tags, notes, attachments, budgets, entries, exchange rates, statements and webhooks record an audit row and publish an event, the way accounts does: `<entity>.created` with the created row as `after`; `<entity>.updated` with the row before the change as `before` and the row after it as `after`; `<entity>.deleted` with the deleted row as `before`. The event payload is the row for created and updated and `{ id }` for deleted. The entity type is the one the audit log already uses (`category`, `counterparty`, `tag`, `note`, `attachment`, `budget`, `entry`, `exchange-rate`, `statement`, `webhook`). Audit rows carry the actor and the request id of the request that made the change, as they do today where they exist.
- A batch create records one audit row and publishes one event per created row.
- Attaching a tag to an entry records `tag.attached` on the tag with `{ tagId, entryId }` as `after`; detaching records `tag.detached` with the same pair as `before`. Both publish an event of the same name with the pair as payload.
- Closing a statement publishes `statement.closed` with the closed statement as payload, as the other transitions do, beside the audit row it already records.
- Each service calls `deps.audit.record` and `deps.events.publish` itself, as accounts does today; no helper wraps them.
- When a settled payment completes an invoice, the invoice becomes `paid` with an audit row `invoice.paid` (the invoice before as `before`, after as `after`, the request id of the settle request) and an event `invoice.paid` with the paid invoice as payload. A settlement that leaves a balance records nothing on the invoice.
- API keys are not business entities and stay as they are. Everything is written inside the transaction of the mutation.

Three existing tests assert the old counts (the invoice audit trail and two webhook dispatch counts); update them. Keep the rest passing and add tests.
