// Who is in the herd, for the sidebar tree and the farm: every agent, what it is
// doing, its tokens, its running sub-agents, and which Claude it is.

import { agents, run, shared, terminals } from "herdr";
import { demo } from "./demo.js";

export const ORDER = ["blocked", "working", "done", "idle"];
export const SAYS = { blocked: "Needs you", working: "Working", done: "Done", idle: "Idle" };

const NAMES = ["Pip", "Zuzu", "Boots", "Clover", "Sprig", "Wisp", "Nib", "Gizmo", "Tansy", "Hop", "Fizz", "Boo",
  "Dot", "Radar", "Miso", "Thistle", "Rook", "Haze", "Bean", "Comet", "Olive", "Bramble", "Juniper"];
// The eight Claudes on the farm, in the order of scripts/build-art.py.
const FARMERS = ["farmer", "beekeeper", "gardener", "shepherd", "wizard", "rainmaker", "cowhand", "sower"];

// Addresses count up (t1b, t1c), so neighbours are always different farmers, and a
// terminal keeps its own for life.
export function claudeOf(address) {
  const n = parseInt(address.split("/").pop().replace(/^\D/, ""), 36) || 0;
  const who = n % FARMERS.length;
  return { name: NAMES[n % NAMES.length], who, role: FARMERS[who] };
}

export const input = (u) => u.i + u.cw + u.cr;

export function short(n) {
  if (n < 1000) return String(n);
  if (n < 999500) return `${(n / 1e3).toFixed(n < 9950 ? 1 : 0)}K`;
  return `${(n / 1e6).toFixed(n < 1e7 ? 2 : 1)}M`;
}

export const tokenTip = (u) => (u
  ? `${short(input(u))} tokens in (new ${short(u.i)}, cache write ${short(u.cw)}, cache read ${short(u.cr)}) · ${short(u.o)} out`
  : "No token data (only Claude Code sessions on this computer have it)");

export function age(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  return m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
}

// A terminal without a pane can't be focused, only peeked at.
export const visit = (terminal, paned) => run(paned ? "pane.focus" : "terminal.peek", { terminal });

// The core's word for a terminal that isn't in agents().
const coreStatus = (k) => (k.status === "error" ? "blocked" : ORDER.includes(k.status) ? k.status : "unknown");

const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();

// The sub-agents under `address`, depth first: Claude Code's own (from its transcripts)
// and the ones that are terminals (`hc run`), but not the placeholders of hooks/subagents.py.
function kidsOf(address, all, listed, usage, depth = 1) {
  const own = usage[address]?.subagents ?? [];
  return [
    ...own.map((s) => ({ ...s, depth: depth + s.depth - 1 })),
    ...all.filter((k) => k.parent === address && k.state === "live" && !k.labels?.["recess.placeholder"]).flatMap((k) => {
      const below = kidsOf(k.address, all, listed, usage, depth + 1);
      // Gone once it has finished, unless it has a pane or something still running under it.
      if (!listed.has(k.address) && ["done", "idle"].includes(k.status) && !below.length) return [];
      return [{
        id: k.address,
        terminal: k.address,
        paned: listed.has(k.address),
        name: k.name || k.template || k.program?.name || k.address,
        depth,
        status: listed.get(k.address)?.status ?? coreStatus(k),
        since: listed.get(k.address)?.since ?? k.status_ms ?? null,
        tokens: usage[k.address]?.session ?? null,
      }, ...below];
    }),
  ];
}

export function crew() {
  if (shared("recess.demo")) return demo(Date.now());
  const usage = shared("tokens.usage") ?? {};
  const all = terminals();
  const list = agents();
  const listed = new Map(list.map((a) => [a.address, a]));
  // An agent with no pane or no reported status isn't in agents(); it still gets a row.
  const silent = all.filter((k) => k.state === "live" && k.program?.agent && !listed.has(k.address))
    .map((k) => ({ address: k.address, status: coreStatus(k), since: k.status_ms ?? null, program: k.program, title: k.title, space_name: k.where?.split(" / ")[0] }));
  // Nested only if a live agent above it draws it: one started from a plain shell is its own root.
  const parentOf = new Map(all.filter((k) => k.state === "live").map((k) => [k.address, k.parent]));
  const herd = [...list, ...silent];
  const drawn = new Set(herd.map((a) => a.address));
  // Its space: its own pane's, else the one its nearest terminal above is in.
  const labels = new Map(all.map((k) => [k.address, k.labels?.["herdr.space"]]));
  const spaceOf = (address) => (address ? labels.get(address) ?? spaceOf(parentOf.get(address)) : null);
  const nested = (address) => {
    const parent = parentOf.get(address);
    return parentOf.has(parent) && (drawn.has(parent) || nested(parent));
  };
  const found = herd.filter((a) => !nested(a.address)).map((a) => {
    const kids = kidsOf(a.address, all, listed, usage);
    return {
      address: a.address,
      paned: listed.has(a.address),
      who: claudeOf(a.address),
      space: a.space ?? spaceOf(a.address),
      program: a.program,
      status: a.status,
      // A sub-agent that needs you puts its parent under "Needs you".
      group: kids.some((k) => k.status === "blocked") ? "blocked" : a.status === "unknown" ? "idle" : a.status,
      name: a.pane_name || usage[a.address]?.name || clean(a.title) || a.program?.name || a.address,
      where: a.space_name ?? "",
      machine: a.address.includes("/") ? a.address.split("/")[0] : null,
      since: a.since,
      focused: Boolean(a.focused),
      pinned: Boolean(a.pinned),
      tokens: usage[a.address]?.session ?? null,
      kids,
    };
  });
  return found.sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group)
    || b.pinned - a.pinned || (b.since ?? 0) - (a.since ?? 0));
}
