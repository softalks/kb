#!/usr/bin/env bash
# Setup script for Claude Code cloud environments (llm-wiki hub template,
# softalks/kb). Paste this WHOLE file as the environment's setup script.
# Environments keep a copy: when this file changes, paste it again (or apply
# it with update_environment from a session that runs in that environment).
#
# It runs as root in every new container, after the repositories are cloned
# and before Claude Code starts, in the folder that holds the checkouts.
#  1. Project preparation: runs every checkout's scripts/cloud.sh, each in its
#     own subshell, and reports each one. Contract for a scripts/cloud.sh: it
#     touches only its own repository, is idempotent and exits 0.
#  2. llm-wiki hub: if a checkout is the hub, configures it
#     (.github/wiki-hub/wiki-config.mjs --setup). Otherwise configures "no hub"
#     and adds a missing-hub notice to ~/.claude/CLAUDE.md, which Claude shows
#     only if the session defines LLM_WIKI_HUB_EXPECTED, a plain switch (any
#     value, e.g. 1; the environment's variables do not exist while this
#     script runs, but do in the session).
# It does not depend on nullglob and always exits 0, because a failed setup
# script keeps the session from starting: problems go to lines with FAIL:.

# Version of this script: the first 12 hex digits of the SHA-256 of this file
# with the value below left empty (a test keeps it in sync). When the hub is
# present, wiki-config.mjs compares it with the hub's own copy of this file and
# tells Claude to warn the user if the environment's copy is outdated.
setup_version="021086d2eb23"

# --- 1. Project preparation -------------------------------------------------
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

# --- 2. llm-wiki hub ---------------------------------------------------------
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
  # Missing-hub notice: present exactly when ~/.claude/CLAUDE.md has no hub rules.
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

- If it prints a value, this environment expects a hub. Tell the user right
  away that the hub is missing and that whatever would go to the hub in this
  session is lost with the container. Ask them to
  open a new session in this environment and add the project with the "+"
  button of the repository selector, which keeps the hub (a click, Enter or
  Shift+click replaces it); if there are several hubs, with only one of them.
  Do not create a hub to work around it.
- If it prints nothing, say nothing about this.
$e
EOF
    } > "$m"
    echo "OK: missing-hub notice written to $m (shown only if LLM_WIKI_HUB_EXPECTED is set)"
  fi
else
  echo "OK: CLAUDE_CODE_REMOTE is not 'true'; the hub is not touched"
fi
exit 0
