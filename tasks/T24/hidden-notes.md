# T24 hidden tests (hidden/audit-log.test.ts)

| Test | Prompt sentence |
| --- | --- |
| redacts credential fields regardless of letter case and keeps the other fields | the redaction bullet: the six names, "compared without regard to letter case", "`[redacted]`", "Other fields are written as today" |
| redacts credential fields in child bindings | "to child bindings" |
| redacts credential keys nested inside object values | "to keys at any depth inside an object or array value" |
| writes one audit line for a successful write with the request and key fields | the audit bullet, field by field |
| writes audit lines for PATCH, DELETE and a failed write with the real status code | "for every `POST`, `PATCH` or `DELETE` request that passed authentication, whatever its outcome" |
| writes no audit line for read requests or the health check | "Read requests (`GET`, `HEAD`) and `GET /health` write no audit line." |
| logs a warning with the reason for every rejected key and never the key itself | the authentication-failure bullet |
| never writes request bodies or the API key to the log | "Request bodies are never logged." and "The presented key value never appears in the log" |
| writes the audit line at info level and the authentication warning at warn level | "at level `info`" and "at level `warn`" |

Base run: 9/9 fail.

Traps: redaction has three reaches (fields, bindings, nested values); a check on top-level field names alone fails the nested test. The 401 line must be written where the error is turned into a response (the error handler), with the error message as `reason`, and must not include headers. A rejected request has no `request.apiKey`, which is what keeps it out of the audit. The audit line is written from the `onResponse` hook, so the real status code of a failed write (400) is recorded.
