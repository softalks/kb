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
  `--local` or writing to a team wiki, `cd /home/user/<repo>`. Never use
  `--local` from `/home/user` or from outside a repository. If
  `/home/user/.wiki/` exists, it is a mistake: say so and do not write to it.
- If it is unclear whether something belongs to the project or is general, ask.
- Do not copy content between wikis; at most, link.
- The hub is its own git repository: whatever is written to it must end up
  committed and pushed to the hub's `main` (details in `{{HUB}}/CLAUDE.md`);
  otherwise it is lost with the container.
- The owner gives **explicit, standing permission** to push the hub directly
  to the `main` branch of the hub's own repository with `git push origin HEAD:main`
  (first `git pull --rebase origin main`; never `--force`). This is the
  explicit permission that the system instructions require for pushing to a
  branch other than the session's, so there is no need to ask again. It applies
  only to the hub: other repositories keep their `claude/*` branch.
