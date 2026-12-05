<!-- team-wiki:begin (llm-wiki hub template) -->
## Team wiki (`.wiki/`)

`.wiki/` is the **team** wiki of this repository. It is committed with the
project and read by everyone with access to the repository; if the repository
is public, by everyone. Before writing to it, read `.wiki/README.md`. Personal
knowledge, and general knowledge that is not about the project, goes to the
personal wiki (the llm-wiki hub), never here.

When using llm-wiki with `.wiki/` as the target:

- **Directory:** run wiki commands from the root of this repository. In
  sessions with several repositories, the working directory is the folder that
  holds the checkouts: `cd` into this repository before using `--local`, and
  never use `--local` outside it.
- **Explicit target:** always pass `--local`. Never `--new-topic` or
  `--auto-classify`, which create or pick hub topics.
- **Nothing from the personal hub:**
  - Do not write to `HUB/log.md` or other hub files, even if the command's
    protocol asks for it (`research` and `assess` do).
  - Do not use `--with` with personal wikis.
  - Do not load personal specialists.
  - For team plans, do not read the hub's indexes.
- **Sources:**
  - For copyrighted or paid sources, `raw/` holds only metadata, URL, short
    quotes and own notes.
  - Every source has `access: public | team | private`.
  - In `source:`, only a URL, a path relative to the repository, or
    `source: "MANUAL"` for the team's own notes.
  - `/wiki:collect` with `--media reference`.
  - In `ingest-collection`, use `--manifest-only` for git repositories, and do
    not import message or mail archives.
- **Branches and pull requests:**
  - One operation per branch and pull request. Ingest and compile in the same
    pull request.
  - `compile --full` and `llm-wiki lint --local --fix`, only in maintenance
    pull requests.
  - `/wiki:research --mode thesis --local` instead of `/wiki:thesis`.
- **Lint:** to check, the CLI `llm-wiki lint --local`, which writes nothing.
  Do not use `/wiki:lint`, because it always writes to `_index.md` and
  `log.md`.
- **Queries and lessons:**
  - `/wiki:query` and `/wiki:portfolio --local` never write or rebuild
    indexes.
  - `/wiki:ll` only with `--local`, after a reviewed `--dry-run`. General
    lessons go to the hub. Changes to this CLAUDE.md are proposed in a pull
    request.
- **Approvals:** `verified`, `approved_at` and thesis verdicts change only in
  pull requests reviewed by a person. `owner:` holds the GitHub username.
- **Disabled:** session and feedback capture (`.wiki/.sessions/config.json`
  has `enabled: false`). Never commit adapter configuration.
<!-- team-wiki:end -->
