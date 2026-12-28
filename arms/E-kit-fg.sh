#!/usr/bin/env bash
# Arm E-fg (fourth-01): the kit as in arm E with the foreground guard on (kit EXPERIMENTS §26 and §28, REQ-2022,
# REQ-2033). The profile arms/E-profile-fg sets features.foregroundGuard experimental-on with scope "project", and
# this script arms the hook in the project's .claude/settings.json, which the harness passes as a setting source
# (--setting-sources project). The hook denies a timer tool call and a seat dispatch with run_in_background.
set -e
REPO="$1"; KIT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
BENCH_E_PROFILE=E-profile-fg bash "$HERE/E-kit.sh" "$REPO" "$KIT"
cd "$REPO"
test -f .claude/hooks/foreground-guard.cjs || { echo "error: the kit did not copy .claude/hooks/foreground-guard.cjs" >&2; exit 2; }
mkdir -p .claude
cat > .claude/settings.json <<'JSON'
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "ScheduleWakeup|CronCreate|Monitor|Task|Agent",
        "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/foreground-guard.cjs\"" }] }
    ]
  }
}
JSON
echo "arm E-fg: foreground-guard armed in .claude/settings.json (scope project)"
