# T25 hidden tests (hidden/rate-limit.test.ts)

| Test | Prompt sentence |
| --- | --- |
| answers 429 rate_limited once the limit is reached and writes nothing more | "A write request over the budget answers 429 with the error code `rate_limited` ... and the message ... Nothing is written." |
| reports the limit and the remaining budget on every write response | "Every counted write response carries the headers `X-RateLimit-Limit` (N) and `X-RateLimit-Remaining`" |
| tells the client when to retry: the seconds left in the current minute | "`Retry-After` with the whole number of seconds until the window ends, rounded up, at least 1" |
| opens a new window at the next minute boundary | "a fixed window aligned to the clock minute ... the budget is whole again at the next minute boundary" |
| counts each API key on its own | "Each API key may make at most N write requests" |
| does not count read requests and gives them no rate-limit headers | "Read requests (`GET`, `HEAD`), `GET /health` ... are not counted and carry none of the headers" |
| does not count requests that fail authentication | "requests rejected with 401 are not counted and carry none of the headers" |
| counts a write that fails validation or hits a conflict | "Every write request that passed authentication counts, whatever its outcome (a 400 or a 404 counts too)." |
| applies PATCH and DELETE to the same budget | "write requests (`POST`, `PATCH`, `DELETE`)" |
| defaults to 60 writes per minute | "a new option `writeRateLimit` with a default of 60" |
| is disabled with a limit of 0 and configured from WRITE_RATE_LIMIT | "`0` disables the limit: nothing is rejected and no header is added. `src/shared/config.ts` reads `WRITE_RATE_LIMIT` (default 60, validated like the other integer settings)" |

Base run: 11/11 fail.

Traps: the window must come from the application clock (the tests move a manual clock), aligned to the minute, not a sliding window from the first request (the retry-after test at 12:00:45 expects 15). The hook must run after authentication so a 401 consumes nothing. The headers are set on the reply before the error is thrown, and Fastify keeps them on the error response. A 400 from the route still counts because the hook runs before the handler.
