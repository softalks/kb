# llm-wiki: configures the hub in every new container. The logic lives in the hub
# repository (.github/wiki-hub/wiki-config.mjs). Independent of nullglob. Always exits 0.
if [ "$CLAUDE_CODE_REMOTE" = "true" ]; then
  t=""
  for f in */.github/wiki-hub/wiki-config.mjs; do [ -f "$f" ] && { t=$f; break; }; done
  if [ -n "$t" ]; then
    node "$t" --setup "$PWD" || echo "FAIL: wiki-config.mjs --setup exited with an error"
  else
    c="$HOME/.config/llm-wiki/config.json"; mkdir -p "${c%/*}"
    ( set -C; printf '{\n  "hub_path": "/dev/null/hub"\n}\n' > "$c" ) 2>/dev/null
    echo "OK: no checkout carries the hub; configured without a hub"
  fi
else
  echo "OK: CLAUDE_CODE_REMOTE is not 'true'; nothing is touched"
fi
exit 0
