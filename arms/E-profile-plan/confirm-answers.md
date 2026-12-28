# Arm E profile: the 22 `⚠ CONFIRM` lines and the proposed answers

The kit's discovery step (DISCOVERY.md) ran once on the bare test bed with `claude-sonnet-5-5`:
20 turns, 85 seconds, 0.38 USD (`discovery-run.json`). It left 22 lines marked `⚠ CONFIRM` for the
project owner, as the procedure requires. The answers below are proposals for the owner of the test bed.
The owner approved them on 2026-11-18 10:29Z (thread message "all with recommended") and they are applied in
`PIPELINE_PROFILE.md`; the kit's `verify` passes on it.

| Line | Topic | Proposed answer |
|---|---|---|
| 10 | Architecture stance | Keep as written: small settled layered service; shape changes are BLOCKERS. |
| 11 | Unit-of-work key | Keep: lowercase kebab module key. |
| 12 | Visibility | `private`. |
| 32 | Trackers and catalogues | None exist; spec authoring stays off (defaults only, D109). |
| 36-41 | Protected paths | `PIPELINE_PROFILE.md`, `package.json`, `package-lock.json` (matches the tasks' mustNotChange). Drop the migrations guess. |
| 45 | Template module | Keep: the `src/api` entries slice. |
| 48 | Boundary rule for `src/report` | Reading the database directly through its own `queries.ts` is by design (the CLI runs without the API). |
| 55 | Idempotency | None implemented; in-process job queue. |
| 65, 66 | Invariants I-1, I-2 | Keep both. |
| 82 | Adversarial tiers | Keep the proposed list. |
| 99 | Versioning | `package.json` version; no CHANGELOG required. |
| 110 | Permission mode | The harness settings allow read, edit and `npm`/`node`/`git`; network tools denied. |
| 115 | Who rules boundary events | The repository owner. |
| 117 | Commit conventions | One plain imperative subject, no trailers, no AI co-author lines. |
| 121 | QA audit | Not installed; Phase 6.5 recorded skip. |
| 132 | Environment row | Local process; local SQLite file with fixture data only; not shared; READ-ONLY. |
| 134 | Redaction | Keep: `x-api-key`, `key`/`secret`. |
| 150 | Ledger coherence oracle | Keep. |
| 160 | Models and protected globs in §16 | `claude-sonnet-5-5` for all three; protected as above. |

If the owner approves, apply the answers, remove the markers, run `node <kit>/cli.js verify` (expect 0
failures) and record the approval message id here.
