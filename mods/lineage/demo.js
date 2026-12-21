// A made-up herd for "Lineage: demo graph on or off": for screenshots, and for
// seeing the look without running agents. Nothing in it can be clicked.

export function demo(now) {
  const ago = (min) => now - min * 60000;
  const agent = (address, space_name, status, since, focused = false) => ({
    address, pane: "", space_name, status, since: ago(since), focused, program: { name: "Claude Code" },
  });
  const kid = (address, parent, name, status, since) => ({ address, parent, name, status, state: "live", since: ago(since) });
  const roots = [
    agent("demo-1", "herdr-themes", "working", 14, true),
    agent("demo-2", "payments-api", "blocked", 3),
    agent("demo-3", "docs-site", "idle", 42),
  ];
  const all = [
    ...roots.map((a) => ({ address: a.address, state: "live" })),
    kid("demo-1a", "demo-1", "map the mod api", "working", 6),
    kid("demo-1b", "demo-1", "write the themes", "working", 4),
    kid("demo-1c", "demo-1b", "contrast check", "done", 1),
    kid("demo-1d", "demo-1", "draft recipe", "idle", 9),
    kid("demo-2a", "demo-2", "migrate ledger", "error", 3),
    kid("demo-2b", "demo-2", "replay webhooks", "working", 2),
  ];
  const ticks = (names, start) => names.map((name, i) => ({ name, at: ago(start - i * 3) }));
  return {
    all,
    roots,
    listed: new Map(),
    leaving: [],
    ledger: {
      "demo-1": { ticks: ticks(["read guide", "list repos", "fetch types", "read agents mod", "outline", "palette"], 40) },
      "demo-2": { ticks: ticks(["schema diff", "seed data"], 20) },
      "demo-3": { ticks: ticks(["link check", "spellcheck", "build", "deploy preview"], 90) },
    },
  };
}
