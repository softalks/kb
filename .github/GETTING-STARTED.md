# Getting started with llm-wiki in Claude Code on the web

A short, practical guide for the team. Three repositories are involved:

| Repository | What it is |
|---|---|
| [softalks/llm-wiki](https://github.com/softalks/llm-wiki) | The plugin (a marketplace with the `wiki` plugin) |
| [softalks/kb](https://github.com/softalks/kb) | Template for your **personal hub** (not a marketplace) |
| [softalks/project](https://github.com/softalks/project) | Template for a project with a **team wiki** |

## Part 1: once per person

1. **Install the plugin.** In claude.ai, open **Plugins**, add the marketplace
   `https://github.com/softalks/llm-wiki`, open the plugin **wiki** and press
   **Add**.
   - Not `softalks/kb`: it is a hub template, not a marketplace.
   - Adding the marketplace does not install the plugin: you must also add
     the `wiki` plugin.
   - It only takes effect in **new** sessions.
2. **Create your hub.** On [softalks/kb](https://github.com/softalks/kb), press
   **Use this template**, make the new repository **private**, and install
   the [Claude GitHub App](https://github.com/apps/claude) on it.
3. **Create your environment** in Claude Code on the web, for example
   **LLM wiki**:
   - **Repository:** your hub, as the environment's predefined repository.
   - **Network:** the access your work needs (the setup script itself needs
     none).
   - **Environment variable:** `LLM_WIKI_HUB_EXPECTED=<owner>/<hub>`, for
     example `ana/wiki-hub`.
   - **Setup script:** open
     <https://raw.githubusercontent.com/softalks/kb/main/.github/wiki-hub/environment-setup.sh>,
     copy **all** of it and paste it.
4. Optional: paste the same setup script into your **Default** environment
   (without the variable), so that projects' `scripts/cloud.sh` also run there.

## Part 2: every day

- Start the session in **LLM wiki**. Your hub is already selected.
- To work on a project, add it with the **"+"** button of the repository
  selector. A plain click, Enter or Shift+click **replace** the hub, leaving
  only the project; if that happens, the session warns you at the start:
  open a new one and use "+".
- With several repositories, the working directory is `/home/user`, not the
  project: Claude changes into the project before writing to its team wiki.
- General knowledge goes to your hub (`--wiki <topic>`); project knowledge,
  to the project's team wiki (`.wiki/`). See your hub's `CLAUDE.md`.

## Part 3: per project (pick one)

- **(a) New project with a team wiki:** on
  [softalks/project](https://github.com/softalks/project), press **Use this
  template**, then follow its README: `llm-wiki identity assign --local --apply`,
  describe the wiki in `.wiki/config.md`, and protect `main`.
- **(b) Existing repository:** in a session with your hub and the repository,
  ask Claude to "create the team wiki for this repository following the hub's
  procedure". It copies the hub's `team-wiki/` template and opens a pull
  request.
- **(c) No team wiki:** nothing to do; use only your hub.

## Part 4: maintenance

Environments keep a **copy** of their setup script. When
`.github/wiki-hub/environment-setup.sh` changes in softalks/kb (and in your
hub, after you copy the code), update every environment that uses it: paste
the whole file again, or ask Claude to apply it with `update_environment` from
a session that runs **in that environment**. If you forget, sessions with the
hub warn that the environment's setup script is outdated.

To update your hub's code, copy the code files of `.github/wiki-hub/` and
`upstream.json` from softalks/kb together (see the hub's README).
