#!/usr/bin/env bash
# Arm E-smart (fourth round, kit specs/pipeline-smart-4.spec.md REQ-2065 to REQ-2069, AM-26 to AM-29, D203 to D207):
# the sixth-01 arm script (arms/E-kit-smart-3.sh: unpack --smart on the default install, the E seat set, no --lean) with
# the four smart-4 keys on and their hooks armed, which the three earlier smart arms never did:
#   features.foregroundGuard experimental-on, scope project: the PreToolUse hook pins run_in_background: false on every
#     Task or Agent call that leaves it out (AM-26); 17 of 113 third-bed dispatches left it out and all ran in the
#     background, six seats were stopped at the headless ten-minute wait and three of the seven pooled misses follow.
#   features.taskCapture experimental-on: the UserPromptSubmit hook writes the task prompt byte for byte to
#     logs/tasks/<session>.md and .pipeline/task.md; the router appends it to the brief (REQ-2065).
#   features.handbackGate experimental-on (refuseWeak): the SubagentStop hook refuses a builder hand-back without the
#     test, bite-check and files-changed lines or with a WEAK line (kit REQ-2045, REQ-2059).
#   features.reportGate experimental-on, scope run: the Stop hook blocks a stop while a seat runs and requires the
#     Track:, Phases:, HANDBACK: and WALK n: lines of an open run (AM-28). Benchmark D184 kept this gate off in the
#     earlier smart batches so that the Track: rule read the router's text; this batch measures the gate itself, so the
#     Track: shape rule is read on the transcript's last message before the gate's continuation (the reader records
#     stop-hook continuations per cell).
# The settings block below is the kit's own (adapters/claude-code.md, hooksSettings()): the hook entries the four keys
# need, plus env CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH 1 and CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS 3600000 (AM-27: the
# headless drain wait, 600 s by default; 0 is no wait, measured on 2.1.356). The harness passes the project settings
# (--setting-sources project). Profile arms/E-profile-smart-4 = arms/E-profile plus the four keys.
# The install checks: the router under 90 lines (AM-29), the five playbooks, the four hooks, handback-check present.
set -e
REPO="$1"; KIT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO"
if [ -z "$KIT" ] || [ ! -f "$KIT/cli.js" ]; then
  echo "error: arm E-smart needs --kit <builder-pipeline checkout at the batch's pin>" >&2
  exit 2
fi
node "$KIT/cli.js" unpack --tool claude-code --smart --no-experimental
cp "$HERE/E-profile-smart-4/PIPELINE_PROFILE.md" "$REPO/PIPELINE_PROFILE.md"
node "$KIT/scripts/seat-models.mjs" --write
node "$KIT/scripts/seat-models.mjs"
SKILL=.claude/skills/build-module-pipeline/SKILL.md
test -f "$SKILL" || { echo "error: the kit did not install $SKILL" >&2; exit 2; }
LINES=$(wc -l < "$SKILL")
[ "$LINES" -lt 90 ] || { echo "error: $SKILL has $LINES lines; the router is under 90 (AM-29)" >&2; exit 2; }
for f in full-pipeline.md references/track-small.md references/track-medium.md references/track-fix.md references/track-additive.md; do
  test -f ".claude/skills/build-module-pipeline/$f" || { echo "error: the smart install lacks $f" >&2; exit 2; }
done
for h in foreground-guard.cjs task-capture.cjs handback-gate.cjs report-gate.cjs hook-trust.cjs; do
  test -f ".claude/hooks/$h" || { echo "error: the kit did not copy .claude/hooks/$h" >&2; exit 2; }
done
test -f "$KIT/scripts/handback-check.mjs" || { echo "error: the kit has no scripts/handback-check.mjs (REQ-2067)" >&2; exit 2; }
grep -q '"taskCapture"' PIPELINE_PROFILE.md || { echo "error: the profile has no taskCapture key" >&2; exit 2; }
mkdir -p .claude
cat > .claude/settings.json <<'JSON'
{
  "env": { "CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1", "CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS": "3600000" },
  "hooks": {
    "UserPromptSubmit": [
      { "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/task-capture.cjs\"" }] }
    ],
    "PreToolUse": [
      { "matcher": "ScheduleWakeup|CronCreate|Monitor|Task|Agent",
        "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/foreground-guard.cjs\"" }] }
    ],
    "SubagentStop": [
      { "matcher": "module-builder",
        "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/handback-gate.cjs\"" }] }
    ],
    "Stop": [
      { "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/report-gate.cjs\"" }] }
    ]
  }
}
JSON
echo "arm E-smart (smart-4): router $LINES lines; playbooks installed; foregroundGuard (project), taskCapture, handbackGate, reportGate (run) armed in .claude/settings.json; wait ceiling 3600000"
node "$KIT/scripts/prefix-check.mjs"
