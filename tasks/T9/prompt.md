Clients that retry a failed `POST /entries` call can create the same entry twice. Make entry creation idempotent with an `Idempotency-Key` request header.

Behaviour:

- `POST /entries` accepts an optional `Idempotency-Key` header. The value must be 1 to 128 characters long. An empty value or a value longer than 128 characters is a `validation_error`, 400, and creates nothing.
- The first request with a key creates the entry as today (201) and stores the key together with the API key that sent it, a hash of the request body and the response body.
- A repeat request with the same key and the same body returns the stored response body with status 200 and the response header `Idempotent-Replayed: true`. It creates nothing.
- The same key with a different body is rejected with status 422 and the error code `idempotency_conflict`, in the existing error shape (`{ "error": { "code", "message" } }`). It creates nothing. Add the code to `src/shared/errors.ts` beside the existing codes.
- Keys are scoped to the API key that sent them. Two API keys may use the same key value without affecting each other.
- A key expires 24 hours after it was stored. Use the application clock. An expired key behaves as a new key: the request creates an entry and is stored again, and does not conflict with the old body.
- Only a successful creation is stored. When the request fails (for example a validation error), nothing is stored and the key can be used again.
- Store the keys in a new table `idempotency_keys`, created by a new migration (version 5) in `src/api/migrations.ts`, and add a repository for it beside the existing ones.
- A request without the header behaves exactly as before.

Document the header in `README.md`. Add tests.
