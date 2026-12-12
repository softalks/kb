#!/usr/bin/env bash
# llm-wiki hub: the whole setup script of a cloud environment, pasted as is
# (see the README). Runs as root in every new container, in the folder that
# holds the checkouts, before Claude Code starts.
# Configures the hub if a checkout is one; otherwise configures "no hub".
# Never depends on nullglob and always exits 0: problems go to FAIL: lines.

if [ "$CLAUDE_CODE_REMOTE" = "true" ]; then
  t=""
  for f in */.github/wiki-hub/wiki-config.mjs; do [ -f "$f" ] && { t=$f; break; }; done
  if [ -n "$t" ]; then
    node "$t" --setup "$PWD" ||
      echo "FAIL: wiki-config.mjs --setup exited with an error"
  else
    c="$HOME/.config/llm-wiki/config.json"; mkdir -p "${c%/*}"
    ( set -C; printf '{\n  "hub_path": "/dev/null/hub"\n}\n' > "$c" ) 2>/dev/null
    echo "OK: no checkout carries the hub; configured without a hub"
  fi
else
  echo "OK: CLAUDE_CODE_REMOTE is not 'true'; the hub is not touched"
fi
exit 0
