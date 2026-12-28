# T17 hidden tests (hidden/api-key-scopes.test.ts)

| Test | Prompt sentence |
| --- | --- |
| issues a key with its secret once and lists keys without secrets or hashes | "`POST /api-keys` ... answers 201 with the key record plus a field `secret`" and "Nowhere else does the API return a secret or a key hash." and "`GET /api-keys` answers `{ data, total }` ... No secret and no hash." |
| issues a write key by default and the new key works | "`scope` defaults to `write`" and "the value the client sends in `x-api-key`" |
| lets a read key call GET routes | "A `read` key can call `GET` routes only." |
| refuses write requests from a read key with 403 forbidden and changes nothing | "A `POST`, `PATCH` or `DELETE` request with a read key answers 403 with the `forbidden` error code and the message `This API key is read-only`, and changes nothing." |
| refuses every key-management request from a read key | "Any request to the key-management routes below with a read key, including `GET`, answers 403 `forbidden` with the message `This API key cannot manage keys`." |
| answers 401 before any scope check for a missing, unknown or revoked key | "Authentication comes first: a missing, unknown or revoked key answers 401 as today, on every route and before any scope check." |
| revokes a key: 204, the key stops working, the list shows revokedAt | "`DELETE /api-keys/:id` revokes the key and answers 204. The key is rejected with 401 from then on." and the record shape with `revokedAt` |
| answers 409 for a second revoke, 404 for an unknown id and 400 for a malformed id | the three error sentences of the `DELETE /api-keys/:id` bullet |
| lets a write key revoke itself, after which it is rejected | "A write key may revoke itself." |
| validates the key request body | "`name`: 1 to 100 characters", "`scope`: `read` or `write`", "unknown fields are rejected, as in the other routes" |
| carries the scope on the ApiKey record in the repository | "The `ApiKey` record carries it, and `ApiKeyRepository.issue` takes it (default `write`)." |
| keeps keys issued before the migration working as write keys | "Every key that exists before the migration is a `write` key and keeps working as before." |
| [keeps] serves /health without a key | "`GET /health` stays public." |

Base run: 12/13 fail; the `[keeps]` test passes on base and on the reference.

Traps: the secret and the hash. `ApiKey` is the type the list returns, so a naive `{ ...issued }` spread that includes the hash, or a list query that selects `key_hash`, fails the first test. The 401-before-403 order: a revoked read key must be a 401. The migration must give existing rows `write`: `ALTER TABLE ... ADD COLUMN scope TEXT NOT NULL DEFAULT 'write'` does it; a nullable column with no backfill makes the legacy key a `null` scope and the legacy test fails. The reference adds a `manageKeys` route config flag read by the auth hook, so the scope check runs in one place.

Review response (19 Nov 2026): the prompt now says the key name is trimmed like account names (both reviewers) and
gives the `issue(name, scope = 'write')` signature (REVIEW-4).
