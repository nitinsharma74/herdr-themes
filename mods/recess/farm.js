// The herd: a small Claude for every agent, on the window's own background. Its pose is its
// state: working, waving when it needs you, sitting when done, asleep when idle. Running
// sub-agents stand beside it, small ones of the same character. All art is drawn by
// scripts/build-art.py. Hover for the name, click to go there.

import { div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { shared, spaces } from "herdr";
import { SAYS, age, crew, input, short, visit } from "./crew.js";

const POSES = { working: "work", blocked: "wave", done: "sit", idle: "sleep" };
const art = (file, left, w, h) => div().absolute().bottom(0).left(left).w(w).h(h)
  .child(image(`mods/recess/art/${file}`).size_full());

// Left to right in the sidebar's order, so nobody moves when a state changes.
export function line(herd, order) {
  const rank = (a) => order.indexOf(a.space) + 1 || order.length + 1;
  return [...herd].sort((a, b) => rank(a) - rank(b) || a.address.localeCompare(b.address, "en", { numeric: true }));
}

const SLOT = 50, KID = 20, CHIP = 44, PAD = 28; // px: an agent, a sub-agent, the "+N", both ends
const MAX = 480, SHARE = 0.4; // the most the herd takes from the tabs: px, and of the whole line

// Who is drawn when there isn't room for everyone, and how wide that is. First a number stands
// in for the sub-agents, then the quietest agents fold into "+N". `herd` is in crew()'s order,
// so one that needs you is the last to fold.
export function fit(herd, line = Infinity) {
  const max = Math.min(MAX, Math.round(line * SHARE));
  const all = PAD + herd.length * SLOT, kids = herd.reduce((n, a) => n + a.kids.length, 0) * KID;
  if (all + kids <= max) return { shown: herd, folded: [], kids: true, px: herd.length ? all + kids : 1 };
  if (all <= max) return { shown: herd, folded: [], kids: false, px: all };
  const n = Math.max(0, Math.floor((max - PAD - CHIP) / SLOT));
  return { shown: herd.slice(0, n), folded: herd.slice(n), kids: false, px: PAD + CHIP + n * SLOT };
}

export function farm(t) {
  const now = Date.now();
  const live = !shared("recess.demo");
  const { shown, folded, kids } = fit(crew(), shared("tab-line.width") ?? undefined);
  return h_flex().size_full().overflow_hidden().items_end().justify_end().gap(10).px(14).pb(4)
    .when(folded.length > 0, (el) => el.child(h_flex().id("herd-more").h(22).mb(7).px(7).flex_none().items_center().rounded(11)
      .text_size(11.5).font_medium().bg(t.raised).text_color(t.muted)
      .tooltip(folded.map((a) => `${a.name} · ${SAYS[a.group]}`).join("\n")).child(`+${folded.length}`)))
    .children(line(shown, spaces().map((s) => s.id)).map((a) => div().id(`herd-${a.address}`).relative().flex_none()
      .w(SLOT - 10 + (kids ? a.kids.length * KID : 0)).h(42).cursor_pointer()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .when(live, (el) => el.on_click(() => visit(a.address, a.paned)))
      .tooltip([
        a.where ? `${a.name} · ${a.where}` : a.name,
        `${SAYS[a.group]}${a.since ? ` for ${age(now - a.since)}` : ""}${a.tokens ? ` · ↑${short(input(a.tokens))} ↓${short(a.tokens.o)}` : ""}`,
        ...a.kids.map((k) => `+ ${k.name}`),
      ].join("\n"))
      .child(art(`${POSES[a.status] ?? "stand"}-${a.who.who}.webp`, -12, 64, 44).opacity(a.group === "idle" ? 0.5 : 1))
      .when(kids, (el) => el.children(a.kids.map((k, i) => art(`kid${k.status === "blocked" ? "-wave" : ""}-${a.who.who}.webp`, 38 + i * KID, 24, 26))))
      .when(!kids && a.kids.length > 0, (el) => el.child(h_flex().absolute().bottom(0).right(-6).h(14).min_w(14).px(3).justify_center().items_center().rounded(7)
        .bg(t.raised).text_size(10).font_medium().text_color(t.foreground).child(String(a.kids.length))))
      .when(a.group === "blocked", (el) => el.child(div().absolute().top(0).right(0).size(6).rounded_full().bg(t.blocked)))));
}
