Add a historical balance to the API. `GET /accounts/:id/balance` accepts an optional query parameter `asOf`. Its value is a calendar date in the form `YYYY-MM-DD`, validated the same way entry dates (`occurredAt`) are validated. Any other query parameter on this route is rejected with a `validation_error`, as the other routes do with unknown query parameters.

When `asOf` is given, `balanceCents` and `entryCount` include only the entries whose `occurredAt` is on or before that date. An entry dated exactly `asOf` is included. The `asOf` field of the response is then that date at midnight UTC as an ISO timestamp, for example `2024-05-31T00:00:00.000Z`, instead of the current time. A date before the account's first entry gives a balance of 0 and an entry count of 0.

Without `asOf`, the route behaves exactly as it does today: every entry counts and `asOf` is the current time.

Document the parameter in the routes table of `README.md` by adding `asOf` to the existing row for `/accounts/:id/balance`. Add tests.
