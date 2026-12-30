# PIPELINE_PROFILE — project grounding for the builder pipeline

> Written once for the public bed (benchmark batch public-02, arm E-low: the same file as arms/public with features.lowTierAuditors experimental-on and models.low set) from the
> repository's README and its test runner, not by the kit's DISCOVERY step. The same file goes into every cell of
> this repository, for every task. It names only facts an outside developer can read in the repository.

## 1. Project identity

- **Project:** `ansible/ansible` — IT automation engine (the ansible-core package).
- **Stack:** Python 3.9+; `lib/ansible` core (modules, plugins, cli, executor, parsing, playbook, utils); tests with pytest through `bin/ansible-test`.
- **Repo layout:** `lib/ansible/` core package, `lib/ansible/modules/` and `lib/ansible/plugins/` built-in modules and plugins, `bin/` entry points, `test/units/` unit tests mirroring `lib/ansible/`, `test/integration/` targets, `changelogs/fragments/` one YAML fragment per change.
- **Architecture stance:** settled — the task is a bounded change inside the existing shape; raise a shape change as a BLOCKER, never redesign.
- **Unit of work:** one pull request described by the task text, keyed by the task's instance id.
- **Visibility:** `public`.

## 2. Commands (the agent runs these verbatim)

| Purpose | Command |
|---|---|
| Install | `pip install -e . (the image has it installed)` |
| Build / typecheck | N/A — the project has no separate typecheck step |
| Unit tests | `cd /app && PYTHONPATH=/app bin/ansible-test units --python 3.9` (the whole suite; the agent may narrow it to the files it changed) |
| Integration tests | N/A — not run inside a cell; the bed's own verifier runs the hidden tests after the cell ends |
| Lint | `bin/ansible-test sanity --python 3.9 --skip-test pylint --skip-test pslint --skip-test validate-modules --skip-test yamllint` |
| Full gate suite | the unit tests of every file the change touches, then the typecheck where one exists |
| Coverage | N/A — not measured in a cell |

## 3. Oracles — closed catalogues; consult, never extend

| Oracle | File / source | Governs |
|---|---|---|
| Task text | the task's PR description, requirements and interface list | what the change must do; names of new functions and files come from it verbatim |
| Existing tests | changelogs/fragments | the behaviours that must keep passing |
| Requirements tracker / permission catalogue / state machines | N/A — none in the repository; spec authoring stays off | — |

## 4. Protected paths — agents must never edit

| Path | Why | What to do instead |
|---|---|---|
| `PIPELINE_PROFILE.md` | grounding file | ask the human |
| dependency manifests and lock files | the cell has no network for new packages | solve the task with the code that is present |

## 5. Golden path — the template to replicate

- **Template module:** the nearest existing module of the same kind; copy its file layout, naming and test layout.
- **Scaffold recipe:** N/A — no scaffold tool; copy by hand
- **Layering rule:** keep the repository's current layering; do not move code between layers to solve a task.
- **Boundary rules:** change only the files the task needs; a new public name is added only when the task text names it.

## 6. Cross-cutting contracts (byte-identical in every module)

- **Errors:** the error types and messages the surrounding code uses.
- **Validation:** at the boundary the surrounding code validates at; do not add a new validation layer.
- **Pagination / collections:** N/A — out of the task scope
- **Idempotency / concurrency:** keep the existing behaviour.
- **Async / side effects:** keep the existing behaviour.
- **Audit / logging:** use the repository's logger; no new print or console output.
- **AuthZ:** keep the existing checks.
- **Data conventions:** as the surrounding code.

## 7. Hard invariants + reference implementations

| Id | Invariant | Reference implementation | Enforced by |
|---|---|---|---|
| I-1 | Existing tests keep passing | the test file beside the changed code | the tier command |
| I-2 | A new behaviour has a test | the nearest test of the same kind | review |

## 8. Gates — named, so findings can cite them

| Gate | Asserts | Runs in |
|---|---|---|
| `G-tests` | the unit tests of the touched areas pass | the tier command |
| `G-types` | N/A — no typecheck step | — |

## 9. Test tiers (what "green" means)

- **Unit:** pytest under `test/units/`, mirroring `lib/ansible/`; module tests mock `AnsibleModule` through `test/units/modules/utils.py`.
- **Integration:** N/A — the bed's verifier runs the hidden tests after the cell
- **Mandatory adversarial tiers:** N/A — none declared by the project
- **Positive-control rule:** every absence assertion needs a presence control on the same fixture.
- **Coverage thresholds:** N/A — not measured

## 10. Docs write-scope (Phase 5)

- **Allowed:** the documentation file the task text names, if any.
- **Forbidden:** generated documentation.
- **Required doc invariants:** N/A — none

## 11. Ledgers

- **Task board:** `tasks/<moduleKey>.md`
- **Deferred registry:** `DEFERRED_TASKS.md`
- **Decision log:** `DECISIONS.md`
- **Handoff packs:** `handoffs/<date>-<moduleKey>-handoff.md`
- **Run artifacts:** `.pipeline/<moduleKey>/` (ignored by git)
- **Versioning:** N/A — the cell ends at a diff, not a release

## 12. Phase → model mapping & harness settings

| Harness in use | strong = | mid = | How a phase is launched at that model |
|---|---|---|---|
| `claude-code` | `claude-sonnet-5-5` | `claude-sonnet-5-5` | baked into `.claude/agents/` frontmatter at install; the four auditors and the tester on `claude-haiku-5-5` (features.lowTierAuditors) |

- **Parallel audit dispatch:** supported (one message, several dispatches)
- **Reasoning effort / thinking budget:** default
- **Nested dispatch:** N/A — Claude Code subagents cannot dispatch
- **Permission / autonomy mode:** `bypassPermissions` inside the container (Harbor's default for the agent)
- **Tool-scoping enforcement:** native (agent frontmatter)

## 13. Human seam

- **Who rules boundary events / catalogue amendments:** nobody is present in a cell; a BLOCKER ends the run with the diff so far.
- **Merge policy:** the cell ends at a diff; the bed's verifier judges it.
- **Commit conventions:** no commit is needed; the diff of the working tree is the result.

## 14. Behavioural gate / QA audit

The application is not run inside a cell: the bed gives a repository at a commit and hidden tests, and the cell has no
network. The behavioural gate is waived for this bed by this sentence.

## 15. Invariant taxonomy

| # | Class | Scope | The question, in your domain | Reference implementation (the guard that holds) |
|---|---|---|---|---|
| 1 | Reflexive | universal | N/A — no actor model in a bounded code change | — |
| 2 | Last-of-kind | universal | N/A | — |
| 7 | Seam with no motor | universal | a new function the task names must have a caller or an export the task names | review |
| 10 | Absence-proof | universal | a removed behaviour is proved by a failing-then-passing test, never by the absence of a call | review |

## 16. Pipeline settings (machine-read)

```json pipeline-settings
{
  "schema": 2,
  "visibility": "public",
  "commands": {"tier":"cd /app && PYTHONPATH=/app bin/ansible-test units --python 3.9 # {tier}","tiers":["unit"],"affected":null,"typecheck":null},
  "paths": {"boards":"tasks","registry":"DEFERRED_TASKS.md","runs":".pipeline","decisions":"DECISIONS.md","handoffs":"handoffs","logs":"logs","citationRoots":["lib/ansible","test/units","changelogs/fragments","tasks"]},
  "models": {"orchestrator":"claude-sonnet-5-5","strong":"claude-sonnet-5-5","mid":"claude-sonnet-5-5","low":"claude-haiku-5-5"},
  "protected": ["PIPELINE_PROFILE.md"],
  "features": {
    "graph": {"state":"off","check":null,"sync":null,"syncFree":null,"autoLimitKb":300},
    "claims": {"state":"on","retracted":null,"registryIdPattern":"[A-Z][A-Z0-9]{1,8}-D\\d+[a-z]?","jestBatch":null},
    "planSchema": {"state":"on","sections":["Track","Context","Tasks","BLOCKERS"],"tables":{},"taskColumns":["Task","Cites","Test-seed"],"oracle":null},
    "findingsSchema": {"state":"on"},
    "reviewTemplate": {"state":"on"},
    "handoffPack": {"state":"on","tracker":null},
    "specAuthoring": {"state":"off","dir":"specs","idPattern":"REQ-\\d+"},
    "rowReader": {"state":"on"},
    "contractOracle": {"state":"off","adapter":"openapi3","spec":null,"transcript":null,"baseline":null,"codeField":"code","statusFamilies":{}},
    "rules": {"state":"off","runner":"ast-grep","scan":null,"baseline":null,"ratcheted":[]},
    "mutation": {"state":"off","tool":null,"command":null,"report":null,"payloadPattern":null},
    "orchestratorModel": {"state":"off"},
    "costAccounting": {"state":"off","reader":"claude-code"},
    "bashCap": {"state":"off","limitBytes":4096},
    "registryGuard": {"state":"off","seats":[]},
    "reanchor": {"state":"off","maxRuns":2},
    "outboundGuard": {"state":"off","maxBytes":8000,"denyPaths":[".env",".env.*","*.pem","*.key","*.p12","*.pfx","id_rsa*","id_ed25519*","*.keystore","credentials*.json"],"envFiles":[".env",".env.local",".env.development",".env.test"],"extraPatterns":[],"timeoutMs":20000},
    "citations": {"state":"off","schemes":[]},
    "lineCitations": {"state":"off","catalogues":[],"roots":[],"extensions":[".md"],"roster":null,"control":null,"minFiles":1,"keyColumn":0},
    "wiring": {"state":"off","roots":[],"extensions":[],"testPattern":null,"allow":null,"kinds":[]},
    "specTrace": {"state":"off","idPattern":"REQ-\\d+","requirements":[],"tests":[],"testPattern":null,"packs":[]},
    "instructionBudget": {"state":"off","files":[],"maxLines":200},
    "instructionLint": {"state":"off","files":["CLAUDE.md","AGENTS.md",".claude/**/*.md"],"ignorePaths":[],"figures":[],"sets":[],"baseline":null},
    "decisionIndex": {"state":"off","roots":[],"idPattern":"D-\\d+","out":null},
    "ratchets": {"state":"off","lists":[]},
    "builderBatch": {"state":"off","rows":5},
    "fixLane": {"state":"off"},
    "livePage": {"state":"experimental-off"},
    "graphTrial": {"state":"experimental-off","seats":["orchestrator","module-planner","standards-auditor","invariant-auditor"],"callPattern":null},
    "personas": {"state":"experimental-off","catalogue":null,"keyColumn":0,"labelColumn":1,"roleColumns":null,"grant":"1","out":null,"logins":null,"citationPattern":null},
    "advisorBuilder": {"state":"experimental-off"},
    "tokenEconomizer": {"state":"experimental-off"},
    "planReview": {"state":"experimental-off"},
    "rankedSearch": {"state":"experimental-off"},
    "riskHint": {"state":"experimental-off"},
    "walkPriority": {"state":"experimental-off"},
    "ruleNotes": {"state":"experimental-off"},
    "mutationGate": {"state":"experimental-off"},
    "familyReview": {"state":"experimental-off"},
    "routerHint": {"state":"experimental-off"},
    "liteSplit": {"state":"experimental-off","cap":4,"trigger":3,"ledgers":["(^|/)CHANGELOG\\.md$"],"docsOnly":["(^|/)README\\.md$"]},
    "remoteLanes": {"state":"experimental-off","remotePollSeconds":30},
    "boardLoop": {"state":"experimental-off","promptFile":"LOOP_PROMPT.md","gate":null,"maxPasses":null,"passTimeoutMinutes":60,"maxTurnsPerPass":20,"stallMinutes":5,"maxRetriesPerRow":2,"maxConsecutiveFailures":3,"maxConsecutiveNoProgress":3,"testRoots":["test/","tests/"]},
    "worktreeSweep": {"state":"off","target":null,"idleHours":6,"prefix":null,"reserved":[],"backupDirs":["logs",".pipeline"],"holdCommand":null},
    "branchSweep": {"state":"off","target":null,"staleDays":30,"keep":["main","release/*"],"remote":"list"},
    "runSweep": {"state":"off","keepDays":30,"roots":[".pipeline","logs/backups"]},
    "attributionCheck": {"state":"off","target":null,"patterns":[],"authors":[],"allow":[]},
    "artifactCheck": {"state":"off","extra":[],"allow":[]},
    "capacity": {"state":"off","perLaneMb":null,"reserveCores":2,"maxLoadPerCore":1,"minFreeMb":1024,"minDiskMb":2048,"intervalSeconds":60,"ttlSeconds":180,"riseAfterTicks":3,"holdMaxMinutes":60,"explainAfterTicks":10},
    "depsCheck": {"state":"off","manifest":"package.json","lockfile":true,"listCommand":"npm ls --json --all","auditCommand":"npm audit --json","format":"npm","maxSeverity":"high","unused":{"roots":[],"extensions":[]}},
    "docsCheck": {"state":"off","roots":["README.md","docs"],"ignorePaths":[]},
    "deadCode": {"state":"experimental-off","roots":[],"extensions":[],"entries":[],"baseline":null,"todoDays":90},
    "ignoreCheck": {"state":"off","extra":[],"allow":[]},
    "sizeCheck": {"state":"off","maxFileKb":512,"history":false,"maxCommits":500,"allow":[]},
    "secretScan": {"state":"off","roots":["."],"allow":[],"history":false,"maxCommits":200},
    "pinCheck": {"state":"off","files":["*.md","*.mdc","*.txt","*.toml","*.sh","*.ps1"],"allow":[]},
    "measuredLine": {"state":"off","file":"CHANGELOG.md","since":null},
    "orchestrator": {"state":"off","target":null,"primaryLaunch":"manual","sourceRoots":["src/"],"riskPaths":{"migration":[],"platform":[],"permission":[]},"preflight":[],"mechanical":null,"capacity":null},
    "reporter": {"state":"off","channels":[],"intervalMinutes":30,"onlyOnChange":true,"heartbeatEvery":4,"alertOn":[],"alertPollSeconds":30,"maxBytes":3500,"timeoutMs":10000,"reportsDir":".pipeline/reports"},
    "reporterSummary": {"state":"experimental-off"},
    "progressReport": {"state":"off"},
    "mediumTrack": {"state":"experimental-off","maxFiles":6},
    "soloTrack": {"state":"experimental-off","maxFiles":2},
    "foregroundGuard": {"state":"on","openHours":12,"scope":"run"},
    "sessionBuilds": {"state":"experimental-off"},
    "explorers": {"state":"experimental-off","maxExplorers":4},
    "handbackGate": {"state":"on","seats":["module-builder"],"refuseWeak":true},
    "lowTierAuditors": {"state":"experimental-on","seats":["standards-auditor","security-auditor","vuln-auditor","invariant-auditor","module-tester"]},
    "reportGate": {"state":"on","openHours":12,"scope":"run"},
    "taskCapture": {"state":"on"},
    "planApproval": {"state":"off","tracks":["FULL","ADDITIVE"]},
    "usageWindows": {"state":"experimental-off","resumeHoldMaxMinutes":300},
    "accounts": {"state":"off","softLimitPct":80,"usageStaleMinutes":30,"accounts":{}}
  }
}
```
