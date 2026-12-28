# T38 hidden tests (hidden/api-surface.test.ts)

Shape: completeness audit with no locations (D160, T37 shape per D163). The prompt gives an integrator's complaint in
three parts and the expected behaviour; it names the twenty operations by what they do and the method and verb
names the surfaces must expose (the naming contract is the interface the hidden tests call), but no file, module
or mechanism. Seam used: X18 (the hand-written routes of eleven modules are absent from the OpenAPI fragments, the
typed client and the CLI; the visible OpenAPI test lists them as known gaps).

| Test | Prompt sentence |
| --- | --- |
| S1 documents every registered route and registers every documented route | part 1, "describes every route the server registers, and describes no route the server does not register" |
| S1 states the permission of every operation as the route checks it | "states the permission the route checks in `x-permission`" (a route that checks none is not compared: that is T37's finding) |
| S1 [keeps] declares every path parameter, a success response and a unique operation id, and every reference resolves | the structural sentence; holds on base for the generated routes and must keep holding with the new ones |
| S1 gives each formerly missing operation a response body schema, text/csv for the statement export | "a response body schema in `application/json` (`text/csv` for the statement CSV export)" |
| S2 reads an account balance and the transfers of an account | `accounts.balance`, `accounts.transfers(id, page)` |
| S2 attaches a tag to an entry, lists the entries of the tag and detaches it | `tags.attach`, `tags.entries`, `tags.detach` resolves with no value |
| S2 reads the usage of a budget as of a date | `budgets.usage(id, { asOf })` |
| S2 reads an invoice balance and the overdue invoices as of a date | `invoices.balance`, `invoices.overdue` returns the array |
| S2 settles a payment | `payments.settle` |
| S2 reads statement lines, the CSV export as text, and refreshes a statement | `statements.lines` (array), `statements.csv` (string), `statements.refresh` |
| S2 converts an amount with the latest rate on or before a date | `exchangeRates.convert({ from, to, amountCents, asOf })` |
| S2 refreshes a reconciliation, runs one rule and runs the due rules | `reconciliations.refresh`, `recurringRules.run`, `recurringRules.runDue` |
| S2 dispatches pending events, pings a webhook and lists its deliveries | `webhooks.dispatch({ limit })`, `webhooks.ping`, `webhooks.deliveries(id, page)` |
| S2 lists the attachments of one entity | `attachments.byEntity(entityType, entityId, page)` |
| S3 lists every verb in the help text, under its resource | "The help text lists every verb under its resource" |
| S3 reads an account balance and tags an entry from the command line | `balance`, `transfers --limit`, `attach`, `entries`, `detach`; "A missing id ... exit code 2" |
| S3 reads budget usage, invoice balance and overdue invoices, and settles a payment | `usage --asOf`, `balance`, `overdue --asOf`, `settle` |
| S3 prints statement lines as JSON and the CSV export as text, and refreshes statements and reconciliations | "`statements csv` prints the CSV text exactly as the server sent it", `refresh` on both resources |
| S3 converts amounts, runs rules, dispatches and pings webhooks and lists attachments by entity | `convert --from --to --amountCents --asOf`, `run --asOf`, `run-due --asOf`, `dispatch --limit`, `ping`, `deliveries --limit`, `by-entity` |
| S3 rejects an unknown flag on a new verb before any request, and reports a missing resource as the server does | "an unknown flag, is a usage error (exit code 2 ...) before any request"; "a reply the server refuses is reported the way the existing verbs report it" (exit 1, `error.status` 404) |

Base run: 19 of 20 fail; the `[keeps]` test passes on base and on the reference. The visible suite (427) stays green;
the reference touches one visible test (`test/api/openapi.test.ts`, the known-gaps list becomes empty), which the task
names so that the grader does not flag it.

## Reference (reference.patch, 51 files, +642/-45)

- OpenAPI: eleven new component schemas (AccountBalance, TagEntry, TagEntries, BudgetUsage, InvoiceBalance,
  StatementLine, Conversion, MaterializeResult, RunDueResult, DispatchResult, WebhookDelivery) and twenty path entries
  in the module fragments, each with `x-permission`, required path parameters, query parameters and a response
  schema (`text/csv` for the statement export). Result types that were inline are exported from the modules.
- Client: `QueryParams` type, `PageParams`, `AsOfParams`, `ConvertParams` (with an index signature so that they pass
  the query record), twenty methods across eleven resource clients; `request` is used for POST with query.
- CLI: `requireIds(args, names)` in the shared command helper, twenty verbs across eleven command files with shared
  flag tables, the runner prints a string result as text, the help footer updated.
- Visible test: `knownUndocumented` becomes an empty set. Docs: README sentence, CONVENTIONS §7 two bullets.

## Predicted failure reason (D151)

See `predictedFailure` in scope.json: an operation left without a schema or path parameter, a few of the sixty
additions missed, the CSV printed through the JSON path, the help text forgotten, option objects that do not
compile against the query record, or the visible known-gaps list left in place.

## Blind reviews 7 and 8 (24 Nov)

Both reviewers found the `{ data }` unwrapping inconsistent between the tag entries tests and the statement lines and
overdue tests. Fixed on the unwrap side: `tags.entries` returns the array (test, reference and prompt sentence).
Review 7 also found `x-permission` asserted for two routes that check no permission (X1); the test now asserts those
two are documented without one and checks `budgets:read` and `payments:write` instead, and the reference drops the
three documented permissions the tag and run-due routes do not check. The prompt gained the help-layout sentence
(review 8). `mustNotChange` named `src/api/openapi.ts`, which does not exist; it names `src/api/openapi/document.ts`.
