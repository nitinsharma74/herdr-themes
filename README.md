# Lineage for Herdr

A herdr layout with an ink and paper theme pair and a slim graph that shows what
your agents are spinning up. Each agent is a line, and each sub-agent forks off it
as a dot colored by status. Finished sub-agents turn into small ticks on their
parent's line.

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

See [RECIPE.md](RECIPE.md) for exactly what it draws and how it is built.

## Install

Ask your agent in Herdr:

> Read ~/.config/herdr-app/AGENTS.md, then add this layout: github.com/<you>/herdr-themes

Or copy it by hand into `~/.config/herdr-app/`: `layouts/lineage.json` and
`layouts/lineage.svg` into `layouts/`, `mods/lineage/` and `mods/tokens/` into `mods/`, and both files in
`themes/` into `themes/`. Then run:

```sh
herdr-app check mods/lineage && herdr-app check mods/tokens
herdr-app do layout.switch '{"name":"lineage"}'
```

The themes also work without the layout:
`herdr-app do app.theme '{"name":"lineage-ink"}'`, or
`"theme": { "light": "lineage-paper", "dark": "lineage-ink" }` in `settings.json`.

## Make sub-agents visible

Herdr can only see sub-agents that run as their own terminals, started with `hc run`.
Helpers that an agent runs inside its own process, such as Claude Code's built-in
Task/Agent sub-agents, don't show up. To put them on the graph, add something like
this to your project's `CLAUDE.md` (check `hc --help` for the flags your version has):

```md
## Parallel work
When work splits into independent parts, start each part as its own Herdr terminal
instead of using the built-in sub-agent tool:
`hc run --json --cwd . -- claude "<the task>"`. Read results with `hc read <terminal>`.
```

## Token usage

The sidebar has a slim **Tokens** row above the footer:
- **this session:** tokens used so far by the Claude Code session in the agent you're looking at.
- **today:** tokens used today by every Claude Code session on this computer.

Hover over the row for the input, output, cache write and cache read breakdown, and for each
running agent's session. The row refreshes every 15 seconds, or right away with **Tokens: refresh
usage now** in the command palette. The numbers come from `mods/tokens/usage.py`. It reads Claude
Code's local transcripts in `~/.claude/projects`, caches its progress in `~/.cache/herdr-tokens/`
and sends nothing anywhere. It counts tokens only: no dollar cost, and no plan limits.

## Preview without agents

In the command palette, run **Lineage: demo graph on or off** to draw a made-up herd.

## Develop

- `python3 scripts/check-contrast.py` checks both themes' shape and contrast.
- Gallery: put this repo on GitHub as a public repo, add a `preview.png` screenshot
  (`herdr-app shot` with the demo graph on), and add the repo topic `herdr-layout`. Herdr's
  docs say it appears at herdr.dev/layouts within the hour.
