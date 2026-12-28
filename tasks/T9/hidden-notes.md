# T9 hidden tests (hidden/idempotent-entries.test.ts)

| Test | Prompt sentence |
| --- | --- |
| [keeps] creates an entry without the header as before | "A request without the header behaves exactly as before." (passes on base and reference) |
| creates the entry on the first request with a key and stores the key | "The first request with a key creates the entry as today (201) and stores the key ..." + "Store the keys in a new table `idempotency_keys`" (counts the rows of that table) |
| replays the stored response with status 200 and Idempotent-Replayed: true | "A repeat request with the same key and the same body returns the stored response body with status 200 and the response header `Idempotent-Replayed: true`." |
| creates nothing on a replay | "It creates nothing." (replay sentence) |
| rejects the same key with a different body as a 422 idempotency_conflict | "The same key with a different body is rejected with status 422 and the error code `idempotency_conflict`, in the existing error shape" |
| creates nothing on a conflict | "It creates nothing." (conflict sentence) |
| scopes keys to the API key that sent them | "Keys are scoped to the API key that sent them. Two API keys may use the same key value without affecting each other." |
| still replays a key that is less than 24 hours old | "A key expires 24 hours after it was stored. Use the application clock." (23h59m later still replays) |
| treats a key as new after 24 hours | "An expired key behaves as a new key: the request creates an entry and is stored again, and does not conflict with the old body." |
| rejects a key longer than 128 characters with a validation_error | "The value must be 1 to 128 characters long. ... a value longer than 128 characters is a `validation_error`, 400, and creates nothing." (128 accepted, 129 rejected) |
| stores nothing for a failed request, so the key can be used again | "Only a successful creation is stored. When the request fails ..., nothing is stored and the key can be used again." |
| adds a migration that creates the idempotency_keys table | "Store the keys in a new table `idempotency_keys`, created by a new migration (version 5)" |

Base run: 11/12 fail; the one `[keeps]` test passes on both.

Notes: the base ignores unknown headers, so every non-keeps test is anchored on a replay (200), a conflict (422), a 400 for an overlong key, or the new table, all of which the base cannot produce. The scope test includes the replay under the first API key before switching keys for that reason. "Same body" is left to the implementer (the tests send byte-identical JSON for replays and change one field for conflicts).
