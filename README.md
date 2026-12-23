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
cp -R mods/recess mods/tab-line mods/tokens mods/lineage ~/.config/herdr-app/mods/
herdr-app do layout.switch '{"name":"lineage"}'
```

If you already have a mod or layout with one of these names, rename or back up yours first, because
`cp` replaces it.

### Check it

```sh
for m in recess tab-line tokens lineage; do herdr-app check ~/.config/herdr-app/mods/$m; done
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
  `mods/recess`, `mods/tab-line`, `mods/tokens` and `mods/lineage` from `~/.config/herdr-app/`. The
  token count also keeps a cache in `~/.cache/herdr-tokens/`.

## The Claudes on the tab line

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/tab-line-dark.png">
  <img src="docs/tab-line-light.png" width="450" alt="Seven small pixel-art Claudes on the tab line: a wizard waving under a red dot, a frog with three small frogs beside it, and others working, sitting or asleep">
</picture>

Each agent is one of eight characters, such as a wizard, a frog or a beekeeper, and keeps it for as
long as it runs.

- **Working:** busy at its own job
- **Needs you:** waving, under a red dot
- **Done:** sitting and smiling
- **Idle:** asleep and faded

Running sub-agents are small ones of the same character, standing beside their agent. Hover over a
Claude for its name, state, tokens and sub-agents. Click it to go to that agent.

They stand in the sidebar's order, so nobody moves when a state changes.

### When there are a lot of them

<img src="docs/tab-line-crowded.png" width="450" alt="Eight Claudes and a chip that says +16; two of the Claudes have a small number for their sub-agents">

The Claudes take only the width they need: at most 480px, or 40% of the line in a narrow window.
Past that:

1. A small number on each agent stands in for its sub-agents.
2. The quietest agents fold into a "+16" chip: idle first, then done, then working. Hover over it
   for their names.

At full width that is nine agents, or eight and the chip. The sidebar always lists everyone.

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
counts, session names and sub-agent descriptions in `~/.cache/herdr-tokens/`, a folder only you can
open, and sends nothing anywhere.

## Optional: the Lineage graph

A slim column that draws each agent as a line and its sub-agents as dots forking off it. Finished
sub-agents become small ticks on their parent's line. It is off by default.

<details>
<summary>What it looks like, and how to add it</summary>

```
●  herdr-themes            4
├─ ●  map the mod api     6m
├─ ●  write the themes    4m
│  └─ ●  contrast check   1m
├─ ●  draft recipe        9m
└─ ||||||                       ← finished sub-agents

◉  payments-api            2
├─ ●  migrate ledger      3m
└─ ●  replay webhooks     2m
```

To add it, put this at the end of the `sheet` row's `children` in
`~/.config/herdr-app/layouts/lineage.json`:

```json
{ "id": "lineage", "type": "block", "size": { "px": 220 }, "min": 150, "max": 420,
  "content": { "mod": "lineage" } }
```

**Lineage: demo graph on or off** in the command palette fills it with made-up agents.

### Claude Code's sub-agents on the graph

The graph only sees sub-agents that have a terminal of their own, such as those started with
`hc run`. For Claude Code's built-in ones, `hooks/subagents.py` opens a small placeholder terminal
and closes it when the sub-agent finishes. Only the graph needs this.

Add it to `~/.claude/settings.json` with the path to your copy of this repo, then restart any open
Claude Code sessions:

```json
"hooks": {
  "SubagentStart": [{ "hooks": [{ "type": "command", "command": "python3 \"/path/to/herdr-themes/hooks/subagents.py\"", "timeout": 10 }] }],
  "SubagentStop": [{ "hooks": [{ "type": "command", "command": "python3 \"/path/to/herdr-themes/hooks/subagents.py\"", "timeout": 10 }] }]
}
```

These rows have a name but no status, and an interrupted sub-agent's row can stay until its agent
exits. Outside Herdr the hook does nothing.

</details>

## What's in the repo

- `layouts/lineage.json`: the window, based on Herdr's own `main` layout
- `themes/`: the dark and light themes
- `mods/recess/`: the Claudes and the sidebar tree
- `mods/tab-line/`: the tabs
- `mods/tokens/`: the sidebar footer and the token count
- `mods/lineage/`: the optional graph
- `hooks/`: the optional Claude Code hook for the graph
- `scripts/`: the checks, and the script that draws the art
- [RECIPE.md](RECIPE.md): the full spec, with every size, color and rule

## Develop

After a change, copy the files into `~/.config/herdr-app/` again; Herdr reloads them by itself. Then
run the checks:

```sh
python3 scripts/check-contrast.py       # both themes are complete and readable
node scripts/check-crew.mjs             # no agent is left out
python3 mods/tokens/usage.py --check    # how a sub-agent's state is decided
python3 hooks/subagents.py --check      # the hook's names and commands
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
