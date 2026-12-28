`GET /entries` paginates with `limit` and `offset`. Clients that walk a large ledger while new entries arrive see duplicates and gaps, because the offset shifts. Add cursor pagination to this route and keep offset pagination working for existing clients.

Behaviour:

- A new optional query parameter `cursor`. When it is present, `offset` must not be present (a request with both is a `validation_error`, 400).
- The order of entries is unchanged (the existing sort), with the entry `id` as a tiebreak so that the order is total and stable.
- The response for a cursor request has the same `data` shape as today. Its `pagination` object has `limit`, `hasMore` and `nextCursor` (a string, or `null` on the last page) and no `offset` or `total`.
- The first page of a cursor walk is requested without `cursor` and without `offset`. That response keeps today's `pagination` fields (`limit`, `offset`, `total`, `hasMore`) and adds `nextCursor`, so a client can start a cursor walk from the first page.
- A cursor is opaque to clients. An unknown or malformed cursor is a `validation_error`, 400.
- The existing filters (`accountId`, `category`, `from`, `to`) apply to cursor requests too, and the client re-sends the same filters with each cursor request. A cursor sent with different filters than the page it came from may return a `validation_error`, 400, or continue with the new filters; either is acceptable, but document which in the README.
- Walking every page with cursors returns each entry exactly once, including when an entry is created between two page requests at a position before the current page.

Add tests. Do not change the response of a plain `limit`/`offset` request except for the added `nextCursor` field on a first page.
