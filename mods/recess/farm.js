// The herd: a small Claude for every agent, on the window's own background. Its pose is its
// state: working, waving when it needs you, sitting when done, asleep when idle, and a badge
// says the same. Running sub-agents play ball beside it, small ones of the same character. All
// art is drawn by scripts/build-art.py. Agents in one space stand on a faint tile in its color,
// a little stronger under the one you are in. Hover for the name, click to go there.

import { div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { shared, spaces } from "herdr";
import { SAYS, age, input, short, visit } from "./crew.js";
import { markFill } from "./spaces.js";

const POSES = { working: "work", blocked: "wave", done: "sit", idle: "sleep" };
const art = (file, left, w, h) => div().absolute().bottom(0).left(left).w(w).h(h)
  .child(image(`mods/recess/art/${file}`).size_full());

// The state its badge shows. When a number stands in for its sub-agents, one that needs you
// shows on the agent.
export const badgeOf = (a, kids) => (!kids && a.kids.some((k) => k.status === "blocked") ? "blocked" : a.status);

const disc = (size, color) => h_flex().absolute().size(size).rounded_full().bg(color).items_center().justify_center();
const alert = (t, id, size, top) => disc(size, t.blocked).id(id).loop("top", { from: top + 3, to: top, period: 900 })
  // Drawn: a "!" in type is too thin at this size.
  .child(div().absolute().left((size - 2) / 2).top((size - 7) / 2).w(2).h(4).bg(t.background))
  .child(div().absolute().left((size - 2) / 2).top((size + 3) / 2).size(2).bg(t.background));

function badge(t, status, id) {
  const glyph = (name, size, color) => svg(`mods/workspace-chrome/${name}.svg`).size(size).text_color(color);
  if (status === "blocked") return alert(t, id, 11, 0).left(31);
  if (status === "working") return div().absolute().top(0).left(31).child(glyph("spinner", 11, t.working).spin(900));
  if (status === "done") return disc(11, t.done).top(0).left(31).child(glyph("check", 8, t.background));
  if (status === "idle") return disc(11, t.dim).top(0).left(31).text_size(8.5).font_bold().text_color(t.background).child("z");
  return null; // it hasn't reported a status
}

const HOPS = [620, 840, 720]; // ms, so neighbours are never in step
const BALL = "#e9b53c"; // in both themes; not a state's color

// The sub-agents, hopping while a ball bounces along them. One that needs you stands and waves.
function playground(t, a) {
  const kids = a.kids.map((k, i) => {
    const stuck = k.status === "blocked", id = `herd-kid-${a.address}-${k.id}`;
    const el = div().id(id).absolute().left(38 + i * KID).w(24).h(26)
      .child(image(`mods/recess/art/kid${stuck ? "-wave" : ""}-${a.who}.webp`).size_full());
    return stuck ? el.top(16).child(alert(t, `${id}-badge`, 9, -10).right(0))
      : el.loop("top", { from: 16, to: 9, period: HOPS[i % HOPS.length], easing: "ease-out" });
  });
  if (!kids.length || a.kids.some((k) => k.status === "blocked")) return kids;
  return [...kids, div().id(`herd-ball-${a.address}`).absolute().size(6).rounded_full().bg(BALL)
    .loop("left", { from: 44, to: 32 + kids.length * KID, period: kids.length * 700, easing: "linear" })
    .loop("top", { from: 32, to: 4, period: 700, easing: "ease-out" })];
}

// Left to right in the sidebar's order, so nobody moves when a state changes: one list for each
// space, then one for the agents whose space isn't known.
export function line(herd, order) {
  const sorted = [...herd].sort((a, b) => a.address.localeCompare(b.address, "en", { numeric: true }));
  return [...order, null].map((space) => ({ space, agents: sorted.filter((a) => (order.includes(a.space) ? a.space : null) === space) }))
    .filter((group) => group.agents.length);
}

const SLOT = 50, KID = 20, CHIP = 44, PAD = 28, GAP = 8; // px: an agent, a sub-agent, the "+N" with its gap, both ends, between tiles
const MAX = 540, SHARE = 0.4; // the most the herd takes from the tabs: px, and of the whole line

// Who is drawn when there isn't room for everyone, and how wide that is. First a number stands
// in for the sub-agents, then the quietest agents fold into "+N". `herd` is in crew()'s order,
// so one that needs you is the last to fold.
export function fit(herd, line = Infinity) {
  const max = Math.min(MAX, Math.round(line * SHARE));
  const wide = (some) => PAD + some.length * SLOT + Math.max(0, new Set(some.map((a) => a.space)).size - 1) * GAP;
  const all = wide(herd), kids = herd.reduce((n, a) => n + a.kids.length, 0) * KID;
  if (all + kids <= max) return { shown: herd, folded: [], kids: true, px: herd.length ? all + kids : 1 };
  if (all <= max) return { shown: herd, folded: [], kids: false, px: all };
  let n = herd.length - 1;
  while (n > 0 && wide(herd.slice(0, n)) + CHIP > max) n -= 1;
  return { shown: herd.slice(0, n), folded: herd.slice(n), kids: false, px: wide(herd.slice(0, n)) + CHIP };
}

// `drawn` is what fit() returned.
export function farm(t, { shown, folded, kids }) {
  const now = Date.now();
  const live = !shared("recess.demo");
  const colors = shared("space.colors") ?? {};
  const tile = (color, alpha) => div().absolute().bottom(0).h(30).rounded(7).bg(color + alpha);
  const claude = (a, color) => div().id(`herd-${a.address}`).relative().flex_none()
    .w(SLOT - 10 + (kids ? a.kids.length * KID : 0)).h(42).cursor_pointer()
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .when(live, (el) => el.on_click(() => visit(a.address, a.paned)))
    .tooltip([
      a.where ? `${a.name} · ${a.where}` : a.name,
      `${SAYS[a.group]}${a.since ? ` for ${age(now - a.since)}` : ""}${a.tokens ? ` · ↑${short(input(a.tokens))} ↓${short(a.tokens.o)}` : ""}`,
      ...a.kids.map((k) => `+ ${k.name}`),
    ].join("\n"))
    .when(a.focused, (el) => el.child(tile(color, "24").left(-5).right(-5)))
    .child(art(`${POSES[a.status] ?? "stand"}-${a.who}.webp`, -12, 64, 44).opacity(a.group === "idle" ? 0.5 : 1))
    .when(kids, (el) => el.children(playground(t, a)))
    .when(!kids && a.kids.length > 0, (el) => el.child(h_flex().absolute().bottom(0).right(-6).h(14).min_w(14).px(3).justify_center().items_center().rounded(7)
      .bg(t.raised).text_size(10).font_medium().text_color(t.foreground).child(String(a.kids.length))))
    .children([badge(t, badgeOf(a, kids), `herd-badge-${a.address}`)].filter(Boolean));
  return h_flex().size_full().overflow_hidden().items_end().justify_end().gap(GAP).px(14).pb(4)
    .when(folded.length > 0, (el) => el.child(h_flex().id("herd-more").h(22).mb(7).px(7).flex_none().items_center().rounded(11)
      .text_size(11.5).font_medium().bg(t.raised).text_color(t.muted)
      .tooltip(folded.map((a) => `${a.name} · ${SAYS[a.group]}`).join("\n")).child(`+${folded.length}`)))
    .children(line(shown, spaces().map((s) => s.id)).map(({ space, agents }) => {
      const color = space === null ? t.foreground : markFill(t, colors[space]);
      return h_flex().relative().flex_none().h(42).px(5).gap(10)
        .when(space !== null, (el) => el.child(tile(color, "1a").left(0).right(0))).children(agents.map((a) => claude(a, color)));
    }));
}
