# Lineage for Herdr

A minimal layout and a dark and light theme pair for [Herdr](https://herdr.dev), with a little
Claude for every agent you are running.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/window-dark.png">
  <img src="docs/window-light.png" alt="The Lineage window: a sidebar tree of spaces, agents and sub-agents on the left, tabs with a row of small pixel-art Claudes along the top, and two terminal panes">
</picture>

<sub>A drawing of the window with made-up agents, using the real theme colors and art. It follows your
light or dark setting: see [dark](docs/window-dark.png) or [light](docs/window-light.png).</sub>

## What you get

- **One flat window.** The sidebar, tabs and terminal share one background, with a single thin line
  beside the sidebar.
- **A Claude for every agent**, at the right end of the tab line. Its pose tells you its state.
- **One sidebar tree** of your spaces, the agents in them and their running sub-agents.
- **A quiet footer** with the machine menu, Files, Changes, today's token total and Settings.
- **Two themes**, `lineage-ink` (dark) and `lineage-paper` (light), that follow your system's
  appearance.

## Install

You need Herdr, and Python 3 for the token count. This has only been tried on macOS.

Paste this into an agent in Herdr:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/nitinsharma74/herdr-themes
```

The agent copies the files, checks them and switches your window to Lineage. Your own layout isn't
changed. Before it adds anything, it should tell you that the mods run `python3`, `git` and `hc`, and
read Claude Code's transcripts for the [token count](#token-count).

### Or from a terminal

```sh
git clone https://github.com/nitinsharma74/herdr-themes.git
cd herdr-themes
mkdir -p ~/.config/herdr-app/layouts ~/.config/herdr-app/themes ~/.config/herdr-app/mods
cp layouts/lineage.* ~/.config/herdr-app/layouts/
cp themes/lineage-*.json ~/.config/herdr-app/themes/
cp -R mods/recess mods/tab-line mods/tokens ~/.config/herdr-app/mods/
herdr-app do layout.switch '{"name":"lineage"}'
```

If you already have a mod or layout with one of these names, rename or back up yours first, because
`cp` replaces it.

### Check it

```sh
for m in recess tab-line tokens; do herdr-app check ~/.config/herdr-app/mods/$m; done
herdr-app status    # "layout" is "lineage" and "errors" is empty
```

To see it with a full herd, open the command palette and run **Farm: demo herd on or off**. Run it
again to go back to your own agents.

### Only the colors

Copy the two theme files as above, then set them in `~/.config/herdr-app/settings.json`. They apply
to layouts that don't name a theme of their own:

```json
"theme": { "light": "lineage-paper", "dark": "lineage-ink" }
```

### Update or remove

- **Update:** ask an agent to update Lineage from this repo, or run `git pull` in your copy of it and
  then the `cp` lines again.
- **Go back:** `cmd-shift-l` (`ctrl-shift-l` off macOS) cycles through your layouts, or run
  `herdr-app do layout.switch '{"name":"main"}'`. Your other layouts aren't changed.
- **Remove:** switch to another layout, then delete `layouts/lineage.*`, `themes/lineage-*.json`, and
  `mods/recess`, `mods/tab-line` and `mods/tokens` from `~/.config/herdr-app/`. The
  token count also keeps a cache in `~/.cache/herdr-tokens/`.

## The Claudes on the tab line

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/tab-line-dark.png">
  <img src="docs/tab-line-light.png" width="540" alt="Seven small pixel-art Claudes on the tab line, on a faint colored tile for each space, each with a small badge for its state: a wizard waving under a red exclamation mark, a frog with three small frogs playing ball, and others working, sitting or asleep">
</picture>

Each agent is one of eight characters, such as a wizard, a frog or a beekeeper, and keeps it for as
long as it runs. Two agents only share one when there are more than eight.

- **Working:** busy at its own job, under a spinning ring
- **Needs you:** waving, under a red "!" that bobs
- **Done:** sitting and smiling, under a green check
- **Idle:** asleep and faded, under a gray "z"

Running sub-agents are small ones of the same character, playing ball beside their agent. One that
needs you stops and waves under its own red "!". Hover over a Claude for its name, state, tokens and
sub-agents. Click it to go to that agent.

Agents in the same space stand on a faint tile in that space's color. It is a little stronger under
the one you are in.

They stand in the sidebar's order, so nobody moves when a state changes.

### When there are a lot of them

<img src="docs/tab-line-crowded.png" width="540" alt="Eight Claudes on faint colored tiles and a chip that says +16; two of the Claudes have a small number for their sub-agents, and one of those wears a red exclamation mark">

The Claudes take only the width they need: at most 540px, or 40% of the line in a narrow window.
Past that:

1. A small number on each agent stands in for its sub-agents. If one of them needs you, the agent
   gets the red "!".
2. The quietest agents fold into a "+16" chip: idle first, then done, then working. Hover over it
   for their names.

At full width that is about ten agents, fewer when they are spread over many spaces. The sidebar always lists everyone.

To hide the Claudes, run **Farm: show or hide** in the command palette.

## The sidebar

- **Tree:** each space, the agents in it, and the sub-agents they are running. Hover over a row for
  its tokens and how long it has been in its state.
- **Counts** at the top show how many agents need you, are working, are done or are idle. Click one
  to go to an agent in that state.
- **Finished sub-agents** leave the tree. One stays if it has a pane of its own, or a sub-agent that
  is still running.
- **Footer icons:** the machine menu, Files, Changes and Settings. Click Files or Changes again to
  close its panel. When the sidebar is folded, only the machine menu and Settings are left.

Claude Code's built-in sub-agents show up within about 5 seconds, with no setup.

## Token count

The footer shows the tokens used today by every Claude Code session on this computer. Hover over it
for input, output, cache writes and cache reads, and for each running agent's session.

- It refreshes every 5 seconds, or at once with **Tokens: refresh usage now** in the command palette.
- "In" counts everything sent to the model, cached input included, so it grows quickly. A session's
  count includes its sub-agents.
- It counts tokens only, not cost or plan limits, and doesn't see sessions inside containers.

**Privacy:** the numbers come from `mods/tokens/usage.py`, which reads Claude Code's transcripts and
sub-agent details in `~/.claude/projects` and its session list in `~/.claude/sessions`. It keeps
counts, message ids and transcript paths in `~/.cache/herdr-tokens/`, a folder only you can open. The
names of running sessions, the descriptions of their sub-agents and their counts also go into Herdr's
own `~/.config/herdr-app/shared.json`, which other accounts on the computer may be able to read. Nothing
is sent anywhere.

## What's in the repo

- `layouts/lineage.json`: the window, based on Herdr's own `main` layout
- `themes/`: the dark and light themes
- `mods/recess/`: the Claudes and the sidebar tree
- `mods/tab-line/`: the tabs
- `mods/tokens/`: the sidebar footer and the token count
- `scripts/`: the checks, and the script that draws the art
- [RECIPE.md](RECIPE.md): the full spec, with every size, color and rule

## Develop

After a change, copy the files into `~/.config/herdr-app/` again; Herdr reloads them by itself. Then
run the checks:

```sh
python3 scripts/check-contrast.py       # both themes are complete and readable
node scripts/check-crew.mjs             # no agent is left out
python3 mods/tokens/usage.py --check    # the totals, and which sub-agents are running
```

`python3 scripts/build-art.py` redraws the Claudes (it needs `brew install webp`).

`mods/tab-line` and `mods/recess/spaces.js` come from Herdr's own mods. When Herdr updates
those, copy them again.

## License

[MIT](LICENSE), except for the files that come from the
[Herdr desktop app](https://github.com/herdrdev/herdr-app), which stay under its license,
[Apache-2.0](licenses/Apache-2.0.txt): `layouts/lineage.json`, `mods/tab-line/` and
`mods/recess/spaces.js`. The layout and `mods/tab-line/main.js` were changed for Lineage; `spaces.js`
and `sidebar.js` are unchanged copies.
