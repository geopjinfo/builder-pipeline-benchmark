# Error codes

Every error body is `{ "error": { "code": "<code>", "message": "<text>", "details": <code-specific> } }`. The codes,
their HTTP status and what `details` holds. The table is derived from `errorCatalogue` in `src/shared/errors.ts`;
a new code is added there first.

| Code | Status | When | details |
|---|---|---|---|
| `bad_request` | 400 | The body could not be read: not JSON, too large, wrong media type | none |
| `validation_error` | 400 | A field failed validation, including an unknown field or a missing relation | `[{ path, message }]` |
| `unauthorized` | 401 | No `x-api-key`, an unknown key or a revoked key | none |
| `forbidden` | 403 | The key's role lacks the permission the route declares | none |
| `not_found` | 404 | No row with that id, or no route | none |
| `conflict` | 409 | A uniqueness or state conflict that has no specific code | varies |
| `duplicate_name` | 409 | A row with that name exists | `{ resource, name }` |
| `has_dependents` | 409 | Other rows point at the row to delete | `{ <label>: count }` |
| `invalid_transition` | 409 | The state machine does not allow the move | `{ resource, from, to }` |
| `period_overlap` | 409 | A statement period overlaps another of the same account | `{ resource, overlappingId }` |
| `currency_mismatch` | 422 | Two sides of a movement are in different currencies | `{ left, right }` |
| `insufficient_funds` | 422 | A strict account would go negative | `{ accountId, balanceCents, amountCents }` |
| `amount_exceeds_balance` | 422 | A payment is larger than what the invoice still owes | `{ remainingCents, amountCents }` |
| `idempotency_mismatch` | 422 | The Idempotency-Key was used with another body | `{ key }` |
| `rate_limited` | 429 | The key used its write budget for the window | `{ limit, retryAfterSeconds }` |
| `internal_error` | 500 | Anything the handler did not expect; logged with the request id | none |

Rules:

- Prefer the specific code. `conflict` is for cases the table does not name yet; when a case repeats, give it a code.
- 4xx bodies may carry details that help the caller fix the request. 5xx bodies carry none.
- Every response, including errors, carries `x-request-id`.
