// A made-up herd in every state, for trying the look and for screenshots.

import { agents, spaces } from "herdr";
import { claudeOf } from "./crew.js";

export const DEMO_STEP = 8000; // ms; one agent works, finishes and rests in turn

const u = (i, o) => ({ i: 40, o, cw: Math.round(i * 0.2), cr: Math.round(i * 0.8) });

export function demo(now) {
  const ago = (m) => now - m * 60000;
  const homes = spaces();
  const program = agents()[0]?.program; // for its icon
  let n = 0;
  const kid = (id, name, m, i, o, status = "working") => ({ id, name, status, since: ago(m), tokens: u(i, o), depth: 1 });
  const agent = (address, name, status, m, i, o, kids = [], focused = false) => {
    const home = homes[n++ % Math.max(homes.length, 1)];
    return { address, program, who: claudeOf(address), status, group: kids.some((k) => k.status === "blocked") ? "blocked" : status, name, where: home?.name ?? "", space: home?.id ?? null, machine: null,
      since: ago(m), focused, pinned: false, paned: true, tokens: u(i, o), kids };
  };
  return [
    agent("t10", "Rotate webhook secrets", "blocked", 3, 412000, 9100),
    agent("t11", "Playground panel", "working", 6, 1240000, 138200, [
      kid("k1", "Draw the mascots", 2, 88000, 4100),
      kid("k2", "Check the contrast", 1, 23000, 900),
      kid("k3", "Read the mod API", 1, 54000, 1200),
    ], true),
    agent("t12", "Backfill bronze tables", "working", 14, 620000, 41000, [
      kid("k4", "Compare row counts", 1, 31000, 700),
      kid("k5", "Drop the old partitions", 1, 12000, 300, "blocked"),
    ]),
    agent("t13", "Tune the ranking query", ["working", "done", "idle"][Math.floor(now / DEMO_STEP) % 3], 1, 91000, 3300),
    agent("t14", "Update the changelog", "done", 2, 77000, 5200),
    agent("t15", "Terraform cleanup", "idle", 48, 203000, 8800),
    agent("t16", "Quick questions", "idle", 190, 31000, 1200),
  ];
}
