# Lineage

Herdr's own window as one flat surface, with a small Claude for every agent at the end of the tab
line and one sidebar tree of spaces, agents and sub-agents (see Recess), and an ink (dark) and paper (light) theme pair that follows the
system's appearance.

![Lineage](docs/window-dark.png)

## Install

For an agent adding this to someone's Herdr. Follow "Layouts and mods other people made" in
`~/.config/herdr-app/AGENTS.md`, with these specifics:

- Copy into `~/.config/herdr-app/`: `layouts/lineage.json` and `layouts/lineage.svg`; **both files in
  `themes/`** (the layout names them); and `mods/recess`, `mods/tab-line` and `mods/tokens`.
  Nothing else in this repo is part of the install.
- If a name is taken by something that isn't an earlier copy of Lineage, rename the new one, as
  AGENTS.md says. `mods/tokens/main.js` and `mods/recess/farm.js` hold paths to their own folders.
- Tell the person first: `mods/tokens` runs `python3` on its `usage.py`, which reads Claude Code's
  transcripts and sub-agent details in `~/.claude/projects` and its session list in
  `~/.claude/sessions`, runs `hc`, and keeps counts, message ids and transcript paths in
  `~/.cache/herdr-tokens/`. Running sessions' names and counts and their sub-agents' descriptions also
  go into Herdr's `~/.config/herdr-app/shared.json`, which other accounts may be able to read. `mods/recess` runs `git` and `hc`, also on machines connected in Herdr.
  The mods make no network requests of their own.
- Without `python3` everything works except the token counts and Claude Code's sub-agents.
- Then `herdr-app check` each mod, run `herdr-app do layout.switch '{"name":"lineage"}'`, and confirm
  that `herdr-app status` shows `"layout": "lineage"` and no errors.

## Themes

- Themes `lineage-ink` (dark) and `lineage-paper` (light): muted warm greys, a brass
  accent (`#c9b38a` / `#7f6334`), and four status colors as the only strong colors:
  working sage (`#7fb7a4` / `#2c7663`), blocked terracotta (`#e0806a` / `#b54d38`),
  done moss (`#a9c47f` / `#5b7c2b`), idle grey (`#77756f` / `#908c83`). `chrome` and `canvas` equal
  `background`, so the sidebar, the tab line and the terminal are one surface.

## The window

- One surface: no rounded sheet, no margins around it, and one 1px `border` line between the sidebar
  and the rest. Split panes keep their dividers. 78px sit above the terminal: the 46px tab line and
  the 32px pane header.
- `mods/tab-line` draws the tabs. It is Herdr's `sheet-tabs` with two changes: the active tab has no
  fill, only a semibold name in `foreground` where the others are `muted`, and there are no Files and
  Changes buttons. Tabs that don't fit are behind a "7 ›" button, whose list is still `sheet-tabs`'.
  Copy it again when Herdr updates its own.
- `mods/tokens` draws the 32px sidebar footer, in place of `sheet-side`'s: icons for the machine
  menu, Files and Changes (a second click closes the panel), then "38M today" and Settings. In a
  sidebar below 160px only the machine and Settings icons are left.

## Recess (the Claudes and the sidebar tree)

- `mods/recess` is in the layout twice: `part: "farm"`, the block `recess` at the right end of the
  `tab-line` row, and `part: "tree"` in the sidebar's `spaces` block, in place of `sheet-side`'s
  Spaces and Agents blocks.
- `crew.js` merges `agents()`, `terminals()` and `shared("tokens.usage")` into one herd for both.
  `cast()` gives each agent its own Claude (one of 8): two share one only when there are more than
  eight agents. It is kept in `shared("recess.cast")`, so nobody changes when another agent ends
  or while its machine is offline,
  except that going from nine to eight gives one of a pair a Claude of its own.
  An agent started from a plain shell, without a pane or without a status, is still listed.
- Order: needs you, working, done, idle, then pinned, then latest change. A sub-agent that needs
  you puts its parent under needs you.
- `tree.js` extends `spaces.js`, an unchanged copy of Herdr's `sheet-side/spaces.js` (mods can't
  import each other), so space menus, dragging, git and machines work as in Herdr. Copy it again
  when Herdr updates its own. Agents hang under their space, sub-agents under their agent; only
  running sub-agents are listed (and finished ones that have a pane of their own or a sub-agent still running). An agent is one 26px line: its program's icon, name and
  state. The open space and the agent you are in have no fill, only a brighter name (the agent's is
  semibold, and so is a sub-agent's when you are in its pane); a fill is left for one that needs you, for hover, and for the rail, which has no names; the time and the tokens are in the tooltip. Agents of an unknown space go under "Not in a space". Below
  160px wide it is a rail.
- `farm.js`: one Claude per agent, 40px wide and 10px apart, in the sidebar's space order and then by
  address, so nobody moves when a state changes. The pose is the state: working does its job,
  needing you waves, done sits smiling, idle sleeps at 50%. An 11px badge at its top right says the
  same: a spinning ring in `working`, a "!" on `blocked` that bobs 3px (900ms), a check on `done`, a
  "z" on `dim`. An agent that hasn't reported a status has none. Hover for the name, a
  click goes to it.
- Agents in one space stand on one 30px tile (radius 7, 5px in at the sides, 8px between tiles) of the
  space's own color at 10%, with hats and badges above it. Under the agent you are in the same color
  is laid again at 14%. Agents of an unknown space have no tile, and there that one uses `foreground`.
- A running sub-agent is a small Claude of the same character beside its agent, 20px apart. Each
  hops 7px at its own beat (620, 840 or 720ms) while a 6px yellow ball (`#e9b53c`) bounces along them
  (700ms a bounce). One that needs you stands and waves under its own 9px "!", and the ball goes away.
- `fit()`: the block is as wide as the herd (`layout.resize`), up to 540px or 40% of the line, whichever
  is less (`mods/tab-line` shares the line's width as `tab-line.width`). Without room for everyone, a
  number on each agent stands in for its sub-agents (and the agent wears the "!" if one of them needs you), then the quietest agents fold into a "+N" chip that names them
  on hover: idle first, then done, then working, then those that need you. At 540px that is ten
  agents in one space, or eight and the chip when each has a space of its own.
- `art/` is all drawn by `scripts/build-art.py`, at 1px per art pixel. The motion is animated WebP,
  which only plays while the window is active. `--sheet out.html` writes a contact sheet.
- Tokens: `mods/tokens` runs `usage.py` every 5s while the window is visible and shares
  `by_terminal` as `tokens.usage`. In = new input + cache writes + cache reads.
- Claude Code sub-agents come from `<session>/subagents/agent-*.jsonl` and `.meta.json`. One is
  running until it is marked `finished`, is silent for 15 minutes (5 minutes when its session is
  idle), or is older than the running session.

## Built from

- `layouts/lineage.json`: a copy of Herdr's shipped `main` layout with
  - the `recess` tree in place of the Spaces and Agents blocks, and `tokens` in `sidebar-footer`;
  - `tabs` (now `mods/tab-line`) and `recess` side by side in a 46px row, `tab-line`;
  - no `corners` on `sheet`, no `sheet-right-margin` and no `work-bottom`;
  - a 1px `border` divider on the root, and two root additions,
  `"theme": { "light": "lineage-paper", "dark": "lineage-ink" }` and
  `"preview": "layouts/lineage.svg"`.
- `themes/lineage-ink.json`, `themes/lineage-paper.json`: full `colors` sets, so nothing
  is derived. Named unlike the layout on purpose, so `settings.json` can use them too.
  `scripts/check-contrast.py` checks their shape and contrast (body text ≥ 4.5:1,
  status colors and `dim` ≥ 3:1 on `background`, `dim` also on `selected`).

## Watch out

- `herdr-app shot` returns the last rendered frame; after switching to the demo, wait for
  a redraw before taking a picture.

## Done when

- `herdr-app check` passes for `mods/recess`, `mods/tab-line` and `mods/tokens`, and `node scripts/check-crew.mjs` and
  `python3 mods/tokens/usage.py --check` print ok.
- "Farm: demo herd on or off" shows seven Claudes at the end of the tab line: one waving under a red "!",
  one at work with three small Claudes playing ball, one at work with two, one of them waving under its own "!", one sitting, two asleep, and
  one that takes turns at 8s each: working, sitting, asleep. The sidebar shows the same seven under
  their spaces, with five sub-agents.
- In a narrow window the Claudes fold and the tabs keep at least 60% of the line (down to a 180px line, where the chip alone is left).
- The Files and Changes icons in the footer open and close their panels.
- A Claude Code sub-agent appears under its agent within about 5s, and leaves when it ends.
- `herdr-app status` lists no errors.
- `herdr-app do layout.switch '{"name":"lineage"}'` shows the Claudes on the tab line and the tree in
  the sidebar.
- With a dark appearance an empty terminal reads `#15161a`; with a light one, `#f6f3ec`.
