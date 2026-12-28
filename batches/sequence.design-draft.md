# Design draft: the sequence measurement on the third bed

Draft, 20 Nov 2026 23:30Z, written while George decides what follows the saturated stage V1
(`third-01.prereg.md`, status section). Nothing here is registered; a pre-registration follows the decision.

## The idea

Three beds of bounded tasks are saturated (full-01, hard-01, third-V1: a Sonnet-class bare agent solves a well-stated
backend change in about 12 turns). The kit's claim is not "solves one task" but "keeps a codebase consistent over
many changes": specs, decisions, conventions, tests that stay green. The sequence measurement reads that claim
directly. One cell is no longer (arm, task, seed) but (arm, seed): the ten tasks T26 to T35 run in order, in one
repository, each step in a fresh agent session that sees only the project as the previous step left it and the next
task's prompt. After every step the grader runs the new task's hidden tests and every earlier task's hidden tests
that are still valid at that step, plus the visible suite and the typecheck.

## What is measured

| Id | Statistic | Reading |
|---|---|---|
| S1 | Steps solved: of the ten steps, how many pass their own hidden tests at the step end | the per-task solved rate, as before |
| S2 | Carried: at the end of the sequence, how many of the 65 hidden tests that remain valid pass | the consistency claim; the primary statistic |
| S3 | Regressions: hidden tests of an earlier task that passed at their step and fail later, counted once per test, with the step that broke them | where the method does or does not protect earlier work |
| S4 | Convention drift: at the end, the structural checks of T26 (every route declares its access), T28 (every service audits and publishes), T35 (no repository counts another table), T33 (no module-local date code) on the whole project | whether the rules introduced by a step hold for code written in later steps |
| S5 | Cost, turns and wall time per step and per sequence; patch growth (lines added over the sequence against the reference union) | the price of the method |

Pairing: the same (seed) across arms, as PT1 and PT2 pair by task. Ten tasks become ten steps of one cell, so one
sequence is one observation; five seeds give five per arm. The interval is a bootstrap over seeds, which is wide.
Ten seeds (ten sequences per arm) is the honest minimum if S2 is to carry a verdict; the cost table below uses both.

## Feasibility facts (checked 20 Nov 2026)

- The ten reference patches do not compose as text. Applied in order with `git apply --3way` on the base, T26 to
  T30 and T32 apply clean; T31, T33, T34 and T35 conflict in nine files, all services two tasks touch (transfers
  T29/T31, recurring-rules T29/T33/T34, webhooks T32/T34, the six delete guards T27/T28/T35, `modules/index.ts`
  T32/T33). A sequence reference must be built by hand once, step by step, and is the oracle for which hidden tests
  stay valid at each step (a test the sequence reference itself fails at step k is superseded at step k, not a
  regression). That is one day of work, less than nine new tasks.
- Hidden tests that encode a step's exact counts may change later on purpose: T28's webhook dispatch counts change
  under T32's retries; T29's `lockedRules` field survives T33 and T34 only if the reference keeps it. The sequence
  reference decides, and `hidden-notes.md` records each superseded test with the step.
- Order: the authored order T26 to T35 is one order. A second order (for example T33, T35, T26, T28, T27, T29, T30,
  T34, T31, T32) separates "the order helped" from "the method helped"; two orders double the authoring of the
  sequence reference and are a stage-two question.
- Harness: a `sequence` key in the manifest (`steps: ["T26", ...]`); the worker keeps the repository between steps
  and starts a fresh `claude -p` per step (same caps per step as V1; a sequence budget of 10 times the step budget);
  the grader runs `hidden/` of the current step and of every earlier step filtered by the validity table; stats
  gains S1 to S5. The kit arm's state files (`DECISIONS.md`, `specs/`, `tasks/`) carry over between steps, which is
  the point.

## Cost at V1 prices

| Arms | Seeds | Sequences | Bare steps (0.30 USD) | Kit steps (about 2 to 3 USD at hard-01 prices) | Notional total |
|---|---|---|---|---|---|
| A, B, E | 5 | 15 | 100 | 50 | about 130 to 180 USD |
| A, B, D, E, E+ | 5 | 25 | 150 | 100 | about 250 to 350 USD |
| A, B, D, E, E+ | 10 | 50 | 300 | 200 | about 500 to 700 USD |

A V1-like gate first: arm A alone, 5 sequences (about 15 USD). If arm A carries every valid hidden test to the end
with no regression, the sequence does not separate arms either, and the result is reported as such before any kit
cell runs.

## What it would not show

- One order, one project, one model tier. A bare agent that keeps everything green ends the accuracy question for
  this kind of work at this tier; the cost and quality secondaries (S4, S5, judge) remain.
- Ten steps are a short project. Team metrics stay out of scope (D124).
