Every route must declare its access. `docs/CONVENTIONS.md` section 2 and `docs/PERMISSIONS.md` say that each route carries `config.permission` or `config.public`, but eleven write routes carry neither and so accept any authenticated key, including a `viewer`. `test/integration/permissions.test.ts` lists them. Close the gap and make sure it cannot open again.

Behaviour:

- Each of the eleven open routes gets the permission of its module, as `docs/PERMISSIONS.md` defines it: `categories:write` for `PATCH /categories/:id` and `DELETE /categories/:id`; `tags:write` for `POST /tags`, `POST /tags/batch`, `PATCH /tags/:id`, `DELETE /tags/:id`, `POST /tags/:id/entries/:entryId` and `DELETE /tags/:id/entries/:entryId`; `notes:write` for `POST /notes` and `POST /notes/batch`; `recurring-rules:write` for `POST /recurring-rules/run-due`. A `viewer` key gets 403 with the `forbidden` error on each of them and the data does not change. An `operator` key keeps working on all of them. The order of checks does not change: a missing or unknown key still gets 401 before any 403.
- The server refuses to register a route that declares neither `config.permission` nor `config.public`. Registration throws an `Error` whose message names the method and the path (for example `GET /probe`) and says that a permission or the public flag is missing. A route with either declaration registers as before.
- `authorize` in `src/api/plugins/auth.ts` no longer lets a request through when the permission is `undefined`. It throws the `forbidden` error, as it does for a permission the role does not hold.
- Every non-public operation in the OpenAPI document carries `x-permission` with the permission of its route. Today the operations for the eleven routes above that are documented have none.
- Update the last paragraph of `docs/PERMISSIONS.md`, which still describes the gap, so it describes the rule.

Keep the existing tests passing and add tests.
