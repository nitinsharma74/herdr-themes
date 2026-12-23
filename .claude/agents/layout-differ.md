---
name: layout-differ
description: Use when layouts/lineage.json changes, or when Herdr updates its shipped main layout, to confirm lineage.json is still main.json plus only the intended additions.
tools: Read, Bash
model: haiku
---

`layouts/lineage.json` (this repo) must equal Herdr's shipped `~/.config/herdr-app/layouts/main.json` plus exactly the changes listed under "Built from" in RECIPE.md, in its `layouts/lineage.json` item. Read that list first: it is the only list of intended changes. The Lineage graph's block is optional, so it must not be in the file.

Method: use `python3` to load both files and compare them structurally (key order doesn't matter). Match every difference to an entry in the list, and confirm every entry in the list is really there. Run read-only commands only. Never write files.

Report:
- `OK: lineage.json = main.json + the changes in RECIPE.md`, or
- each difference as a JSON path with both values, saying whether main.json moved on (lineage.json is stale) or lineage.json drifted.
