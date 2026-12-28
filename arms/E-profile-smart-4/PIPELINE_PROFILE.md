# PIPELINE_PROFILE — project grounding for the builder pipeline

> Filled by DISCOVERY from this repo's own files (README.md, package.json, tsconfig.json, Dockerfile, src/, test/). No CI config exists (no `.github/`). The repository owner confirmed the discovery guesses on 2026-11-18 (see confirm-answers.md).

## 1. Project identity

- **Project:** `ledger-api` — personal ledger HTTP API with an in-process background job queue and a reporting CLI (package.json, README.md).
- **Stack:** TypeScript (strict, NodeNext ESM) on Node >=22.5; Fastify 5, Zod 4; SQLite via built-in `node:sqlite` (no ORM, hand-written SQL in repositories); tests with `node:test` via `tsx`; Docker image `node:22-alpine`.
- **Repo layout:** `src/api` (app, routes, schemas, repositories, plugins, migrations), `src/jobs` (queue, stores, backoff, metrics), `src/report` (CLI + renderers), `src/shared` (config, logger, errors, clock); `test/` has one folder per area, mirroring src (README.md "Layout").
- **Architecture stance:** small, settled layered service; planner should raise shape changes as BLOCKERS rather than redesign.
- **Unit of work:** a feature slice inside one of the `src/` areas (e.g. a new resource in `src/api`), keyed by lowercase kebab module key (e.g. `entries`).
- **Visibility:** `private`.

## 2. Commands (the agent runs these verbatim)

| Purpose | Command |
|---|---|
| Install | `npm install` (CI-style: `npm ci`, as in Dockerfile) |
| Build / typecheck | `npm run build` / `npm run typecheck` |
| Unit tests | `npm test` (single suite; no tiers) |
| Integration tests | N/A — no separate tier; API tests use in-memory SQLite + Fastify `inject()` and run inside `npm test` |
| Lint | N/A — no linter configured |
| Full gate suite | `npm run typecheck && npm test` |
| Coverage | N/A — not configured |

## 3. Oracles — closed catalogues; consult, never extend

| Oracle | File / source | Governs |
|---|---|---|
| Error-code union `ErrorCode` | `src/shared/errors.ts` | every error response `code` (bad_request, validation_error, unauthorized, forbidden, not_found, conflict, internal_error) |
| Route table | `README.md` "Routes" | the public API surface |
| Requirements tracker / permission catalogue / state machines | N/A — none exist in the repo; `specs/` holds only kit templates; spec authoring stays off | — |

## 4. Protected paths — agents must never edit

None are declared by the project's docs; the owner set these:

| Path | Why | What to do instead |
|---|---|---|
| `PIPELINE_PROFILE.md` | grounding file, human-edited | ask the human |
| `package.json`, `package-lock.json` | the dependency set is fixed; the project adds no dependencies by policy | solve with what is installed; ask the human for a new dependency |

## 5. Golden path — the template to replicate

- **Template module:** `src/api` accounts/entries slice (`routes/entries.ts`, `schemas/entries.ts`, `repositories/entries.ts`, `test/api/entries.test.ts`).
- **Scaffold recipe:** none installed for this stack beyond the generic `scaffold-module` skill; copy the entries slice.
- **Layering rule:** routes (`src/api/routes`) parse input with Zod schemas (`src/api/schemas`, via `parseWith`) and call repositories (`src/api/repositories`); SQL only in repositories; routes throw `AppError` subclasses; repositories are wired through `repositories/index.ts`.
- **Boundary rules:** `src/api`, `src/jobs`, `src/report` share only `src/shared`; `src/report` reads the database directly through its own `queries.ts`, by design (the CLI runs without the API).

## 6. Cross-cutting contracts (byte-identical in every module)

- **Errors:** `{ "error": { "code", "message", "details?" } }` from `AppError.toBody()` (`src/shared/errors.ts`), mapped by `plugins/error-handler.ts`.
- **Validation:** Zod schemas at the route boundary via `parseWith`; failures → `validation_error` with details.
- **Pagination:** `?limit&offset`, default 20, max 100; envelope `{ data, pagination: { limit, offset, total, hasMore } }` (`routes/entries.ts`).
- **Idempotency / concurrency:** none implemented; requests are not idempotent and the job queue is in-process.
- **Async / side effects:** background work goes through `src/jobs` queue (backoff, timeout, memory/sqlite stores).
- **Audit / logging:** structured logger `src/shared/logger.ts`; every response carries `x-request-id` (`plugins/request-id.ts`). No audit trail.
- **AuthZ:** single API key in `x-api-key` (sha256-hashed in `repositories/api-keys.ts`); all routes except `GET /health` require it (`plugins/auth.ts`). No roles/permissions.
- **Data conventions:** amounts are integer cents, inflow positive / outflow negative; ids are UUIDs (`randomUUID`); clock via `src/shared/clock.ts`; config via env in `src/shared/config.ts`.

## 7. Hard invariants + reference implementations

| Id | Invariant | Reference implementation | Enforced by |
|---|---|---|---|
| I-1 | Amounts are integer cents | `src/api/schemas/entries.ts` | tests (`test/api/entries.test.ts`) |
| I-2 | An account with entries cannot be deleted | `src/api/routes/accounts.ts` | `test/api/accounts.test.ts` |
| I-3 | Multi-statement DB work runs in one transaction | `transaction()` in `src/api/db.ts:47` | review |
| I-4 | Every error response has the standard shape | `src/api/plugins/error-handler.ts` | `test/api/errors.test.ts` |

## 8. Gates — named, so findings can cite them

| Gate | Asserts | Runs in |
|---|---|---|
| G-typecheck | `tsc --noEmit` clean | `npm run typecheck` (manual; no CI) |
| G-tests | whole suite green | `npm test` (also Docker default CMD) |
| G-build | `tsc` compiles | `npm run build` |

## 9. Test tiers (what "green" means)

- **Unit:** `test/jobs`, `test/report`, `test/shared` — pure logic.
- **Integration:** `test/api` — in-memory SQLite + Fastify `inject()`; no containers.
- **Mandatory adversarial tiers:** auth missing/invalid key, validation of unknown/invalid fields, pagination cap, forced-failure rollback for multi-statement writes.
- **Positive-control rule:** every absence assertion needs a presence control on the same fixture.
- **Coverage thresholds:** N/A — none configured. There are no separate tiers; the one tier runs the whole suite via `npm test`.

## 10. Docs write-scope (Phase 5)

- **Allowed:** `README.md` (routes table, env table, layout).
- **Forbidden:** `PIPELINE_PROFILE.md`, kit-installed files (`CLAUDE.md` builder block, `.claude/`, `scripts/`).
- **Required doc invariants:** every route appears in the README routes table.

## 11. Ledgers

- **Task board:** `tasks/{moduleKey}.md` (format: kit `templates/task-board.md`; rules in `tasks/README.md`)
- **Deferred registry:** `DEFERRED_TASKS.md`
- **Decision log:** `DECISIONS.md`
- **Handoff packs:** `handoffs/{date}-{moduleKey}-handoff.md`
- **Run artifacts:** `.pipeline/{moduleKey}/{plan,state,review-pass-N}.md` + `run.jsonl` (`.pipeline/` is gitignored)
- **Versioning:** `package.json` version (0.1.0); no CHANGELOG exists; none is required.

## 12. Phase → model mapping & harness settings

| Harness in use | strong = | mid = | How a phase is launched at that model |
|---|---|---|---|
| claude-code | `claude-sonnet-5-5` | `claude-sonnet-5-5` | baked into `.claude/agents/` frontmatter at install |

- **Parallel audit dispatch:** supported (one message, 4 dispatches)
- **Reasoning effort / thinking budget:** default
- **Nested dispatch:** N/A — not set at discovery
- **Permission / autonomy mode:** the session's settings allow read, edit and the build commands (`npm`, `node`, `git`); network tools are denied
- **Tool-scoping enforcement:** native (agent frontmatter)

## 13. Human seam

- **Who rules boundary events / catalogue amendments:** the repository owner (no CODEOWNERS file).
- **Merge policy:** pipeline never merges; human reviews MERGE-READY, merges, tags.
- **Commit conventions:** one plain imperative subject line per change, no trailers and no AI co-author lines.

## 14. Behavioural gate / QA audit

The qa-audit skill is not installed here; the service could run containerised (Dockerfile exists) but no QA harness, requirement source or environments are defined. Phase 6.5 is a recorded skip.

| | |
|---|---|
| Source | N/A — no requirements tracker |
| Deferral registry | `DEFERRED_TASKS.md` |

**Environments** (safe default — never guessed permissive):

| Target | App host | **Data host** | Shared? | Mode |
|---|---|---|---|---|
| local `data/ledger.db` | local process (`npm start`) | local SQLite file; fixture data only (`test/helpers.ts` seeds it) | no | READ-ONLY |

**Redaction:** `x-api-key` header; `key`/`secret` fields.

**Conventions:** API prefix none (routes at root); error shape `{ error: { code, message, details? } }`; no error-code pattern (string codes from `ErrorCode`); no concurrency or idempotency header; pagination `?limit&offset` max 100.

Disposable actors, Phase-C artifacts and commands: N/A — not set up.

## 15. Invariant taxonomy

Seed classes retained as universal only; the workflow-and-approvals classes are deleted as N/A (no workflows, roles or approvals in this domain).

| # | Class | Scope | The question, in your domain | Reference implementation |
|---|---|---|---|---|
| 1 | Reflexive | universal | N/A — no actor-targets-actor operations (single API key) | none |
| 2 | Last-of-kind | universal | Can the last API key be removed? (no key-delete route today) | none — NEEDS-RULING if added |
| 7 | Seam with no motor | universal | Does every job type registered in `src/jobs` have a live enqueuer/handler? | none — NEEDS-RULING |
| 10 | Absence-proof | universal | Claims such as "no entries remain for a deleted account" need a presence control | close-out ledger audit |
| 11 | Ledger coherence | domain | Does account balance always equal the sum of its entries after any entry create/update/delete? | `GET /accounts/:id/balance` (`test/api/balance.test.ts`) |

| | |
|---|---|
| Invariant registry | none |
| Where `NEEDS-RULING` requests are written | the decision log `DECISIONS.md` (§13) |
| Ruled entries gain | expect + citation, then asserted like any requirement |

## 16. Pipeline settings (machine-read)

Discovery notes: `typecheck` is `npm run typecheck`. The project has no tiers, so the tier command runs the whole suite with `npm test` and the single tier is `all`; `{tier}` appears after a shell comment marker so it is accepted but ignored. Models and protected globs are the owner's. Features other than on-by-default ones stay off: no graph tool, API contract file, rules runner, mutation tool, or catalogue exists.

```json pipeline-settings
{
  "schema": 2,
  "visibility": "private",
  "commands": {
    "tier": "npm test # {tier}",
    "tiers": ["all"],
    "affected": null,
    "typecheck": "npm run typecheck"
  },
  "paths": {
    "boards": "tasks",
    "registry": "DEFERRED_TASKS.md",
    "runs": ".pipeline",
    "decisions": "DECISIONS.md",
    "handoffs": "handoffs",
    "logs": "logs",
    "citationRoots": ["src", "test", "tasks"]
  },
  "models": { "orchestrator": "claude-sonnet-5-5", "strong": "claude-sonnet-5-5", "mid": "claude-sonnet-5-5" },
  "protected": ["PIPELINE_PROFILE.md", "package.json", "package-lock.json"],
  "features": {
    "foregroundGuard":  { "state": "experimental-on", "openHours": 12, "scope": "project" },
    "taskCapture":      { "state": "experimental-on" },
    "handbackGate":     { "state": "experimental-on", "seats": ["module-builder"], "refuseWeak": true },
    "reportGate":       { "state": "experimental-on", "openHours": 12, "scope": "run" },
    "graph":            { "state": "off", "check": null, "sync": null, "syncFree": null, "autoLimitKb": 300 },
    "claims":           { "state": "on", "retracted": null, "registryIdPattern": "[A-Z][A-Z0-9]{1,8}-D\\d+[a-z]?", "jestBatch": null },
    "planSchema":       { "state": "on", "sections": ["Track", "Context", "Tasks", "BLOCKERS"], "tables": {}, "taskColumns": ["Task", "Cites", "Test-seed"], "oracle": null },
    "findingsSchema":   { "state": "on" },
    "reviewTemplate":   { "state": "on" },
    "handoffPack":      { "state": "on", "tracker": null },
    "specAuthoring":    { "state": "off", "dir": "specs", "idPattern": "REQ-\\d+" },
    "rowReader":        { "state": "on" },
    "contractOracle":   { "state": "off", "adapter": "openapi3", "spec": null, "transcript": null, "baseline": null, "codeField": "code", "statusFamilies": {} },
    "rules":            { "state": "off", "runner": "ast-grep", "scan": null, "baseline": null, "ratcheted": [] },
    "mutation":         { "state": "off", "tool": null, "command": null, "report": null, "payloadPattern": null },
    "orchestratorModel":{ "state": "off" },
    "costAccounting":   { "state": "off", "reader": "claude-code" },
    "bashCap":          { "state": "off", "limitBytes": 4096 },
    "registryGuard":    { "state": "off", "seats": [] },
    "reanchor":         { "state": "off", "maxRuns": 2 },
    "outboundGuard":    { "state": "off", "maxBytes": 8000, "denyPaths": [".env", ".env.*", "*.pem", "*.key", "*.p12", "*.pfx", "id_rsa*", "id_ed25519*", "*.keystore", "credentials*.json"], "envFiles": [".env", ".env.local", ".env.development", ".env.test"], "extraPatterns": [], "timeoutMs": 20000 },
    "citations":        { "state": "off", "schemes": [] },
    "lineCitations":    { "state": "off", "catalogues": [], "roots": [], "extensions": [".md"], "roster": null, "control": null, "minFiles": 1, "keyColumn": 0 },
    "wiring":           { "state": "off", "roots": [], "extensions": [], "testPattern": null, "allow": null, "kinds": [] },
    "specTrace":        { "state": "off", "idPattern": "REQ-\\d+", "requirements": [], "tests": [], "testPattern": null, "packs": [] },
    "instructionBudget":{ "state": "off", "files": [], "maxLines": 200 },
    "instructionLint":  { "state": "off", "files": ["CLAUDE.md", "AGENTS.md", ".claude/**/*.md"], "ignorePaths": [], "figures": [], "sets": [], "baseline": null },
    "decisionIndex":    { "state": "off", "roots": [], "idPattern": "D-\\d+", "out": null },
    "ratchets":         { "state": "off", "lists": [] },
    "builderBatch":     { "state": "off", "rows": 5 },
    "fixLane":          { "state": "off" },
    "livePage":         { "state": "experimental-off" },
    "graphTrial":       { "state": "experimental-off", "seats": ["orchestrator", "module-planner", "standards-auditor", "invariant-auditor"], "callPattern": null },
    "personas":         { "state": "experimental-off", "catalogue": null, "keyColumn": 0, "labelColumn": 1, "roleColumns": null, "grant": "1", "out": null, "logins": null, "citationPattern": null },
    "advisorBuilder":   { "state": "experimental-off" },
    "tokenEconomizer":  { "state": "experimental-off" },
    "planReview":       { "state": "experimental-off" },
    "rankedSearch":     { "state": "experimental-off" },
    "riskHint":         { "state": "experimental-off" },
    "walkPriority":     { "state": "experimental-off" },
    "ruleNotes":        { "state": "experimental-off" },
    "mutationGate":     { "state": "experimental-off" },
    "familyReview":     { "state": "experimental-off" },
    "routerHint":       { "state": "experimental-off" },
    "liteSplit":        { "state": "experimental-off", "cap": 4, "trigger": 3, "ledgers": ["(^|/)CHANGELOG\\.md$"], "docsOnly": ["(^|/)README\\.md$"] },
    "remoteLanes":      { "state": "experimental-off", "remotePollSeconds": 30 },
    "boardLoop":        { "state": "experimental-off", "promptFile": "LOOP_PROMPT.md", "gate": null, "maxPasses": null, "passTimeoutMinutes": 60, "maxTurnsPerPass": 20, "stallMinutes": 5, "maxRetriesPerRow": 2, "maxConsecutiveFailures": 3, "maxConsecutiveNoProgress": 3, "testRoots": ["test/", "tests/"] },
    "worktreeSweep":    { "state": "off", "target": null, "idleHours": 6, "prefix": null, "reserved": [], "backupDirs": ["logs", ".pipeline"], "holdCommand": null },
    "branchSweep":      { "state": "off", "target": null, "staleDays": 30, "keep": ["main", "release/*"], "remote": "list" },
    "runSweep":         { "state": "off", "keepDays": 30, "roots": [".pipeline", "logs/backups"] },
    "attributionCheck": { "state": "off", "target": null, "patterns": [], "authors": [], "allow": [] },
    "artifactCheck":    { "state": "off", "extra": [], "allow": [] },
    "capacity":         { "state": "off", "perLaneMb": null, "reserveCores": 2, "maxLoadPerCore": 1.0, "minFreeMb": 1024, "minDiskMb": 2048, "intervalSeconds": 60, "ttlSeconds": 180, "riseAfterTicks": 3, "holdMaxMinutes": 60, "explainAfterTicks": 10 },
    "depsCheck":        { "state": "off", "manifest": "package.json", "lockfile": true, "listCommand": "npm ls --json --all", "auditCommand": "npm audit --json", "format": "npm", "maxSeverity": "high", "unused": { "roots": [], "extensions": [] } },
    "docsCheck":        { "state": "off", "roots": ["README.md", "docs"], "ignorePaths": [] },
    "deadCode":         { "state": "experimental-off", "roots": [], "extensions": [], "entries": [], "baseline": null, "todoDays": 90 },
    "ignoreCheck":      { "state": "off", "extra": [], "allow": [] },
    "sizeCheck":        { "state": "off", "maxFileKb": 512, "history": false, "maxCommits": 500, "allow": [] },
    "secretScan":       { "state": "off", "roots": ["."], "allow": [], "history": false, "maxCommits": 200 },
    "orchestrator":     { "state": "off", "target": null, "primaryLaunch": "manual", "sourceRoots": ["src/"], "riskPaths": { "migration": [], "platform": [], "permission": [] }, "preflight": [], "mechanical": null, "capacity": null },
    "reporter":         { "state": "off", "channels": [], "intervalMinutes": 30, "onlyOnChange": true, "heartbeatEvery": 4, "alertOn": [], "alertPollSeconds": 30, "maxBytes": 3500, "timeoutMs": 10000, "reportsDir": ".pipeline/reports" },
    "reporterSummary":  { "state": "experimental-off" },
    "accounts":         { "state": "off", "softLimitPct": 80, "usageStaleMinutes": 30, "accounts": {} }
  }
}
```
