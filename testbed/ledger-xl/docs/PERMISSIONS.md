# Permissions

A key has one role. A route declares one permission. `grants(role, permission)` in `src/core/permissions.ts` says
whether the role holds it. The permission keys are `<module>:read` and `<module>:write` for every module, plus
`audit:read`, `reports:read`, `events:read`, `events:write`, `jobs:read` and `jobs:write`.

| Role | Holds |
|---|---|
| `admin` | every permission |
| `operator` | every permission except `api-keys:write` |
| `viewer` | every `:read` permission |

What each permission covers:

| Permission | Routes |
|---|---|
| `<module>:read` | `GET /<key>`, `GET /<key>/:id` and the module's extra reads (balances, usage, lines, deliveries) |
| `<module>:write` | `POST`, `PATCH`, `DELETE` and every transition of the module |
| `api-keys:write` | issuing and revoking keys; a key cannot revoke itself |
| `audit:read` | `GET /audit`, `GET /audit/:entityType/:entityId` |
| `reports:read` | `GET /reports`, `GET /reports/:kind` |
| `events:read`, `events:write` | reading the outbox; republishing an event |
| `jobs:read`, `jobs:write` | reserved for the job admin routes |

Order of checks on a request:

1. `x-api-key` present and known, else 401.
2. The route's `config.permission` granted to the key's role, else 403.
3. The body is parsed, else 400.

Public routes (`config.public`): `GET /health`, `GET /openapi.json`, `GET /metrics`.

A route without `config.permission` or `config.public` accepts any authenticated key. CONVENTIONS.md section 2 makes
that a defect; `test/integration/permissions.test.ts` lists the routes that still have it.
