#!/usr/bin/env bash
# Arm E-plan (fourth-01): the delegation shape (kit EXPERIMENTS §29, REQ-2043 to REQ-2045). The kit installs with
# --experimental (the module-explorer persona), the profile arms/E-profile-plan sets sessionBuilds, explorers and
# handbackGate experimental-on, and this script arms the SubagentStop hook in the project's .claude/settings.json.
set -e
REPO="$1"; KIT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO"
if [ -z "$KIT" ] || [ ! -f "$KIT/cli.js" ]; then
  echo "error: arm E-plan needs --kit <builder-pipeline checkout at the fourth-01 pin>" >&2
  exit 2
fi
node "$KIT/cli.js" unpack --tool claude-code --experimental
cp "$HERE/E-profile-plan/PIPELINE_PROFILE.md" "$REPO/PIPELINE_PROFILE.md"
node "$KIT/scripts/seat-models.mjs" --write
node "$KIT/scripts/seat-models.mjs"
test -f .claude/agents/module-explorer.md || { echo "error: module-explorer.md was not installed (--experimental)" >&2; exit 2; }
test -f .claude/hooks/handback-gate.cjs || { echo "error: the kit did not copy .claude/hooks/handback-gate.cjs" >&2; exit 2; }
cat > .claude/settings.json <<'JSON'
{
  "hooks": {
    "SubagentStop": [
      { "matcher": "module-builder",
        "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/handback-gate.cjs\"" }] }
    ]
  }
}
JSON
echo "arm E-plan: handback-gate armed in .claude/settings.json; sessionBuilds, explorers, handbackGate experimental-on"
node "$KIT/scripts/prefix-check.mjs"
