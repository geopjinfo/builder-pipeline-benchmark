#!/usr/bin/env bash
# Arm E-smart (sixth-01): the fifth-01 arm script plus the ADDITIVE playbook check (kit REQ-2063, PR 57). The hint and
# bite-check changes of the third round are in the kit text and scripts; the install flag is the same.
# The fifth-01 script (arms/E-kit-smart.sh) read: the kit installed with --smart (kit EXPERIMENTS §31, REQ-2052 to REQ-2054, REQ-2058): the
# pipeline skill is a short router that sizes the brief (size-task) and reads one track playbook; the full pipeline
# installs beside it as full-pipeline.md and loads on demand. Default seat set, same profile as arm E (arms/E-profile),
# no --lean (fourth-01: the lean install failed its keep rule). features.reportGate stays experimental-off and the
# Stop hook is NOT armed (benchmark D184): the Track: row of the keep rules reads the router's text, not the gate.
# The kit's prefix-check line in install.log is the arm's prefix reading (REQ-2040).
set -e
REPO="$1"; KIT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO"
if [ -z "$KIT" ] || [ ! -f "$KIT/cli.js" ]; then
  echo "error: arm E-smart needs --kit <builder-pipeline checkout at the sixth-01 pin>" >&2
  exit 2
fi
node "$KIT/cli.js" unpack --tool claude-code --smart --no-experimental
cp "$HERE/E-profile/PIPELINE_PROFILE.md" "$REPO/PIPELINE_PROFILE.md"
node "$KIT/scripts/seat-models.mjs" --write
node "$KIT/scripts/seat-models.mjs"
SKILL=.claude/skills/build-module-pipeline/SKILL.md
test -f "$SKILL" || { echo "error: the kit did not install $SKILL" >&2; exit 2; }
LINES=$(wc -l < "$SKILL")
[ "$LINES" -lt 80 ] || { echo "error: $SKILL has $LINES lines; the router is under 80 (REQ-2052)" >&2; exit 2; }
for f in full-pipeline.md references/track-small.md references/track-medium.md references/track-fix.md references/track-additive.md; do
  test -f ".claude/skills/build-module-pipeline/$f" || { echo "error: the smart install lacks $f" >&2; exit 2; }
done
test ! -f .claude/settings.json || { echo "error: a project settings file is present; E-smart arms no hook" >&2; exit 2; }
echo "arm E-smart: router $LINES lines; track playbooks small, medium, fix, additive and full-pipeline.md installed; reportGate not armed (no .claude/settings.json)"
node "$KIT/scripts/prefix-check.mjs"
