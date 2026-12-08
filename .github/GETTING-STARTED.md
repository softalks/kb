# Getting started with llm-wiki in Claude Code on the web

A short, practical guide for the team. Three repositories are involved:

| Repository | What it is |
|---|---|
| [softalks/llm-wiki](https://github.com/softalks/llm-wiki) | The plugin (a marketplace with the `wiki` plugin) |
| [softalks/kb](https://github.com/softalks/kb) | Template for your **personal hub** (not a marketplace) |
| [softalks/project](https://github.com/softalks/project) | Template for a project with a **team wiki** |

## Recommended: let Claude in Chrome do Part 1

Claude in Chrome can do almost all of Part 1 for you. It needs **Google
Chrome** (not other Chromium browsers) and a paid Claude plan.

1. Install the extension from <https://claude.com/chrome> or the
   [Chrome Web Store](https://chromewebstore.google.com/detail/claude/fcoeoabgfenejglbffodgkkbkcdhcgfn),
   and open its side panel.
2. Paste this prompt into the side panel, replacing `<OWNER>` (your GitHub
   user or organization) and `<HUB>` (the name of your hub repository):

   ```text
   Set up llm-wiki for me in Claude Code on the web. Rule for every step you
   cannot do yourself (claude.ai's Plugins page, GitHub confirmations with
   GitHub Mobile or password, signing in again, or any block or error): do not
   skip it and do not just stop. Guide me through it with precise instructions
   (where to go, what to click, what to paste), wait until I confirm, and then
   check that the step is really done before you continue.

   0. Plugin (I must do it: you cannot use claude.ai's Plugins page). Guide
      me: in claude.ai open Plugins, add the marketplace
      https://github.com/softalks/llm-wiki (not softalks/kb, which is not a
      marketplace), open the plugin "wiki" and click Add. Adding the
      marketplace alone does not install the plugin.
   1. On https://github.com/softalks/kb use "Use this template" > "Create a new
      repository": owner <OWNER>, name <HUB>, Private. Check that it exists.
   2. Install the Claude GitHub App (https://github.com/apps/claude) on
      <OWNER>/<HUB>. If the app is already installed with selected
      repositories, add <OWNER>/<HUB> to them. Check that it is listed.
   3. On https://claude.ai/code open the environment selector and create an
      environment named "LLM wiki" with:
      - repository: <OWNER>/<HUB>
      - network access: Full
      - environment variable: LLM_WIKI_HUB_EXPECTED=1
      - setup script: open
        https://raw.githubusercontent.com/softalks/kb/main/.github/wiki-hub/environment-setup.sh
        in a new tab, press Ctrl+A and Ctrl+C there (Cmd on a Mac), go back and
        paste it with Ctrl+V into the setup script field, replacing anything in
        it. Do not use the dialog's "Copy script" button.
      Save the environment, reopen it and check every value.
   4. Start a new session in "LLM wiki" with only <OWNER>/<HUB> and send:
      "Run cat ~/.config/llm-wiki/config.json and tell me hub_path."
      Check that hub_path ends in /<HUB>, then tell me what you did.
   ```

3. Approve GitHub's confirmations and sign in to claude.ai again when asked;
   Claude guides you through them and through installing the plugin, which
   it cannot do itself.

If you prefer to do it by hand, follow Part 1.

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
   - **Environment variable:** `LLM_WIKI_HUB_EXPECTED=1`, a plain switch
     (`0` turns it off; it names no repository).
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

**Reused containers.** A new session with exactly the same repositories as a
recent one may reuse its container: the repositories are updated, but the
setup script does not run again, so `~/.claude/CLAUDE.md` and the llm-wiki
configuration are the previous session's. Only changes to the hub's rules and
the outdated-script warning are delayed, until the next fresh container. To
force one, change the set of repositories (add or remove one), or change the
environment's setup script or network settings.

To update your hub's code, copy the code files of `.github/wiki-hub/` and
`upstream.json` from softalks/kb together (see the hub's README).
