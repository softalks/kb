# Team wiki

This folder is the **project's shared knowledge base**, managed with
[llm-wiki](https://github.com/softalks/llm-wiki) (fork of
[nvk/llm-wiki](https://github.com/nvk/llm-wiki), the original). It is committed
with the repository: **everyone with access to the repository reads it and, if
the repository is public, everyone.** `config.md` declares the audience in its
`audience: team | public` field.

llm-wiki designs `.wiki/` as a single-machine wiki, so it adds it to
`.gitignore`. Here we deliberately depart from that, with the rules below.

## What goes in and what does not

1. Only project knowledge goes in. Personal knowledge, or general knowledge
   that is not about the project, goes to each person's personal wiki, never
   here.
2. Never:
   - secrets, not even as examples;
   - data about customers or people;
   - paths on your machine (`/home/…`, `/Users/…`);
   - transcripts, session notes or prompts.
3. **Copyrighted or paid third-party sources:** `raw/` holds only metadata,
   URL, short quotes and own notes. Never full texts or PDFs.
4. Every `raw/` source has `access: public | team | private`.
   - `private` does not go in.
   - With `audience: public`, `team` does not go in either.
5. In `source:`, a URL, a path relative to the repository, or a provenance
   label of the plugin: `source: "MANUAL"` for the team's own notes
   (decisions, meeting conclusions, know-how with no external source) and
   `source: session` for notes taken from a session (`/wiki:ll` writes it; add
   `access:` before saving).
   Never an absolute path.
6. No binaries are downloaded. With `/wiki:collect`, use `--media reference`.
7. Session and feedback capture are disabled (`.sessions/config.json`). Do not
   enable them.

## How we work

- **Every change goes through a branch and a pull request, one operation per
  pull request.**
  - Ingest and compile go in the same pull request; otherwise the source may
    stay uncompiled when other branches are merged. If someone asks to save a
    source without compiling it, ask whether the compile goes in the same pull
    request; if not, say so in the pull request.
  - `lint --fix` and `compile --full` go in separate maintenance pull requests.
    Elsewhere, run `--fix` on a disposable copy of `.wiki/` and apply by hand
    only the index rows it proposes.
- **Approvals:** the pull request is the record of who approves.
  - An approved Idea (`approved_at`), a verified article (`verified`) or a
    thesis verdict count as approved when their pull request is approved by
    whoever reviews them.
  - Authorship comes from `git log`/`git blame`. In Ideas, inventory and
    datasets, the `owner:` field holds the GitHub username.
- **Merge conflicts:**
  - `log.md` and `.session-events.jsonl` merge on their own: they keep the
    lines of both branches, because `.gitattributes` uses `merge=union`.
  - In an `_index.md`, take either side and regenerate with
    `llm-wiki lint --local --fix`. Indexes are derived.
  - If two branches create the same file in `raw/`, rename one to `-2` and fix
    the references.
- **CI** (`.github/workflows/wiki.yml`) checks every pull request that touches
  `.wiki/`:
  - `llm-wiki lint`, which fails only on critical findings. The verdict is the
    exit code: the `Result:` line counts findings of every level and can say
    `FAIL` while the check passes;
  - the same privacy and size checks as the hook.
- **Hook before every push:**
  - In Claude Code cloud containers, `scripts/cloud.sh` enables it.
  - Enable: `git config core.hooksPath .githooks`
  - Disable: `git config --unset core.hooksPath`
  - Skip it once: `git push --no-verify` (CI will still check).
  - `core.hooksPath` replaces `.git/hooks/`. If the repository already uses
    other hooks, install it by hand with
    `ln -s ../../.githooks/pre-push .git/hooks/pre-push`.

## If something leaks

1. Remove it with `/wiki:retract` (or `llm-wiki retract --local`) in a pull
   request.
2. If it is a secret, **rotate it now**: deleting it from the wiki does not
   delete it from git history, nor from clones, forks or caches.
3. Rewriting history (`git filter-repo` and a forced push) is up to a
   repository administrator.

## Start reading

- Regular markdown links work on GitHub. The wiki uses dual links: `[[…]]` for
  Obsidian and `[text](path)` for everything else.
- `.wiki/` can also be opened as an Obsidian vault.
- With Claude Code, from the repository root:
  - `/wiki:query --local "<question>"` to ask;
  - `/wiki status --local` to see the status.

## Pending (F, later)

- `CODEOWNERS` for `.wiki/schema.md` and `.wiki/config.md`, so that convention
  changes are reviewed by someone specific.
- Register this wiki in each person's personal hub by repository URL and
  `wiki_id` (not by path), as a `kind: corpus` record in a hub topic.
- CI runs only on `pull_request`: "everything through a pull request" holds
  only with branch protection on the repository's `main` (require a pull
  request and the `wiki` check). Without it, a direct push to `main` skips CI.
- CI runs the pull request's own `.githooks/pre-push`: a pull request that
  changes it (or `.github/workflows/wiki.yml`) can weaken its own checks, so it
  needs special review, for example with `CODEOWNERS` on both files.
