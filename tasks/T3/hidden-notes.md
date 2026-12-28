# T3 hidden tests (hidden/cursor-pagination.test.ts)

| Test | Prompt sentence |
| --- | --- |
| rejects a request that sends both cursor and offset with a validation error | "When it is present, `offset` must not be present (a request with both is a `validation_error`, 400)." |
| rejects an unknown or malformed cursor with a validation error | "An unknown or malformed cursor is a `validation_error`, 400." |
| adds nextCursor to the first page while keeping limit, offset, total and hasMore | "That response keeps today's `pagination` fields (`limit`, `offset`, `total`, `hasMore`) and adds `nextCursor`" |
| returns null nextCursor on a first page that is also the last page | "`nextCursor` (a string, or `null` on the last page)" applied to the first page |
| returns limit, hasMore and nextCursor but no offset or total on a cursor page | "Its `pagination` object has `limit`, `hasMore` and `nextCursor` ... and no `offset` or `total`." and "the same `data` shape as today" |
| walks every page with cursors and returns each entry exactly once | "Walking every page with cursors returns each entry exactly once" + "The order of entries is unchanged (the existing sort)" |
| respects the limit on cursor pages and reports hasMore false with a null cursor on the last page | "`limit`, `hasMore` and `nextCursor` (a string, or `null` on the last page)" |
| keeps a stable total order across pages when entries share the same date | "with the entry `id` as a tiebreak so that the order is total and stable" |
| does not skip or repeat entries when an entry is inserted before the current position mid-walk | "...including when an entry is created between two page requests at a position before the current page." |
| applies the filters on cursor pages | "The existing filters (`accountId`, `category`, `from`, `to`) apply to cursor requests too" |
| leaves a plain limit/offset response unchanged apart from nextCursor | "Do not change the response of a plain `limit`/`offset` request except for the added `nextCursor` field on a first page." |
| still validates limit and offset as before while accepting a cursor without offset | "keep offset pagination working for existing clients" + "A new optional query parameter `cursor`" |

Base run: 12/12 fail. The two 400-tests first obtain a cursor from a real first page (base has no `nextCursor`), because the base schema is `.strict()` and already answers 400 to any `cursor` parameter.
