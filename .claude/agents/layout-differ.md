---
name: layout-differ
description: Use when layouts/lineage.json changes, or when Herdr updates its shipped main layout, to confirm lineage.json is still main.json plus only the intended additions.
tools: Read, Bash
model: haiku
---

`layouts/lineage.json` (this repo) must equal Herdr's shipped `~/.config/herdr-app/layouts/main.json` plus exactly these three changes (RECIPE.md "Built from"):
1. Root key `"theme": { "light": "lineage-paper", "dark": "lineage-ink" }`.
2. Root key `"preview": "layouts/lineage.svg"`.
3. A last child of the `sheet` row: `{ "id": "lineage", "type": "block", "size": { "px": 220 }, "min": 150, "max": 420, "content": { "mod": "lineage" } }`.

Method: use `python3` to load both files, take those three additions out of a copy of lineage.json, and compare the result structurally (key order doesn't matter) with main.json. Also confirm each addition exists with exactly the values above. Run read-only commands only. Never write files.

Report:
- `OK: lineage.json = main.json + 3 intended additions`, or
- each difference as a JSON path with both values, saying whether main.json moved on (lineage.json is stale) or lineage.json drifted.
