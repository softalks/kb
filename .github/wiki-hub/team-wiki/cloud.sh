#!/usr/bin/env bash
# Prepares this repository in a Claude Code cloud container. Template from the
# llm-wiki hub (softalks/kb); copy it to scripts/cloud.sh in the project.
#
# The environment's setup script runs it once per new container, from the
# folder that holds the checkouts (bash <repo>/scripts/cloud.sh). It only
# touches this repository, is idempotent and always exits 0: a failed setup
# script keeps the session from starting. The last line starts with OK: or FAIL:.
#
# Team wiki: enables the .githooks/pre-push hook (git config core.hooksPath).
# It never replaces a different core.hooksPath that is already set.

repo=$(cd "$(dirname "$0")/.." 2>/dev/null && pwd) || { echo "FAIL: cannot enter the repository of $0"; exit 0; }
g() { git -C "$repo" -c safe.directory="$repo" "$@"; }

if [ "$(g rev-parse --show-toplevel 2>/dev/null)" != "$repo" ]; then
  echo "FAIL: $repo is not the root of a git checkout; nothing done"
elif [ ! -f "$repo/.githooks/pre-push" ]; then
  echo "OK: $repo has no .githooks/pre-push; nothing to enable"
else
  current=$(g config --local --get core.hooksPath)
  case "$current" in
    .githooks) echo "OK: $repo: core.hooksPath is already .githooks" ;;
    "") if g config --local core.hooksPath .githooks; then
          echo "OK: $repo: core.hooksPath set to .githooks (team wiki pre-push hook)"
        else
          echo "FAIL: $repo: could not set core.hooksPath"
        fi ;;
    *) echo "FAIL: $repo: core.hooksPath is already '$current'; left unchanged, so the team wiki hook is not active" ;;
  esac
fi
exit 0
