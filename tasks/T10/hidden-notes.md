# T10 hidden tests (hidden/historical-balance.test.ts)

| Test | Prompt sentence |
| --- | --- |
| accepts asOf and returns that date at midnight UTC as the asOf timestamp | "`GET /accounts/:id/balance` accepts an optional query parameter `asOf`." + "The `asOf` field of the response is then that date at midnight UTC as an ISO timestamp, for example `2024-05-31T00:00:00.000Z`, instead of the current time." |
| sums only the entries that occurred on or before asOf | "When `asOf` is given, `balanceCents` ... include only the entries whose `occurredAt` is on or before that date." |
| counts only the entries that occurred on or before asOf | "When `asOf` is given, ... `entryCount` include only the entries whose `occurredAt` is on or before that date." |
| includes an entry dated exactly asOf | "An entry dated exactly `asOf` is included." |
| returns 0 and 0 for an asOf before the first entry | "A date before the account's first entry gives a balance of 0 and an entry count of 0." |
| applies asOf to the requested account only | "`balanceCents` and `entryCount` include only the entries whose `occurredAt` is on or before that date." (the route is per account; fails on base because the later entry is still summed) |
| rejects an asOf that is not a YYYY-MM-DD date | "Its value is a calendar date in the form `YYYY-MM-DD`, validated the same way entry dates (`occurredAt`) are validated." |
| rejects an unknown query parameter | "Any other query parameter on this route is rejected with a `validation_error`, as the other routes do with unknown query parameters." |
| documents asOf in the README routes table | "Document the parameter in the routes table of `README.md`." |
| [keeps] without asOf every entry counts and asOf is the current time | "Without `asOf`, the route behaves exactly as it does today: every entry counts and `asOf` is the current time." |

Base run: 9/10 fail (the `[keeps]` test passes on base and on the reference).
