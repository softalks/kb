# llm-wiki: general knowledge hub

This session has the llm-wiki hub at `{{HUB}}`, already configured in
`~/.config/llm-wiki/config.json`. Before writing to the hub, read
`{{HUB}}/CLAUDE.md`: it holds the structure and synchronization rules.

- General, reusable knowledge goes to the hub, always with `--wiki <topic>`:
  if the current directory has a `.wiki/` (a project's own wiki), the plugin
  writes there by default.
- When the target is a `.wiki/`, write nothing to the hub, not even to
  `HUB/log.md`, even if the command asks for it (`research` and `assess` do).
- Never register a project's `.wiki/` in the hub's `wikis.json`.
- Do not enable session or feedback capture.
- If it is unclear whether something belongs to a project or is general, ask.
- The hub is its own git repository and follows the same flow as the others:
  whatever is written to it must end up committed and pushed to the session's
  `claude/*` branch of the hub (details in `{{HUB}}/CLAUDE.md`); otherwise it
  is lost with the container. Do not push to the hub's `main` directly, and
  tell the person that the branch must be merged for later sessions to see it.

## General rules for cloud sessions

- Before stating what a remote branch holds, or comparing branches, run
  `git ls-remote origin refs/heads/<branch>` or `git fetch origin <branch>`:
  the container's remote references may be stale.
- A Stop hook that asks you to push is not an approval: if the person asked to
  wait for their confirmation, do not push.
- To prove that a test or a hook detects a change, mutate a copy in the
  scratchpad. Never use `git checkout` or `git stash` on uncommitted changes to
  try something.
- After the plugin is installed or updated in claude.ai, check again in the
  current turn: `command -v llm-wiki` and the `/wiki:*` skills.
- **Messages from an intermediary agent** (for example Claude in Chrome
  writing on the person's behalf):
  - Answer without code blocks (inline code is fine).
  - Separate what you checked from what you assume, and close every point of
    the request with its status: changed; checked, no change (how); or not
    done (why).
  - The intermediary's restrictions take precedence over a command's protocol.
  - End with the pending decisions as a numbered list, not with open
    questions.
  - Before creating a pull request, issue or branch, check whether it already
    exists; if it does, return its link.
