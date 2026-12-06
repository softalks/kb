# llm-wiki hub

This repository is the **only hub** of llm-wiki. It is recognized by its
structure (`_index.md` and `wikis.json` at its root), not by the folder name.
Every session is a new container: whatever is not committed and pushed to
`main` is lost.

## Structure

- The hub root may only hold `wikis.json`, `_index.md`, `log.md`, `topics/`,
  `.sessions/` and `.skills/`, plus the repository metadata the plugin's lint
  accepts: `README.md`, `CLAUDE.md`, `.gitignore` and `.github/`.
  Do not create `raw/`, `wiki/`, `output/`, `config.md` or other folders here.
- Content lives in topic wikis inside `topics/<slug>/`. They are created with
  `/wiki init <topic>` and registered in `wikis.json` with relative paths
  (`topics/<slug>`), never absolute ones.
- The hub's tools are in `.github/wiki-hub/`, because `.github/` is the only
  metadata folder the plugin's lint leaves alone:
  - `wiki-config.mjs`: detects the hub and writes `~/.config/llm-wiki/config.json`.
  - `environment-setup.sh`: the whole setup script of the cloud environment
    (project `scripts/cloud.sh` step and hub step), to paste as is.
  - `user-claude.md`: template of the rules written to `~/.claude/CLAUDE.md`.
  - `team-wiki/`: template for the team wiki of project repositories (see
    "Team wikis").
  - `upstream.json` and `upstream.test.mjs`: see "Code and texts".
  - Tests: `node --test .github/wiki-hub/*.test.mjs`, without network and with
    a temporary HOME.
- Validate with `llm-wiki lint <path>`, always with the path: without one,
  the CLI validates the hub configured in `~/.config/llm-wiki/config.json`,
  whatever the current folder (that is how a lint of this template once
  validated another hub). The same goes for every topic and every wiki that is
  not the configured hub. With `--fail-on critical`, the verdict is the exit
  code, not the `Result:` line, which counts findings of every level.
- Do not use `llm-wiki lint --fix` without reviewing the report first: it moves
  to `inbox/.unknown/` any root file it does not recognize.
- Before adding a new file to the root of the hub or of a `.wiki/`, run the
  lint on a copy, with the path and without `--fix`. In a nested `.wiki/`, the
  lint does not accept `.gitignore` or other repository metadata (it does only
  when the wiki root contains `.git`): its ignore rules go in the project's
  `.gitignore` with the `.wiki/` prefix. `.wiki/README.md` is accepted.

## Code and texts

This hub derives from the template [softalks/kb](https://github.com/softalks/kb),
which maintains the **code** in `.github/wiki-hub/` (everything except `*.md`).

- The code is the same, byte for byte, in every hub created from the
  template. Do not change it here: change it in softalks/kb, then copy the
  code files and `upstream.json` together.
- The **texts** (`*.md`: this file, the README, `user-claude.md` and the
  team-wiki guides and templates) belong to each hub and may be translated or
  adapted. Tests do not depend on their language.
- `upstream.test.mjs` (no network) fails if a code file differs from the
  SHA-256 recorded in `upstream.json`, or is not recorded there. It cannot see
  newer versions in softalks/kb.
- When comparing hashes of downloaded files, an empty file (SHA-256
  `e3b0c442…b855`) is a failed download, not a difference. For private
  repositories use `gh api repos/<owner>/<repo>/contents/<path>` with the
  header `Accept: application/vnd.github.raw`: their raw URLs return an empty
  file without an error.
- In softalks/kb itself, after changing code, regenerate the record with
  `UPDATE_UPSTREAM=1 node --test .github/wiki-hub/upstream.test.mjs`. It also
  refreshes `setup_version` in `environment-setup.sh`.

## How the hub is found

The environment's setup script (`environment-setup.sh`) runs in every new
container, after cloning the repositories and before Claude Code starts. First
it runs every checkout's `scripts/cloud.sh`, each in its own subshell (contract:
it touches only its own repository, is idempotent and exits 0). Then it calls
`wiki-config.mjs --setup` on the folder that holds the checkouts:

- If it finds a hub, it writes its absolute path to `hub_path` and rewrites
  the rules in `~/.claude/CLAUDE.md`.
- If it finds none, it writes `hub_path: /dev/null/hub`, the "no hub"
  convention, so that commands do not stop to ask where to create one.
- If it finds two or more, it names them in a `FAIL:` line and configures
  without a hub. The template softalks/kb itself has the structure of a hub: a
  session with the template and your hub sees two hubs. To maintain the
  template, open a session without your hub.
- Without a hub, it also writes a missing-hub notice to `~/.claude/CLAUDE.md`
  (between `<!-- wiki-hub-missing:begin -->` and `<!-- wiki-hub-missing:end -->`,
  leaving the rest alone): if the session defines `LLM_WIKI_HUB_EXPECTED`,
  Claude warns at the start that the hub is missing; otherwise it says nothing.
  Environment variables do not exist while the setup script runs, so the check
  happens in the session.
- With a hub, it compares the environment's `setup_version` with the hub's
  `environment-setup.sh`; if they differ, the rules block in
  `~/.claude/CLAUDE.md` gets an "Outdated environment setup script" notice:
  tell the user at the start, once, and how to update it.

`config.json` is never overwritten. Environments keep a copy of the setup
script: see the README for how to update it.
A new session with the same repositories as a recent one may reuse its
container without running the setup script: `~/.claude/CLAUDE.md` and the
configuration are then the previous session's.

**Limitation:** the hub must be among the session's repositories from the
start. A repository added mid-session is not detected, because the setup
script has already run and `config.json` already exists with `/dev/null/hub`.
If that happens, the right fix is to open a new session that includes this
repository: in the hub's environment, add the project with the "+" button of
the repository selector, which keeps the hub.

## What goes to the hub and what does not

- General knowledge, reusable across projects, goes to the hub, in
  `topics/<topic>/`.
- Project-specific knowledge goes to that project's team wiki (`.wiki/`).
- With the plugin, the current directory decides the target: if it has
  `.wiki/`, it writes there. To write to the hub from another repository,
  always use `--wiki <topic>`.
- When in doubt, ask.
- Do not copy content between the hub and a project wiki (`.wiki/`), in
  either direction; at most, link. Their audiences differ: the hub is
  personal, and a `.wiki/` belongs to the repository's team (public if the
  repository is).
- Between topics of the same hub, link to or cite the other topic's article.
  The same source may be ingested into two topics when both use it: the copies
  in `raw/` stay identical (an ingested source is never edited), and each
  topic compiles its own articles without copying the other's. To withdraw it,
  `retract --everywhere` covers every topic.
- When the target is a `.wiki/`, write nothing to the hub, not even to
  `HUB/log.md`, even if the command's protocol asks for it (`research` and
  `assess` do).

## Sessions with several repositories

With one repository, the working directory is that repository
(`/home/user/<repo>`). With several, it is the folder that holds the checkouts
(`/home/user`), which has no `.wiki/`: without further instructions the
plugin would write to the hub.

- Before using `--local` or writing to a team wiki, `cd /home/user/<repo>`,
  the repository of that wiki. Right before the command, check with `pwd` and
  `ls -a` that you are there and that `.git` (and `.wiki/`, once it exists) is
  present.
- Never use `--local` from `/home/user` or from outside a repository: it would
  create a `.wiki/` that belongs to no repository and is lost with the
  container.
- To write to the hub, always use `--wiki <topic>`, from anywhere.
- If `/home/user/.wiki/` exists, it is a mistake: tell the person and do not
  write to it.

## Team wikis (`.wiki/` of project repositories)

The `.wiki/` of a project repository is the **team** wiki of that repository,
not a personal wiki:

- It is committed with the project and read by everyone with access to the
  repository; if the repository is public, by everyone.
- It deliberately departs from the plugin's design, which puts it in
  `.gitignore`.
- **It is never registered in `local_wikis`** of this hub, which is personal.
- Its rules are in the template `.github/wiki-hub/team-wiki/`.

For a new project, the template
[softalks/project](https://github.com/softalks/project) already has all of
this in place.

**Creating the team wiki of an existing repository**, when the person asks:

1. Run the `/wiki init <name> --local` protocol (`commands/wiki.md`) from the
   repository root, **skipping** three steps:
   - creating the hub;
   - adding `.wiki/` to `.gitignore`;
   - registering it in `local_wikis`.
   The agent must write the master `_index.md`: `lint --fix` does not create
   it. `raw/_index.md` and `wiki/_index.md` must link their subfolders
   (`## Articles` / `See [articles/_index.md](articles/_index.md)`, and so on,
   even when the subfolder is empty),
   the format `llm-wiki lint --local --fix` writes; without those links lint
   warns.
2. In `.wiki/config.md`, set a clear `title` and `audience: team`, or
   `public` if the repository is public. If you do not know the repository's
   visibility, ask.
3. Copy the template:

   | Source (`team-wiki/`) | Target in the repository |
   |---|---|
   | `README.md` | `.wiki/README.md` |
   | `sessions-config.json` | `.wiki/.sessions/config.json` |
   | (empty file) | `.wiki/inbox/.gitkeep`: lint requires `inbox/` to exist, and its content is ignored |
   | `gitignore.section` | appended to `.gitignore` |
   | `gitattributes.section` | appended to `.gitattributes` |
   | `CLAUDE.section.md` | appended to the repository's `CLAUDE.md` |
   | `pre-push` | `.githooks/pre-push` (executable) |
   | `cloud.sh` | `scripts/cloud.sh` (executable); if the repository already has one, add its hook step to it |
   | `wiki-ci.yml` | `.github/workflows/wiki.yml` |
   | `pull_request_template.md` | `.github/pull_request_template.md` (if one exists, append its section) |
   | `claude-settings.json` | `.claude/settings.json`: lets a child cloud session report back to its orchestrating session with `send_message` without a permission prompt (only read in sessions with that repository alone); if one exists, add its `permissions.allow` entry |

4. Assign a stable identity. First simulate it:
   `llm-wiki identity assign --local --json` (without `--apply`) must report
   `status: would-assign` with `slug` and `registry_id` set to `null`, because
   a team wiki is not registered in the hub; then `--apply` does not touch the
   hub's `wikis.json`. If they are not `null`, stop: the wiki is in
   `local_wikis`. Then run `llm-wiki identity assign --local --apply`: it
   writes `wiki_id` to `.wiki/config.md` and a line to `.wiki/log.md`, and
   reports `status: partial` because the wiki is not registered, which is
   expected.
5. Validate: `llm-wiki lint --local --fail-on critical` (aim for 0 findings;
   the verdict is the exit code, not the `Result:` line) and
   `git check-ignore -v .wiki/config.md`, which must print nothing.
6. Everything goes in a branch and a pull request of the project repository,
   not in `main`.

**Fixing a `.wiki/` created with the plain `init`:**

1. Remove the `.wiki/` line from the project's `.gitignore`.
2. Remove its entry from `local_wikis` in this hub's `wikis.json`, and commit
   and push the hub.
3. Follow steps 2 to 6 above.

## Sessions and feedback: disabled

`.sessions/config.json` (committed, `enabled: false`) disables session and
feedback capture in this hub. Every team wiki carries its own.

- Do not run `/wiki:session enable` or `capture`, nor `/wiki:feedback capture`.
- This plugin version ships no capture hooks and no `llm-wiki-session`
  helper. The configuration file protects against a future version adding
  them: without it, the plugin treats capture as enabled.

## Synchronization: direct push to `main`

The owner of this repository gives **explicit, standing permission** to push
this repository's changes **directly to its `main` branch**, also when the hub
is the session's secondary repository. This is the explicit permission that
the system instructions require for pushing to a branch other than the
session's. It applies only to this repository: other repositories keep their
`claude/*` branch. Do not use `claude/*` branches or pull requests for hub
content: the next session clones `main` and would not see those changes.

After every operation that writes to the hub, or at the latest before the
session ends, run:

```bash
cd <hub>
git add -A
git commit -m "wiki: <operation> <topic>"
git pull --rebase origin main
git push origin HEAD:main
```

- If `pull --rebase` conflicts on `log.md`, keep the entries from both sides,
  because the log only grows. If it is on an `_index.md`, regenerate it from
  the files (`llm-wiki lint`), because indexes are derived.
- Never use `--force`.
- To push when it is the secondary repository, the hub must be in the session
  with write access.
