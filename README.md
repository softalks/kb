# kb: llm-wiki hub template

Template for a personal hub of [llm-wiki](https://github.com/softalks/llm-wiki)
(fork of [nvk/llm-wiki](https://github.com/nvk/llm-wiki), the original): general,
reusable knowledge, organized in topic wikis inside `topics/`, kept in a git
repository so that it survives Claude Code's ephemeral cloud containers.

Two repositories are involved:

| Repository | What it is |
|---|---|
| [softalks/llm-wiki](https://github.com/softalks/llm-wiki) | The plugin (a marketplace with the `wiki` plugin) |
| [softalks/kb](https://github.com/softalks/kb) | This template for your **personal hub** (not a marketplace) |

## Set up, once per person

1. **Install the plugin.** In claude.ai, open **Plugins**, add the marketplace
   `https://github.com/softalks/llm-wiki`, open the plugin **wiki** and press
   **Add**.
   - Not `softalks/kb`: it is a hub template, not a marketplace.
   - Adding the marketplace does not install the plugin: you must also add
     the `wiki` plugin.
   - It only takes effect in **new** sessions.
2. **Create your hub.** On [softalks/kb](https://github.com/softalks/kb), press
   **Use this template**, make the new repository **private** (the hub is
   personal), and install the [Claude GitHub App](https://github.com/apps/claude)
   on it.
3. **Create your environment** in Claude Code on the web, for example
   **LLM wiki** (any name works):
   - **Repository:** your hub, as the environment's predefined repository.
   - **Network:** the access your work needs (the setup script itself needs
     none).
   - **Setup script:** the block under [Setup script](#setup-script).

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
mkdir -p "${c%/*}"
[ -e "$c" ] || echo "{ \"hub_path\": \"$hub\" }" > "$c"
exit 0
```

- The hub must be in the session from the start: a repository added
  mid-session is not detected.
- If the session has no hub, llm-wiki is configured without one and nothing
  warns you.
- With two hubs in a session (for example, your hub and a clone of this
  template), the last one in alphabetical order is used.

## Every day

- Start the session in **LLM wiki**. Your hub is already selected.
- To work on a project, add it with the **"+"** button of the repository
  selector: that **adds** it next to the hub. A plain click, Enter or
  Shift+click **replace** the hub, leaving only the project; if that happens,
  open a new session and use "+".
- The hub is synchronized like any other repository of a cloud session: Claude
  pushes its changes to the session's `claude/*` branch and you merge them
  through a pull request. Later sessions see only what is in `main`.
