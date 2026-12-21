# Lineage

Herdr's own window with a slim graph on the right. Every agent is a line, and each
sub-agent it starts with `hc run` forks off that line as a dot. Dots show status:
working dots pulse slowly, blocked dots wear a ring, done dots are faded and idle
dots are dim. When a sub-agent finishes, its dot narrows into a small tick on its
parent's line, so each line keeps a quiet record of the work done. When every
agent is idle, the graph shows a single resting line. It comes with an ink (dark)
and paper (light) theme pair and follows the system's appearance.

![Lineage](preview.png)

## What you see

- Herdr's default `main` layout (sidebar, tabs, panes, optional Files/Changes panel),
  unchanged apart from a **Lineage column**: 220px wide (150–420, can be resized), on the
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
  done moss (`#a9c47f` / `#5b7c2b`), idle grey (`#77756f` / `#9b978e`).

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
- Everything else is Herdr's `main` layout.

## Built from

- `layouts/lineage.json`: a copy of Herdr's shipped `main` layout with two root additions,
  `"theme": { "light": "lineage-paper", "dark": "lineage-ink" }` and
  `"preview": "layouts/lineage.svg"`, and one new child at the end of the `sheet` row:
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
  status colors and `dim` ≥ 3:1 on `background`).

## Watch out

- Only sub-agents started as their own terminals with `hc run` show up. Agents that run
  helpers inside their own process (Claude Code's Task/Agent sub-agents, for example)
  look like a single agent to Herdr. The README has a CLAUDE.md snippet to ask the main
  agent to use `hc run` instead.
- A sub-agent that ends while the Lineage column isn't drawn yet (before the layout first
  shows) leaves no tick: finishing is only seen as a change between two renders.
- The shrink relies on `.transition("width")` keeping state by element id across
  renders; if the dot just disappears, the tick still arrives.
- `herdr-app shot` returns the last rendered frame; after switching to the demo, wait for
  a redraw before taking `preview.png`.

## Done when

- `herdr-app check mods/lineage` passes and `herdr-app status` lists no errors.
- `herdr-app do layout.switch '{"name":"lineage"}'` shows the column on the right, and
  with no agents running it shows only the resting line.
- "Lineage: demo graph on or off" draws three branches: herdr-themes (working, 4 live,
  six ticks), payments-api (blocked ring, count in `blocked`) and docs-site (idle, four ticks).
- With a dark appearance an empty terminal reads `#15161a`; with a light one, `#f6f3ec`.
- A sub-agent started with `hc run` from a running agent appears under it within a moment,
  and when it exits its dot narrows into a tick on the parent's line.
