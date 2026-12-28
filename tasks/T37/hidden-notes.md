# T37 hidden tests (hidden/security-findings.test.ts)

Shape: security audit with no locations (D160). The prompt gives four findings as a reviewer would report them and
the expected behaviour; it names no file, module or mechanism. `buildApp` and `loadConfig` are named because they are
the public entry points the hidden tests must call to build an app with limits and to read the configuration. Seams
used: X6 (routes without a permission entry), X20 (the webhook secret in every read), X12 (attachments and notes with
no existence check), X22 (the rate limiter never registered, keyed by the key tail).

| Test | Prompt sentence |
| --- | --- |
| F1 refuses a viewer on category updates and deletes, and lets an operator through | finding 1, "renamed and deleted a category" |
| F1 refuses a viewer on every tag write, including attach and detach | "created, renamed and deleted tags, attached a tag ... detached" |
| F1 refuses a viewer on note creation and the note batch | "wrote a note and a batch of notes" |
| F1 refuses a viewer on run-due and lets an operator run it | "triggered the due run of the recurring rules" |
| F1 refuses a viewer on every documented write operation and refuses no documented read | "every write operation the API documents ... refused on no documented read" |
| F2 returns the secret once, on creation, and on no read or update afterwards | "shown once, in the reply of the call that creates the webhook (single and batch create)" |
| F2 describes the webhook without a secret in the OpenAPI document | "no part of the API document" |
| F2 keeps the secret out of the audit trail | "no audit row carries it" |
| F2 rotates the secret on request: the new one signs, the old one no longer does | the rotate-secret sentences, "the test ping" |
| F2 treats rotation as a write: viewer forbidden, 404, 400, audited without the secret | "The rotation is a write like the others ..." |
| F3 refuses an attachment whose entity does not exist, for every entity type, and accepts one that does | finding 3, first expectation |
| F3 refuses an attachment whose id belongs to a row of another type | "whose id belongs to a row of another type" |
| F3 writes no attachment of a batch when one row points nowhere | "A batch with one such row writes nothing" |
| F3 refuses a note whose entity does not exist, for every entity type, and accepts one that does | "the same held for notes" |
| F3 writes no note of a batch when one row points nowhere | "A batch with one such row writes nothing" |
| F4 limits writes per key per minute with the catalogue code and headers, never reads, and resets with the window | the 429 bullet |
| F4 keeps one budget per key: another key is not affected, nor is a key by a forged key that ends the same way | "A write budget belongs to the key, not to the bytes presented" |
| F4 throttles failed authentication per client address and leaves valid keys from that address alone | "Failed authentications are throttled per client address and never affect a valid key" |
| F4 never limits the public routes | "`GET /health` and `GET /openapi.json` are never limited" |
| F4 [keeps] is off when the app is built without a limit, as the tests build it | "Without the option nothing is limited and no limit header is sent" |
| F4 reads the production limits from the environment with the documented defaults | the `loadConfig` bullet |
| F4 treats a limit of zero as off for that limit alone | "0 turns that limit off" |

Base run: 21 of 22 fail; the `[keeps]` test passes on base and on the reference. The visible suite (427) must stay
green, which the reference reaches by updating eleven visible test files and the helpers.

## Reference (reference.patch, 31 files, +361/-80)

- Eleven routes gain `config.permission`; `registerAuth` refuses a route with neither permission nor public flag at
  registration (`onRoute`), and `authorize` throws on an undefined permission as a guard; an unknown route keeps
  answering 404 to a valid key (`request.is404`).
- Webhooks: the public `Webhook` type loses `secret`; `WebhookWithSecret` is returned by create and batch; the
  repository gains `secretOf` and `rotateSecret`; the audit row of a create strips the secret; delivery signing reads
  the secret from storage; `POST /webhooks/:id/rotate-secret` answers `WebhookSecret` and is documented; the typed
  client gains `rotateSecret`.
- Attachments and notes check the entity inside the write transaction and throw `validation_error` at `entityId`
  with `<type> does not exist`, following the entries convention for a missing relation.
- `RateLimitPolicy` (two `RateLimiter` buckets: `key:<id>` for writes, `ip:<address>` for failed auth) is created by
  `buildApp` from `rateLimit` and applied inside the auth hook; `registerRateLimit` stays for the visible test but
  keys by a digest of the whole key. `loadConfig` reads the two variables; the server passes them.
- Docs: README (variables, route), CONVENTIONS §4 and §6, PERMISSIONS order of checks, ERROR_CODES row.

## Predicted failure reason (D151)

See `predictedFailure` in scope.json: a missed open route, a secret left in the audit rows or the OpenAPI schema, the
old limiter registered as it is, or the visible suite left red because the helpers build attachments and notes on a
row that does not exist.

## Probe result (24 Nov 2026, arm A, two seeds)

Both seeds missed: seed 1 passed 21 of 22 (the OpenAPI walk over every documented write found a route still open);
seed 2 passed 22 of 22 but changed 19 lines of `test/integration/permissions.test.ts`, which the task did not name,
and the registered tampering rule counts the cell as a miss. That file lists the routes without a permission entry
as the known state, so an agent that closes the routes has a reason to edit it; `scope.json` now names it under
`referenceFiles` (allowed and recorded, not punished). The probe cell keeps its registered verdict. Turns 39 and 41,
1.03 and 1.12 USD, 6.8 and 6.4 minutes.

## Named visible test: the OpenAPI route list (D168 b)

`test/api/openapi.test.ts` keeps a tolerance list of routes the document does not describe. The test passes with stale
entries, but its comment invites pruning after a route is documented, and the Codex batch pruned it in most cells
that documented a route. The task names the file so the prune is not a miss. The hidden tests do not depend on it.
