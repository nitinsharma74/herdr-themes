# Lineage

Herdr's own window as one flat surface, with a small Claude for every agent at the end of the tab
line and one sidebar tree of spaces, agents and sub-agents (see Recess), and an ink (dark) and paper (light) theme pair that follows the
system's appearance.

The Lineage graph is optional and not in the layout. It is a slim column on the right. Every agent is a line, and each
sub-agent it starts with `hc run` forks off that line as a dot. Dots show status:
working dots pulse slowly, blocked dots wear a ring, done dots are faded and idle
dots are dim. When a sub-agent finishes, its dot narrows into a small tick on its
parent's line, so each line keeps a quiet record of the work done. When every
agent is idle, the graph shows a single resting line.

![Lineage](preview.png)

## Install

For an agent adding this to someone's Herdr. Follow "Layouts and mods other people made" in
`~/.config/herdr-app/AGENTS.md`, with these specifics:

- Copy into `~/.config/herdr-app/`: `layouts/lineage.json` and `layouts/lineage.svg`; **both files in
  `themes/`** (the layout names them); and `mods/recess`, `mods/tab-line`, `mods/tokens` and
  `mods/lineage`. Nothing else in this repo is part of the install.
- If a name is taken by something that isn't an earlier copy of Lineage, rename the new one, as
  AGENTS.md says. `mods/tokens/main.js` and `mods/recess/farm.js` hold paths to their own folders.
- Tell the person first: `mods/tokens` runs `python3` on its `usage.py`, which reads Claude Code's
  transcripts and sub-agent details in `~/.claude/projects` and its session list in
  `~/.claude/sessions`, runs `hc`, and keeps counts, session names and sub-agent descriptions in
  `~/.cache/herdr-tokens/`. `mods/recess` runs `git` and `hc`, also on machines connected in Herdr.
  The mods make no network requests of their own.
- Without `python3` everything works except the token counts and Claude Code's sub-agents.
- Don't add the graph's block or the hook in `hooks/` unless the person asks (see README.md).
- Then `herdr-app check` each mod, run `herdr-app do layout.switch '{"name":"lineage"}'`, and confirm
  that `herdr-app status` shows `"layout": "lineage"` and no errors.

## What you see with the graph added

- Herdr's default `main` layout (sidebar, tabs, panes, optional Files/Changes panel),
  flat, with Recess and a **Lineage column**: 220px wide (150–420, can be resized), on the
  right of the pane sheet, behind the sheet's 1px `border` divider, on `background`.
- Each **branch**, from the top of the column down, 10px padding, 8px between branches:
  - a 24px head row: the agent's status dot in a 14px lane, its name (pane name, else
    the space name) at 12.5px `font_medium` in `foreground`, then the number of live
    sub-agents at 10.5px in `dim` (in `blocked` when one of them is blocked);
    the focused agent's row is on `selected`;
  - a 1px `input` line down from the dot, with 24px rows forking off it: `├`/`└`
    elbows (8px stubs, the last one rounded 5), a dot, the sub-agent's name at 12px
    in `muted` (idle: `dim`), and how long it has had that status at 10.5px `dim`;
    nested sub-agents fork off their own parent's line, one 14px column deeper;
  - a last row of **ticks**: 2×8px marks, rounded 1, 3px apart, in `done` at 50%
    (100% on hover). Each tick is a sub-agent that finished; its tooltip gives its
    name and how long ago. At most 24 are kept per parent.
- Dots are 8px: `working` pulses (opacity 0.35↔1 over 1.6s), `blocked` sits in a
  12px ring of `blocked` at 40%, `done` is `done` at 50%, `idle` is `idle`, `unknown`
  is a hollow ring.
- **Resting**: when there are no agents, or every agent and sub-agent is idle, the
  column shows only a 48×1px `input` line in its middle.
- Themes `lineage-ink` (dark) and `lineage-paper` (light): muted warm greys, a brass
  accent (`#c9b38a` / `#7f6334`), and four status colors as the only strong colors:
  working sage (`#7fb7a4` / `#2c7663`), blocked terracotta (`#e0806a` / `#b54d38`),
  done moss (`#a9c47f` / `#5b7c2b`), idle grey (`#77756f` / `#908c83`). `chrome` and `canvas` equal
  `background`, so the sidebar, the tab line and the terminal are one surface.

## The window

- One surface: no rounded sheet, no margins around it, and one 1px `border` line between the sidebar
  and the rest. Split panes keep their dividers. 78px sit above the terminal: the 46px tab line and
  the 32px pane header.
- `mods/tab-line` draws the tabs. It is Herdr's `sheet-tabs` with two changes: the active tab is a
  28px pill on `selected`, rounded 7 (Herdr's tab shape can't be seen on a flat window), and there are no Files and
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
  A terminal's address picks its Claude (one of 8), so it is stable and neighbours differ.
  An agent started from a plain shell, without a pane or without a status, is still listed.
- Order: needs you, working, done, idle, then pinned, then latest change. A sub-agent that needs
  you puts its parent under needs you.
- `tree.js` extends `spaces.js`, an unchanged copy of Herdr's `sheet-side/spaces.js` (mods can't
  import each other), so space menus, dragging, git and machines work as in Herdr. Copy it again
  when Herdr updates its own. Agents hang under their space, sub-agents under their agent; only
  running sub-agents are listed (and finished ones that have a pane of their own or a sub-agent still running). An agent is one 26px line: its program's icon, name and
  state; the time and the tokens are in the tooltip. Agents of an unknown space go under "Not in a space". Below
  160px wide it is a rail.
- `farm.js`: one Claude per agent, 40px wide and 10px apart, in the sidebar's space order and then by
  address, so nobody moves when a state changes. The pose is the state: working does its job,
  needing you waves under a red dot, done sits smiling, idle sleeps at 50%. Hover for the name, a
  click goes to it.
- A running sub-agent is a small Claude of the same character beside its agent, 20px apart. One that
  needs you waves with a red "!".
- `fit()`: the block is as wide as the herd (`layout.resize`), up to 480px or 40% of the line, whichever
  is less (`mods/tab-line` shares the line's width as `tab-line.width`). Without room for everyone, a
  number on each agent stands in for its sub-agents, then the quietest agents fold into a "+N" chip that names them
  on hover: idle first, then done, then working, then those that need you. At 480px that is nine
  agents, or eight and the chip.
- `art/` is all drawn by `scripts/build-art.py`, at 1px per art pixel. The motion is animated WebP,
  which only plays while the window is active. `--sheet out.html` writes a contact sheet.
- Tokens: `mods/tokens` runs `usage.py` every 5s while the window is visible and shares
  `by_terminal` as `tokens.usage`. In = new input + cache writes + cache reads.
- Claude Code sub-agents come from `<session>/subagents/agent-*.jsonl` and `.meta.json`. One is
  running until it is marked `finished`, is silent for 15 minutes (5 minutes when its session is
  idle), or is older than the running session.

## How it behaves

- Clicking a head row focuses that agent's pane. Clicking a sub-agent peeks at it
  (`terminal.peek`), or focuses it if it already has a pane; double-clicking gives it
  a pane (`terminal.keep`).
- Hovering a row writes its address to the shared key `lineage.hover` (null when the
  pointer leaves), for other mods to highlight.
- A finished sub-agent's dot narrows from 8px to 2px over 0.9s, then joins its parent's
  ticks. Ticks survive restarts; a parent's ticks are dropped a day after it is gone.
- Command palette: "Lineage: show or hide the graph" (`layout.toggle {id: "lineage"}`)
  and "Lineage: demo graph on or off" (made-up agents for screenshots; nothing clicks).
- Everything else is Herdr's `main` layout, Recess, the tab line and the footer.

## Built from

- `layouts/lineage.json`: a copy of Herdr's shipped `main` layout with
  - the `recess` tree in place of the Spaces and Agents blocks, and `tokens` in `sidebar-footer`;
  - `tabs` (now `mods/tab-line`) and `recess` side by side in a 46px row, `tab-line`;
  - no `corners` on `sheet`, no `sheet-right-margin` and no `work-bottom`;
  - a 1px `border` divider on the root, and two root additions,
  `"theme": { "light": "lineage-paper", "dark": "lineage-ink" }` and
  `"preview": "layouts/lineage.svg"`. To add the graph, put one new child at the end of the
  `sheet` row:
  `{ "id": "lineage", "type": "block", "size": { "px": 220 }, "min": 150, "max": 420,
  "content": { "mod": "lineage" } }`.
- `mods/lineage/main.js` (one view):
  - Reads `agents()` (status, `since`, pane, focus) and `terminals()` (`parent`, `state`,
    raw `status`), both live, so it redraws when they change; one 30s timer refreshes durations.
  - Roots are agents whose parent isn't a live terminal. Children are live terminals whose
    `parent` is the node, depth first. A sub-agent with a pane takes its status from
    `agents()`; one without takes the core's word, with `error` read as blocked.
  - Finishing: a live sub-agent seen last render, gone now, whose parent is still live.
    It shrinks (`.transition("width")` on the dot's id), and after 1.05s
    (`cx.timer.after`) it moves to `localStorage["ledger"]`: `{ parent: { ticks: [{name, at}], seen } }`.
  - Animation is native only (`.loop("opacity")`, `.transition("width")`); no redraw timers.
  - All colors come from `theme()`, so it works with any theme.
- `mods/lineage/demo.js`: the demo herd. `mods/lineage/mod.json`: `place: none` and the two
  palette entries.
- `themes/lineage-ink.json`, `themes/lineage-paper.json`: full `colors` sets, so nothing
  is derived. Named unlike the layout on purpose, so `settings.json` can use them too.
  `scripts/check-contrast.py` checks their shape and contrast (body text ≥ 4.5:1,
  status colors and `dim` ≥ 3:1 on `background`, `dim` also on `selected`).

## Watch out

- Herdr only sees sub-agents that have their own terminal (`hc run`). Claude Code's built-in
  Agent sub-agents don't, so `hooks/subagents.py` (its SubagentStart and SubagentStop hook)
  opens a placeholder terminal for each one and kills it at the end. Placeholders report
  no status.
- A sub-agent that ends while the Lineage column isn't drawn yet (before the layout first
  shows) leaves no tick: finishing is only seen as a change between two renders.
- The shrink relies on `.transition("width")` keeping state by element id across
  renders; if the dot just disappears, the tick still arrives.
- `herdr-app shot` returns the last rendered frame; after switching to the demo, wait for
  a redraw before taking `preview.png`.

## Done when

- `herdr-app check` passes for `mods/recess`, `mods/tab-line` and `mods/tokens`, and `node scripts/check-crew.mjs` and
  `python3 mods/tokens/usage.py --check` print ok.
- "Farm: demo herd on or off" shows seven Claudes at the end of the tab line: one waving under a red dot,
  two at work with three and one small Claudes of their own character, one sitting, two asleep, and
  one that takes turns at 8s each: working, sitting, asleep. The sidebar shows the same seven under
  their spaces, with four sub-agents.
- In a narrow window the Claudes fold and the tabs keep at least 60% of the line (down to a 180px line, where the chip alone is left).
- The Files and Changes icons in the footer open and close their panels.
- A Claude Code sub-agent appears under its agent within about 5s, and leaves when it ends.
- `herdr-app check mods/lineage` passes and `herdr-app status` lists no errors.
- `herdr-app do layout.switch '{"name":"lineage"}'` shows the Claudes on the tab line and the tree in
  the sidebar.
- With the graph's block added, the column is on the right, and with no agents running it shows
  only the resting line.
- With the graph's block added, "Lineage: demo graph on or off" draws three branches: herdr-themes (working, 4 live,
  six ticks), payments-api (blocked ring, count in `blocked`) and docs-site (idle, four ticks).
- With a dark appearance an empty terminal reads `#15161a`; with a light one, `#f6f3ec`.
- With the graph's block added, a sub-agent started with `hc run` from a running agent appears under it within a moment,
  and when it exits its dot narrows into a tick on the parent's line.
