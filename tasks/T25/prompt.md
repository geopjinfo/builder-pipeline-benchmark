A client with a broken retry loop sent several thousand `POST /entries` requests in a minute and slowed the ledger API for everyone. Add a write rate limit per API key.

Behaviour:

- Each API key may make at most N write requests (`POST`, `PATCH`, `DELETE`) per minute. The minute is a fixed window aligned to the clock minute (12:00:00.000 to 12:00:59.999) of the application clock; the budget is whole again at the next minute boundary. Every write request that passed authentication counts, whatever its outcome (a 400 or a 404 counts too). Read requests (`GET`, `HEAD`), `GET /health` and requests rejected with 401 are not counted and carry none of the headers below.
- Every counted write response carries the headers `X-RateLimit-Limit` (N) and `X-RateLimit-Remaining` (the budget left in the window after this request).
- A write request over the budget answers 429 with the error code `rate_limited`, added to `src/shared/errors.ts` beside the other codes, and the message `Rate limit of <N> write requests per minute exceeded`, in the usual error shape. The response carries the two headers above (`X-RateLimit-Remaining: 0`) and `Retry-After` with the whole number of seconds until the window ends, rounded up, at least 1. Nothing is written.
- N comes from `buildApp`: a new option `writeRateLimit` with a default of 60. `0` disables the limit: nothing is rejected and no header is added. `src/shared/config.ts` reads `WRITE_RATE_LIMIT` (default 60, validated like the other integer settings) and `src/api/server.ts` passes it to `buildApp`.
- The state lives in memory for the life of the process; a restart starts fresh.
- Document the setting, the headers and the 429 in `README.md`.

Add tests.
