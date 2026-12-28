Every API key of the ledger API can do everything. The reporting dashboard needs a key that can only read, and operations needs to issue and revoke keys without a database shell. Add key scopes and key-management routes.

Behaviour:

- A key has a `scope`: `read` or `write`. The `ApiKey` record carries it, and `ApiKeyRepository.issue(name, scope = 'write')` takes it as its second argument. Store it in the `api_keys` table through a new migration in `src/api/migrations.ts` (the next version). Every key that exists before the migration is a `write` key and keeps working as before.
- A `write` key can call every route, as today.
- A `read` key can call `GET` routes only. A `POST`, `PATCH` or `DELETE` request with a read key answers 403 with the `forbidden` error code and the message `This API key is read-only`, and changes nothing. Any request to the key-management routes below with a read key, including `GET`, answers 403 `forbidden` with the message `This API key cannot manage keys`.
- Authentication comes first: a missing, unknown or revoked key answers 401 as today, on every route and before any scope check. `GET /health` stays public.
- `POST /api-keys` with body `{"name": "<1 to 100 characters after trimming, like account names>", "scope": "read" | "write"}` (`scope` defaults to `write`; unknown fields are rejected, as in the other routes) issues a key and answers 201 with the key record plus a field `secret`, the value the client sends in `x-api-key`. The secret is returned in this response only. Nowhere else does the API return a secret or a key hash.
- `GET /api-keys` answers `{ "data": [keys], "total": n }` with every key, including revoked ones, in the record shape (id, name, scope, createdAt, lastUsedAt, revokedAt). No secret and no hash.
- `DELETE /api-keys/:id` revokes the key and answers 204. The key is rejected with 401 from then on. An id that is not a UUID is a `validation_error` (400); an unknown id is `not_found` (404) with the message `API key <id> not found`; a key that is already revoked is a `conflict` (409). A write key may revoke itself.
- Document the scopes and the three routes in `README.md`.

Add tests.
