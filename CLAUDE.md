# Lineage for Herdr

RECIPE.md is the spec. README.md is for users. Installed copies live in `~/.config/herdr-app/`.

## Subagents (`.claude/agents/`)
- Before writing mod code that uses a Herdr or gpui-kit API you haven't confirmed: **herdr-api-expert**.
- Color changes: **theme-tuner** (it runs `scripts/check-contrast.py`).
- After changing the mod, layout or themes: **spec-auditor** and **live-verifier**, in parallel.
- When `layouts/lineage.json` changes or Herdr updates: **layout-differ**.

live-verifier drives the user's real Herdr window. It saves the layout and theme first and restores them at the end.
