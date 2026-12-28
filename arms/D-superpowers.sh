#!/usr/bin/env bash
# Arm D: obra/superpowers at a pinned tag, installed repository-local.
#
# Source read on 2026-11-18:
#   README  https://github.com/obra/superpowers  (install section, "The Basic Workflow")
#   Tags    git ls-remote --tags https://github.com/obra/superpowers.git  (latest stable: v7.0.2, 2026-11-03)
# The README documents only the plugin route for Claude Code (`/plugin install superpowers@claude-plugins-official`).
# A plugin install writes under ~/.claude (plugin cache and settings) and the arms share one machine and one user,
# so that route is forbidden here. The plugin is nothing more than a `skills/` folder plus a SessionStart hook
# that pastes skills/using-superpowers/SKILL.md into the context; both have a project-local equivalent:
#   - skills/*  -> .claude/skills/*   Claude Code discovers project skills there and offers them to the Skill tool
#                                      under their folder names (brainstorming, writing-plans, ... without the
#                                      `superpowers:` plugin prefix the skill texts use).
#   - the hook  -> a CLAUDE.md section that tells the agent to read using-superpowers first. A project
#                  .claude/settings.json hook would also work, but the harness pins its own settings file and the
#                  plugin's hook script keys on CLAUDE_PLUGIN_ROOT, so a plain instruction is the robust form.
# The clone is shallow, at the tag, into a temporary folder inside the repository that is removed afterwards.
# Re-running replaces the skills folder and leaves the CLAUDE.md section in place (guarded by a marker).
set -e
REPO="$1"
TAG="v7.0.2"
cd "$REPO"

TMP="$REPO/.arm-tmp-superpowers"
rm -rf "$TMP"
git clone --quiet --depth 1 --branch "$TAG" https://github.com/obra/superpowers.git "$TMP"
mkdir -p .claude/skills
for d in "$TMP"/skills/*/; do
  name="$(basename "$d")"
  rm -rf ".claude/skills/$name"
  cp -R "$d" ".claude/skills/$name"
done
rm -rf "$TMP"

MARK="<!-- arm:superpowers -->"
if ! { [ -f CLAUDE.md ] && grep -qF "$MARK" CLAUDE.md; }; then
  # Append (never overwrite): arm J runs this after the kit has written its own CLAUDE.md.
  [ -f CLAUDE.md ] && printf '\n' >> CLAUDE.md
  cat >> CLAUDE.md <<MD
$MARK
## Superpowers (project-local install, obra/superpowers ${TAG})

The Superpowers skills are installed under \`.claude/skills/\`. Before any other action, read
\`.claude/skills/using-superpowers/SKILL.md\` and follow it: invoke the relevant skill with the Skill tool
before responding or exploring. Skill texts name skills as \`superpowers:<name>\`; here they are registered as
plain \`<name>\` (for example \`brainstorming\`, \`writing-plans\`, \`executing-plans\`, \`test-driven-development\`,
\`requesting-code-review\`, \`verification-before-completion\`).
MD
fi

echo "ARM_VERSION=superpowers@${TAG}"
