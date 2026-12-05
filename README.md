# kb: llm-wiki hub template

Template for a personal hub of [llm-wiki](https://github.com/softalks/llm-wiki)
(fork of [nvk/llm-wiki](https://github.com/nvk/llm-wiki), the original): general,
reusable knowledge, organized in topic wikis inside `topics/`, kept in a git
repository so that it survives Claude Code's ephemeral cloud containers.

The hub works as the main repository of a session, in sessions devoted to the
wiki, and as a secondary repository, cloned next to the repository being worked
on. The structure, detection and synchronization rules are in
[CLAUDE.md](CLAUDE.md).

## Create your hub

1. **Use this template** (GitHub's green button) to create your own
   repository, preferably **private**: the hub is personal.
2. Paste the content of
   [.github/wiki-hub/environment-setup.sh](.github/wiki-hub/environment-setup.sh)
   into the setup script of your Claude Code cloud environment (environment
   settings, Setup script), once per environment. If the environment already
   has a setup script, insert it before that script's final `exit 0`. In every
   new container it finds the hub among the checkouts and writes
   `~/.config/llm-wiki/config.json`. Outside the cloud it does nothing, because
   it only acts with `CLAUDE_CODE_REMOTE=true`.
3. Start sessions with your hub among their repositories. The hub must be
   there from the start: a repository added mid-session is not detected.
4. Optional: translate or adapt the texts (`*.md`), not the code; see
   [Updates](#updates).

[CLAUDE.md](CLAUDE.md) gives the agent explicit, standing permission to push
the hub directly to `main`, so that knowledge is not lost when the container
goes away. Remove that section if you do not want it.

Only one hub per session: a session with two hubs (for example, your hub and a
clone of this template) is configured without a hub and reports `FAIL:`.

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
