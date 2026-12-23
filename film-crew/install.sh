#!/bin/bash
# Installs the film crew for Claude Code on this Mac. No internet, no admin password. Existing copies are kept.
set -euo pipefail
umask 077
here="$(cd "$(dirname "$0")" && pwd)"
c="$HOME/.claude"
keep="$HOME/.film-crew/earlier-versions/$(date +%Y-%m-%d-%H%M%S)-$$"

for f in agents/creative-director.md agents/film-editor.md agents/colorist.md skill/SKILL.md skill/tools/crewlib.py; do
  [ -f "$here/$f" ] || { echo "Missing $f. Unzip the whole folder and try again." >&2; exit 1; }
done
mkdir -p "$c/agents" "$c/skills" "$HOME/.film-crew/trees"
chmod 700 "$HOME/.film-crew"
trap 'echo "Something went wrong. Anything that was there before is in $keep" >&2' ERR

put() {  # copy $1 to $2, moving anything already there into the backup folder
  if [ -e "$2" ] || [ -L "$2" ]; then mkdir -p "$keep"; mv "$2" "$keep/"; fi
  cp -R "$1" "$2"
}
for a in creative-director film-editor colorist; do put "$here/agents/$a.md" "$c/agents/$a.md"; done
put "$here/skill" "$c/skills/film-crew"

if [ ! -e "$HOME/.film-crew/taste.md" ]; then
  if [ -f "$here/taste.md" ]; then cp "$here/taste.md" "$HOME/.film-crew/taste.md"; else cp "$here/skill/templates/taste.md" "$HOME/.film-crew/taste.md"; fi
fi

if [ -n "${CLAUDE_CONFIG_DIR:-}" ] && [ "$CLAUDE_CONFIG_DIR" != "$c" ]; then echo "Note: you use a custom Claude folder. Copy $c/agents and $c/skills/film-crew links into it."; fi
echo "Installed. Open a new Claude Code session in your film folder and type: /film-crew"
if [ -d "$keep" ]; then echo "Your previous copies are in $keep"; fi
command -v ffmpeg >/dev/null || echo "Still needed: ffmpeg"
(cd / && python3 -c "import numpy, PIL") 2>/dev/null || echo "Still needed: the Python packages numpy and pillow"
