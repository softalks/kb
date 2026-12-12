# Getting started with llm-wiki in Claude Code on the web

A short, practical guide. Two repositories are involved:

| Repository | What it is |
|---|---|
| [softalks/llm-wiki](https://github.com/softalks/llm-wiki) | The plugin (a marketplace with the `wiki` plugin) |
| [softalks/kb](https://github.com/softalks/kb) | Template for your **personal hub** (not a marketplace) |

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
      - setup script: open
        https://github.com/softalks/kb/blob/main/.github/GETTING-STARTED.md
        in a new tab, copy the code block under "Setup script" there, go back
        and paste it into the setup script field, replacing anything in it. Do
        not use the dialog's "Copy script" button.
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
   - **Setup script:** the block under [Setup script](#setup-script).

## Part 2: every day

- Start the session in **LLM wiki**. Your hub is already selected.
- To work on a project, add it with the **"+"** button of the repository
  selector. A plain click, Enter or Shift+click **replace** the hub, leaving
  only the project; if that happens, open a new session and use "+".

## Setup script

Paste this into the environment's settings (Setup script). It runs in every
new container, after the repositories are cloned and before Claude Code
starts:

```bash
#!/usr/bin/env bash
# llm-wiki: finds the hub among the session's repositories and configures it.
# A hub is a repository with _index.md and wikis.json at its root.
hub=/dev/null/hub   # means "no hub"
for d in */; do
  [ -f "$d/_index.md" ] && [ -f "$d/wikis.json" ] && hub="$PWD/${d%/}"
done
c=~/.config/llm-wiki/config.json
mkdir -p "${c%/*}" ~/.claude
[ -e "$c" ] || echo "{ \"hub_path\": \"$hub\" }" > "$c"
r="$hub/.github/wiki-hub/user-claude.md"
[ -f "$r" ] && sed "s|{{HUB}}|$hub|g" "$r" >> ~/.claude/CLAUDE.md
exit 0
```

## Part 3: maintenance

**Reused containers.** A new session with exactly the same repositories as a
recent one may reuse its container: the repositories are updated, but the
setup script does not run again, so `~/.claude/CLAUDE.md` and the llm-wiki
configuration are the previous session's. Only changes to the hub's rules are
delayed, until the next fresh container. To
force one, change the set of repositories (add or remove one), or change the
environment's setup script or network settings.

To take an improvement from softalks/kb, copy the files you want into your
hub (see the hub's README).
