# kb: llm-wiki hub template

Template for a personal hub of [llm-wiki](https://github.com/softalks/llm-wiki)
(fork of [nvk/llm-wiki](https://github.com/nvk/llm-wiki), the original): general,
reusable knowledge, organized in topic wikis inside `topics/`, kept in a git
repository so that it survives Claude Code's ephemeral cloud containers.

The hub works as the main repository of a session, in sessions devoted to the
wiki, and as a secondary repository, cloned next to the repository being worked
on. The structure, detection and synchronization rules are in
[CLAUDE.md](CLAUDE.md).

> **New here?** Start with [GETTING-STARTED.md](.github/GETTING-STARTED.md):
> plugin, hub, environment, daily use and per-project options, step by step.

## Create your hub

1. **Use this template** (GitHub's green button) to create your own
   repository, preferably **private**: the hub is personal.
2. Create a cloud environment for working with the hub, for example
   **LLM wiki** (any name works):
   - **Repositories:** your hub as the environment's predefined repository.
   - **Setup script:** the whole content of
     [.github/wiki-hub/environment-setup.sh](.github/wiki-hub/environment-setup.sh)
     (see [Updating an environment's setup script](#updating-an-environments-setup-script)).
   - **Environment variables:** `LLM_WIKI_HUB_EXPECTED=1`. It is a plain
     switch that tells Claude this environment expects a hub (see below):
     `0`, or no variable, turns it off. It names no repository, so the same
     environment works with any hub.
3. Optional: translate or adapt the texts (`*.md`), not the code; see
   [Updates](#updates).

The hub is synchronized like any other repository of a cloud session: the
agent pushes its changes to the session's `claude/*` branch and you merge them
through a pull request. Later sessions see only what is in `main`.

## How to work

1. Start a session in the hub's environment (**LLM wiki**). The hub is already
   selected as its repository.
2. To work on a project, add the project's repository with the **"+"** button
   of the repository selector: that **adds** it next to the hub. A plain
   click, Enter or Shift+click **replaces** the hub, leaving only the project.
3. The setup script runs after the repositories are cloned: it runs every
   checkout's `scripts/cloud.sh` (for example, the one in
   [softalks/project](https://github.com/softalks/project), which enables the
   team wiki hook) and configures the hub. The hub must be in the session from
   the start: a repository added mid-session is not detected.

**Forgotten hub.** If the session has no hub, the setup script configures
llm-wiki without one and adds a notice to `~/.claude/CLAUDE.md`. Environment
variables do not exist while the setup script runs, but they do in the
session: if the session defines `LLM_WIKI_HUB_EXPECTED` with a value other
than `0`, Claude warns at the start that the hub is missing and asks you to
reopen the session adding the project with "+". With `0` or without the
variable (for example, in an environment for projects only, or while you work
with team wikis alone), Claude says nothing. With several hubs, one
environment serves them all: pick the hub in the repository selector when you
start the session.

Only one hub per session: a session with two hubs (for example, your hub and a
clone of this template) is configured without a hub and reports `FAIL:`.

## Updating an environment's setup script

Environments keep a **copy** of their setup script: changes to
`environment-setup.sh` do not reach them by themselves. For each environment
that uses it, either:

- paste the whole file into the environment's settings (Setup script),
  replacing the previous script; it already includes the generic
  `scripts/cloud.sh` step, so do not keep an older copy of it; or
- from a session that runs **in that environment**, ask Claude to apply the
  file with `update_environment` (it can only edit the environment of its own
  session, and you approve the change).

**Outdated copy.** The script carries a `setup_version` (the first 12 hex
digits of its SHA-256 with that value left empty; a test keeps it in sync) and
passes it to the hub step. When the hub is present, `wiki-config.mjs` compares
it with the hub's own `environment-setup.sh` and, if they differ, adds a notice
to `~/.claude/CLAUDE.md`: Claude tells you at the start that the environment's
setup script is outdated and how to update it. Scripts older than this
mechanism pass no version, so they get the notice too.

**Reused containers.** A new session with exactly the same repositories as a
recent one may reuse its container without running the setup script again:
changes to the hub's rules and the outdated-script notice wait for the next
fresh container. To force one, change the set of repositories, or the
environment's setup script or network settings. See
[GETTING-STARTED.md](.github/GETTING-STARTED.md).

The file stays within the limits `update_environment` accepts (at most 4096
bytes per call, 100 lines of at most 200 bytes each, no control characters):
a test keeps it under 3600 bytes, leaving room for the call's other fields.

## Manual use

```bash
node .github/wiki-hub/wiki-config.mjs --list-hubs ..   # list hubs, read-only
node .github/wiki-hub/wiki-config.mjs .                # configure this hub (if there is no config)
node .github/wiki-hub/wiki-config.mjs                  # configure "no hub"
node --test .github/wiki-hub/*.test.mjs                # tests
llm-wiki lint                                          # validate the hub
```

## Team wikis

The template for the team wiki (`.wiki/`) of project repositories is in
[.github/wiki-hub/team-wiki/](.github/wiki-hub/team-wiki/), and the procedure
to add one to an existing repository is in [CLAUDE.md](CLAUDE.md). For a new
project, use the template [softalks/project](https://github.com/softalks/project).

## Updates

The code in `.github/wiki-hub/` (everything except `*.md`) is maintained here
and recorded in `upstream.json`. To update a hub created from this template,
copy the code files and `upstream.json` together; `upstream.test.mjs` fails if
the code of a hub differs from that record.
