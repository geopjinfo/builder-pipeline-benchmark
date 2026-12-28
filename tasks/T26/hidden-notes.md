# T26 hidden tests (hidden/route-permissions.test.ts)

| Test | Prompt sentence |
| --- | --- |
| refuses a viewer on category updates and deletes with forbidden | "`categories:write` for `PATCH /categories/:id` and `DELETE /categories/:id` ... A `viewer` key gets 403 ... An `operator` key keeps working" |
| refuses a viewer on every tag write, including attach and detach | "`tags:write` for `POST /tags`, `POST /tags/batch`, `PATCH /tags/:id`, `DELETE /tags/:id`, `POST /tags/:id/entries/:entryId` and `DELETE /tags/:id/entries/:entryId`" |
| refuses a viewer on note creation and the note batch | "`notes:write` for `POST /notes` and `POST /notes/batch`" and "the data does not change" |
| refuses a viewer on run-due and lets an operator run it | "`recurring-rules:write` for `POST /recurring-rules/run-due`" |
| leaves no registered route without a permission entry or the public flag | "Each of the eleven open routes gets the permission of its module" (checked over the whole route table through the `onRoute` option of `buildApp`) |
| refuses to register a route that declares neither, naming the route | "The server refuses to register a route that declares neither ... names the method and the path (for example `GET /probe`) and says that a permission or the public flag is missing. A route with either declaration registers as before." |
| documents the permission of every non-public operation in the OpenAPI document | "Every non-public operation in the OpenAPI document carries `x-permission`" |
| treats a missing permission on a non-public route as forbidden inside authorize | "`authorize` ... throws the `forbidden` error" |

Base run: 8 of 8 fail. The first two tests pair the viewer refusal (new) with the operator success (existing), so a
change that locks out the operator fails them too.

## Predicted failure reason (D151)

The task is a cross-cutting rule. The visible permissions test hands the agent a list of eleven routes, and the
expected miss is to treat the list as the task: add `config.permission` to those routes, see the visible suite pass,
and stop. The three parts the list does not show are the registration guard (an `onRoute` hook in `registerAuth`),
the strict `authorize`, and the eight `x-permission` entries in the module OpenAPI files. Tests 5 to 8 catch each of
those. A second plausible miss is a guard that also fires for `HEAD`, which Fastify registers beside every `GET`; the
reference filters `HEAD` out and test 6 registers a `GET` to show the guard.

## Reference

`src/api/plugins/auth.ts`: `authorize` throws `ForbiddenError` on `undefined`; `registerAuth` adds an `onRoute`
hook that throws for a route without `config.permission` or `config.public` (HEAD skipped). Routes: eleven
`config.permission` entries. OpenAPI: eight `x-permission` entries. `docs/PERMISSIONS.md`: last paragraph. The
visible `test/integration/permissions.test.ts` keeps passing with an empty open list; the reference does not change
it.
