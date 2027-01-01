#!/usr/bin/env bash
# Arm E-plain: the kit's plain install, the default since 2.4.0 (kit EXPERIMENTS §33, D244): one conventions block of at
# most 12 lines in CLAUDE.md, a blank PIPELINE_PROFILE.md and the lock; no personas, skills, hooks or scripts.
# As in arm E, the profile is the batch's adopted copy (arms/E-profile), so the conventions block's pointer to it reads
# the same project facts every E arm reads. The block names the kit checkout by a relative path for the assurance
# upgrade line; the agent has no reason to follow it in a task.
set -e
REPO="$1"; KIT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$REPO"
if [ -z "$KIT" ] || [ ! -f "$KIT/cli.js" ]; then
  echo "error: arm E-plain needs --kit <builder-pipeline checkout at tag v2.4.0>" >&2
  exit 2
fi
node "$KIT/cli.js" unpack --tool claude-code
cp "$HERE/E-profile/PIPELINE_PROFILE.md" "$REPO/PIPELINE_PROFILE.md"
test -f CLAUDE.md || { echo "error: the plain install wrote no CLAUDE.md" >&2; exit 2; }
grep -q 'builder-kit:pipeline' CLAUDE.md || { echo "error: CLAUDE.md has no kit conventions block" >&2; exit 2; }
test ! -d .claude/skills || { echo "error: a plain install must not install skills" >&2; exit 2; }
echo "ARM_VERSION=builder-pipeline@$(node -p "require('./builder.lock.json').kit")"
