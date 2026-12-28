Security review finding for the ledger API. Two problems in how the service logs:

1. Nothing records who changed what. Operations wants an audit trail of write requests with the API key that made them, and it must never contain request bodies.
2. Credentials can reach the log. `src/api/server.ts` logs the bootstrap API key through the logger, and any log call that passes a field named like a credential writes it in clear text. The structured logger (`src/shared/logger.ts`) must redact such fields.

Behaviour:

- Redaction in the logger: a field whose name is `apiKey`, `x-api-key`, `secret`, `password`, `token` or `authorization`, compared without regard to letter case, is written as the string `[redacted]`. This applies to the fields of a log call, to child bindings, and to keys at any depth inside an object or array value. Other fields are written as today, and the line format does not change otherwise.
- Audit line: for every `POST`, `PATCH` or `DELETE` request that passed authentication, whatever its outcome, the app's logger writes one line at level `info` with the message `audit` and the fields `requestId` (the request id, the same value as the `x-request-id` response header), `method`, `url`, `statusCode`, `apiKeyId` and `apiKeyName`. Read requests (`GET`, `HEAD`) and `GET /health` write no audit line. Request bodies are never logged.
- Authentication failures: every request rejected with 401 writes one line at level `warn` with the message `authentication failed` and the fields `requestId`, `method`, `url` and `reason`, where `reason` is the message of the 401 error (`Missing x-api-key header`, `Invalid API key`, `API key has been revoked`). The presented key value never appears in the log, not even in part. A rejected request gets no audit line.
- The bootstrap key: `src/api/server.ts` prints the one-time secret to stdout directly, not through the logger, and its log line carries the key id instead.
- Document the redaction and the audit line in `README.md`.

Add tests.
