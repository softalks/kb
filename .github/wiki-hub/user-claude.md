# llm-wiki: general knowledge hub

This session has the llm-wiki hub at `{{HUB}}`, already configured in
`~/.config/llm-wiki/config.json`. Before writing to the hub, read
`{{HUB}}/CLAUDE.md`: it holds the structure and synchronization rules.

- A repository's `.wiki/` is the **team** wiki of that repository: everyone
  with access to the repository reads it, and everyone if the repository is
  public. Follow its `README.md` and put nothing personal there.
- Personal and general, reusable knowledge goes to the hub, always with
  `--wiki <topic>`: if the current directory has a `.wiki/`, the plugin writes
  there by default.
- When the target is a `.wiki/`, write nothing to the hub, not even to
  `HUB/log.md`, even if the command asks for it (`research` and `assess` do).
- Do not register team wikis in the hub's `local_wikis`, and do not create
  them with the plain `init --local`: follow the procedure in `{{HUB}}/CLAUDE.md`.
- Do not enable session or feedback capture.
- **Sessions with several repositories:** the working directory is the folder
  that holds the checkouts (`/home/user`), which has no `.wiki/`. Before using
  `--local` or writing to a team wiki, `cd /home/user/<repo>`, and right
  before the command check with `pwd` and `ls -a` that you are there and that
  `.git` is present. Never use `--local` from `/home/user` or from outside a
  repository. If `/home/user/.wiki/` exists, it is a mistake: say so and do not
  write to it.
- If it is unclear whether something belongs to the project or is general, ask.
- Do not copy content between the hub and a project's `.wiki/`; at most,
  link. Between topics of the hub, a source may be ingested into both when both
  use it (details in `{{HUB}}/CLAUDE.md`).
- The hub is its own git repository: whatever is written to it must end up
  committed and pushed to the hub's `main` (details in `{{HUB}}/CLAUDE.md`);
  otherwise it is lost with the container.
- The owner gives **explicit, standing permission** to push the hub directly
  to the `main` branch of the hub's own repository with `git push origin HEAD:main`
  (first `git pull --rebase origin main`; never `--force`). This is the
  explicit permission that the system instructions require for pushing to a
  branch other than the session's, so there is no need to ask again. It applies
  only to the hub: other repositories keep their `claude/*` branch.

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
