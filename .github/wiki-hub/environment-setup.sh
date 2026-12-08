#!/usr/bin/env bash
# llm-wiki hub template (softalks/kb): the whole setup script of a cloud
# environment, pasted as is (see the README). Runs as root in every new
# container, in the folder that holds the checkouts, before Claude Code starts.
#  1. Runs every checkout's scripts/cloud.sh in its own subshell (contract:
#     touches only its repository, is idempotent, exits 0).
#  2. Configures the hub if a checkout is one; otherwise "no hub" plus a
#     missing-hub notice in ~/.claude/CLAUDE.md, shown only if the session's
#     LLM_WIKI_HUB_EXPECTED is set and not 0 (a plain switch).
# Never depends on nullglob and always exits 0: problems go to FAIL: lines.
# setup_version: first 12 hex digits of the SHA-256 of this file with the
# value left empty; wiki-config.mjs compares it with the hub's copy.
setup_version="fde2586bf99b"

# 1. Project preparation
n=0
for s in */scripts/cloud.sh; do
  [ -f "$s" ] || continue
  n=$((n + 1))
  echo "Preparing the container with $s"
  ( bash "$s" )
  status=$?
  [ "$status" -eq 0 ] || echo "FAIL: $s exited with $status; its repository starts without its preparation."
done
[ "$n" -gt 0 ] || echo "No checkout with scripts/cloud.sh in $PWD: nothing to prepare."

# 2. llm-wiki hub
if [ "$CLAUDE_CODE_REMOTE" = "true" ]; then
  t=""; why="no repository of this session is an llm-wiki hub"
  for f in */.github/wiki-hub/wiki-config.mjs; do [ -f "$f" ] && { t=$f; break; }; done
  if [ -n "$t" ]; then
    LLM_WIKI_SETUP_VERSION=$setup_version node "$t" --setup "$PWD" || {
      echo "FAIL: wiki-config.mjs --setup exited with an error"
      why="the hub setup failed (several repositories of this session are hubs, or an error)"; }
  else
    c="$HOME/.config/llm-wiki/config.json"; mkdir -p "${c%/*}"
    ( set -C; printf '{\n  "hub_path": "/dev/null/hub"\n}\n' > "$c" ) 2>/dev/null
    echo "OK: no checkout carries the hub; configured without a hub"
  fi
  # Notice present exactly when ~/.claude/CLAUDE.md has no hub rules.
  m="$HOME/.claude/CLAUDE.md"; b="<!-- wiki-hub-missing:begin -->"; e="<!-- wiki-hub-missing:end -->"
  rest=""
  [ -f "$m" ] && rest=$(awk -v b="$b" -v e="$e" '$0==b{s=1} !s{print} $0==e{s=0}' "$m")
  if printf '%s\n' "$rest" | grep -qxF "<!-- wiki-hub:begin -->"; then
    if grep -qxF "$b" "$m"; then printf '%s\n' "$rest" > "$m"; fi
  else
    mkdir -p "${m%/*}"
    { [ -n "$rest" ] && printf '%s\n\n' "$rest"; cat <<EOF
$b
# llm-wiki: no hub in this session

llm-wiki is configured without a hub: $why.

At the start of the session, before anything else, run
\`printenv LLM_WIKI_HUB_EXPECTED\`:

- If it prints a value other than 0, this environment expects a hub. Tell
  the user right away that the hub is missing and that whatever would go to
  the hub in this session is lost with the container. Ask them to open a new
  session in this environment and add the project with the "+" button of the
  repository selector, which keeps the hub (a click, Enter or Shift+click
  replaces it); if there are several hubs, with only one of them. Do not
  create a hub to work around it.
- If it prints nothing or 0, say nothing about this.
$e
EOF
    } > "$m"
    echo "OK: missing-hub notice written to $m (shown only if LLM_WIKI_HUB_EXPECTED is set)"
  fi
else
  echo "OK: CLAUDE_CODE_REMOTE is not 'true'; the hub is not touched"
fi
exit 0
