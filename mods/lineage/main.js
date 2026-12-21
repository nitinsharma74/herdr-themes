// Lineage: every agent is a line, and each sub-agent it starts with `hc run` forks
// off it as a dot. A finished sub-agent shrinks into a tick on its parent's line,
// so the line keeps a quiet record of the work done. When nothing is happening,
// the panel shows one resting line and nothing else.

import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, terminals, theme, run, setShared, nextCommand } from "herdr";
import { demo } from "./demo.js";

const RANK = { blocked: 4, done: 3, working: 2, idle: 1, unknown: 0 };
const ROW = 24;           // px per row
const LANE = 14;          // px per tree column; lines and dots sit 6px in
const SHRINK = 900;       // ms a finished dot takes to become a tick
const TICKS = 24;         // ticks kept per parent
const FORGET = 86400000;  // a parent gone this long loses its ticks

function duration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

// A sub-agent with a pane is in agents() with its own status. One without a pane
// has only the core's word, read as the shipped agents mod does: error is blocked.
function statusOf(k, listed) {
  if (listed.has(k.address)) return listed.get(k.address);
  if (k.status === "error") return "blocked";
  return k.status in RANK ? k.status : "unknown";
}

const kidName = (k) => k.name || k.template || k.program?.name || k.address;
const rootName = (a) => a.pane_name || a.space_name || a.program?.name || a.address;

// One tree column in front of a row: "│" carries a line on, "├" forks off it,
// "└" forks off and ends it, "" is empty.
function lineCol(t, l) {
  const col = div().w(LANE).h(ROW).flex_none();
  if (!l) return col;
  if (l === "│") return col.child(div().ml(6).w(1).h(ROW).bg(t.input));
  if (l === "└") return col.child(div().ml(6).w(8).h(ROW / 2 + 1).border_l(1).border_b(1).rounded_bl(5).border_color(t.input));
  // Padding, not a margin on the stub: block layout would collapse the stub's top
  // margin through this box and push its line down half a row.
  return col.child(div().ml(6).w(8).h(ROW).pt(ROW / 2).border_l(1).border_color(t.input)
    .child(div().w(8).h(1).bg(t.input)));
}

// The dot for a status, in a lane that also carries the line down to the node's
// children (`below`). working pulses, blocked wears a ring, done is faded,
// idle is dim and unknown is hollow. A leaving dot narrows into a tick.
function dotLane(t, status, id, { below = false, leaving = false } = {}) {
  const color = t[status] ?? t.dim;
  let dot = div().id(`dot-${id}`).h(8).flex_none().transition("width", { duration: SHRINK, easing: "ease-in" });
  if (leaving) dot = dot.w(2).rounded(1).bg(t.done + "99");
  else if (status === "working") dot = dot.w(8).rounded(4).bg(color).loop("opacity", { from: 0.35, to: 1, period: 1600 });
  else if (status === "done") dot = dot.w(8).rounded(4).bg(color + "80");
  else if (status === "idle") dot = dot.w(8).rounded(4).bg(color);
  else if (status === "unknown") dot = dot.w(8).rounded(4).border(1).border_color(color);
  else dot = dot.w(8).rounded(4).bg(color);
  const ringed = status === "blocked" && !leaving;
  const mark = ringed
    ? div().size(12).flex_none().rounded(6).border(1.5).border_color(color + "66").flex().items_center().justify_center().child(dot)
    : dot.ml(2);
  const size = ringed ? 12 : 8;
  return v_flex().w(LANE).h(ROW).flex_none()
    .child(div().h((ROW - size) / 2).flex_none())
    .child(mark)
    .when(below, (el) => el.child(div().ml(6).w(1).flex_1().bg(t.input)));
}

export default class Lineage extends View {
  init(_props, cx) {
    this.demo = false;
    this.prev = new Map();    // live sub-agents at the last render: address → { parent, name }
    this.leaving = new Map(); // finished and shrinking: address → { parent, name, at }
    this.changed = {};        // sub-agent address → { s, at }: when its status last changed
    this.seen = {};           // parent address → when it was last alive (ms)
    try { this.ledger = JSON.parse(localStorage.getItem("ledger") ?? "{}"); } catch { this.ledger = {}; }
    if (!this.ledger || typeof this.ledger !== "object" || Array.isArray(this.ledger)) this.ledger = {};
    // The durations only change by the minute.
    cx.timer.every(30000, (cx) => cx.notify());
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "demo") {
          this.demo = !this.demo;
          cx.notify();
        }
      }
    });
  }

  save() {
    localStorage.setItem("ledger", JSON.stringify(this.ledger));
  }

  // A live sub-agent that disappears while its parent lives on has finished: it
  // starts shrinking, and a moment later becomes a tick on the parent's line.
  // A parent that disappears too isn't news, so a reconnect that briefly empties
  // terminals() marks nothing.
  track(all, alive, listed, cx, now) {
    const live = new Map();
    for (const k of all) if (k.parent && k.state === "live") live.set(k.address, { parent: k.parent, name: kidName(k) });
    for (const [address, k] of this.prev) {
      if (live.has(address) || this.leaving.has(address) || !alive.has(k.parent)) continue;
      this.leaving.set(address, { ...k, at: now });
      cx.timer.after(SHRINK + 150, (cx) => {
        this.settle(address);
        cx.notify();
      });
    }
    this.prev = live;

    for (const k of all) {
      if (!live.has(k.address)) continue;
      const s = statusOf(k, listed);
      if (this.changed[k.address]?.s !== s) this.changed[k.address] = { s, at: now };
    }
    for (const address of Object.keys(this.changed)) if (!live.has(address)) delete this.changed[address];

    let dirty = false;
    for (const parent of Object.keys(this.ledger)) {
      if (alive.has(parent)) this.seen[parent] = now;
      else if (now - (this.seen[parent] ?? this.ledger[parent].seen ?? 0) > FORGET) {
        delete this.ledger[parent];
        dirty = true;
      }
    }
    if (dirty) this.save();
  }

  settle(address) {
    const k = this.leaving.get(address);
    if (!k) return;
    this.leaving.delete(address);
    const entry = (this.ledger[k.parent] ??= { ticks: [] });
    entry.ticks = [...entry.ticks, { name: k.name, at: k.at }].slice(-TICKS);
    entry.seen = Date.now();
    this.save();
  }

  // The rows under `address`, depth first: live sub-agents, then shrinking ones,
  // then one row of ticks. `lines` are the tree columns in front of each row.
  rows(data, address, lead = []) {
    const kids = data.all.filter((k) => k.parent === address && k.state === "live");
    const going = data.leaving.filter((k) => k.parent === address);
    const ticks = data.ledger[address]?.ticks ?? [];
    const items = [
      ...kids.map((k) => ({ kind: "kid", k })),
      ...going.map((k) => ({ kind: "kid", k: { ...k, leaving: true } })),
      ...(ticks.length ? [{ kind: "ticks", ticks, parent: address }] : []),
    ];
    return items.flatMap((it, i) => {
      const last = i === items.length - 1;
      const row = { ...it, lines: [...lead, last ? "└" : "├"] };
      if (it.kind !== "kid" || it.k.leaving) return [row];
      const below = this.rows(data, it.k.address, [...lead, last ? "" : "│"]);
      row.below = below.length > 0;
      return [row, ...below];
    });
  }

  hover(address) {
    return (on) => setShared("lineage.hover", on ? address : null);
  }

  rootRow(t, a, subs, now) {
    const kids = subs.filter((r) => r.kind === "kid" && !r.k.leaving);
    const worst = kids.reduce((m, r) => Math.max(m, RANK[r.status] ?? 0), 0);
    return h_flex()
      .id(`ln-${a.address}`)
      .h(ROW)
      .pl(10)
      .pr(10)
      .flex_none()
      .items_center()
      .rounded(6)
      .when(Boolean(a.focused), (el) => el.bg(t.selected))
      .hover((s) => s.bg(t.hover))
      .on_hover(this.hover(a.address))
      .when(!this.demo, (el) => el.on_click(() => run("pane.focus", { pane: a.pane })))
      .tooltip(`${rootName(a)} · ${a.status}${a.since ? ` for ${duration(now - a.since)}` : ""}`)
      .child(dotLane(t, a.status, a.address, { below: subs.length > 0 }))
      .child(div().flex_1().min_w(0).ml(2).truncate().text_size(12.5).font_medium().text_color(t.foreground).child(rootName(a)))
      .when(kids.length > 0, (el) => el.child(div().flex_none().text_size(10.5)
        .text_color(worst === RANK.blocked ? t.blocked : t.dim).child(String(kids.length))));
  }

  kidRow(t, r, data, now) {
    const k = r.k;
    const status = k.leaving ? "done" : r.status;
    const since = k.since ?? this.changed[k.address]?.at;
    const listed = data.listed.has(k.address);
    return h_flex()
      .id(`ln-${k.address}`)
      .h(ROW)
      .pl(10)
      .pr(10)
      .flex_none()
      .items_center()
      .rounded(6)
      .hover((s) => s.bg(t.hover))
      .on_hover(this.hover(k.address))
      .when(!this.demo && !k.leaving, (el) => el.on_click((e) => {
        // Double-click gives it a pane; a click looks in, or focuses one that has a pane.
        if (e.click_count === 2) run("terminal.keep", { terminal: k.address });
        else if (listed) run("pane.focus", { terminal: k.address });
        else run("terminal.peek", { terminal: k.address });
      }))
      .tooltip(k.leaving ? `${k.name} · finished` : `${kidName(k)} · ${status}${since ? ` for ${duration(now - since)}` : ""}`)
      .children(r.lines.map((l) => lineCol(t, l)))
      .child(dotLane(t, status, k.address, { below: Boolean(r.below), leaving: Boolean(k.leaving) }))
      .child(div().flex_1().min_w(0).ml(2).truncate().text_size(12)
        .text_color(status === "idle" || k.leaving ? t.dim : t.muted).child(k.leaving ? k.name : kidName(k)))
      .when(Boolean(since) && !k.leaving, (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child(duration(now - since))));
  }

  ticksRow(t, r, now) {
    return h_flex()
      .h(ROW)
      .pl(10)
      .pr(10)
      .flex_none()
      .items_center()
      .children(r.lines.map((l) => lineCol(t, l)))
      .child(h_flex().ml(2).gap(3).items_center().overflow_hidden().children(r.ticks.map((tk, i) => div()
        .id(`tick-${r.parent}-${i}`)
        .w(2)
        .h(8)
        .flex_none()
        .rounded(1)
        .bg(t.done + "80")
        .hover((s) => s.bg(t.done))
        .tooltip(`${tk.name} · finished ${duration(now - tk.at)} ago`))));
  }

  // One short line in the middle of the panel.
  resting(t, count) {
    return v_flex()
      .size_full()
      .bg(t.background)
      .items_center()
      .justify_center()
      .child(div().id("ln-rest").w(48).h(1).bg(t.input)
        .tooltip(count ? `${count} agent${count === 1 ? "" : "s"}, all resting` : "No agents yet"));
  }

  render(cx) {
    const t = theme();
    const now = Date.now();
    let data;
    if (this.demo) {
      data = demo(now);
    } else {
      const all = terminals();
      const list = agents();
      const listed = new Map(list.map((a) => [a.address, a.status]));
      const alive = new Set(all.filter((k) => k.state === "live").map((k) => k.address));
      this.track(all, alive, listed, cx, now);
      // A kept sub-agent is in agents() too: its parent's line shows it, not a line of its own.
      const parentOf = new Map(all.map((k) => [k.address, k.parent]));
      const roots = list.filter((a) => !(parentOf.get(a.address) && alive.has(parentOf.get(a.address))));
      const leaving = [...this.leaving].map(([address, k]) => ({ address, ...k }));
      data = { all, roots, listed, leaving, ledger: this.ledger };
    }

    const branches = data.roots.map((a) => {
      const subs = this.rows(data, a.address).map((r) => (r.kind === "kid" ? { ...r, status: statusOf(r.k, data.listed) } : r));
      return { a, subs };
    });
    const quiet = branches.every(({ a, subs }) => a.status === "idle"
      && subs.every((r) => r.kind === "ticks" || (!r.k.leaving && r.status === "idle")));
    if (quiet) return this.resting(t, branches.length);

    return v_flex()
      .size_full()
      .min_h(0)
      .bg(t.background)
      .child(v_flex().id("ln-list").flex_1().min_h(0).px(4).pt(10).pb(10).gap(8).overflow_y_scrollbar()
        .children(branches.map(({ a, subs }) => v_flex().flex_none()
          .child(this.rootRow(t, a, subs, now))
          .children(subs.map((r) => (r.kind === "ticks" ? this.ticksRow(t, r, now) : this.kidRow(t, r, data, now)))))));
  }
}
