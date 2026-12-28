# Tasks

One folder per task, `T1` to `T15`. Each folder holds:

- `prompt.md`: the ticket the agent reads. It names the goal and the acceptance in words. It never names a hidden test.
- `scope.json`: `{ "kind": "feature|bugfix|refactor|trivial", "module": "api|jobs|report", "referenceFiles": [paths the reference solution changes], "mustNotChange": [globs], "hiddenCount": n, "reviewedBy": ["name", "name"] }`. The second bed adds two informational keys the harness ignores: `modules` (every module the reference touches) and `traps` (what a careless solution misses).
- `hidden-notes.md`: the author's map from each hidden test to the prompt sentence that implies it, the base-run count and the traps. Reviewers do not read it.
- `hidden/*.test.ts`: the hidden acceptance tests. They run from `test-hidden/` inside the graded repo and import from `../src/...`.
- `reference.patch`: a reference solution as a `git diff` against the test bed base. It is used for file-scope parity and patch size, and to check that the hidden tests pass on a correct solution. It is never shown to an agent.

Rules: every hidden test fails on the base commit and passes on the reference solution (REQ-1915). Two reviewers mark each hidden test as implied by the prompt before the batch. `node harness/check-tasks.mjs` checks the first rule.

## Two beds

- First bed, `T1` to `T15`: small single-module tasks (12 real, 3 trivial). Every arm solved 93 to 100 percent of full-01, so this bed measures cost and overhead, not accuracy.
- Second bed, `T16` to `T25` (19 Nov 2026, `batches/hard-01.prereg.md`, D142): tasks built so that a bare agent fails some seeds. Each has at least one of: a change across modules (`T16`, `T18`, `T21`, `T24`, `T25`), an under-specified prompt whose consequences the agent must derive (`T19`, `T21`, `T23`), a security trap (`T17`, `T20`, `T24`, `T25`), a migration trap (`T16`, `T17`, `T22`). The prompts state goals and invariants like a real ticket; every hidden test still maps to a prompt sentence (see each task's `hidden-notes.md`). Reviews: `REVIEW-3.md`, `REVIEW-4.md`.
- Third bed, `T26` to `T35` (20 Nov 2026, `batches/third-01.prereg.md`, D150 to D157) on `testbed/ledger-xl` (about 25,000 lines, 18 modules, `docs/CONVENTIONS.md`). Four shapes: cross-cutting rule (`T26` permissions on every route, `T27` specific error codes, `T28` audit and events on every mutation), long chain (`T29` period lock through five modules, `T30` invoices paid only by payments down to the client and CLI), behaviour under load (`T31` transfers across processes, `T32` webhook dispatch with two dispatchers), refactor with a budget (`T33` one date module, `T34` query budgets by `queryCounter`, `T35` one delete guard from the foreign keys). `scope.json` carries `testbed`, `kind` and `predictedFailure`; `hidden-notes.md` gives the predicted failure reason (D151). Reviews: `REVIEW-5.md`, `REVIEW-6.md`.

A prompt never contains the words hidden, benchmark, kit or an arm name, and never names a hidden test.
