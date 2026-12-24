// The sidebar's one tree: each space, the agents in it, and the sub-agents they are
// running. spaces.js is Herdr's own Spaces list (copied from its sheet-side mod, as mods
// can't import each other), so its menu, dragging, git and machines work as before.

import { div, svg, image } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { checking, keys, run, setAgentOrder, shared, spaces, window } from "herdr";
import { SpaceList } from "./spaces.js";
import { ORDER, SAYS, age, crew, tokenTip, visit } from "./crew.js";

const glyph = (name, size, color) => svg(`mods/workspace-chrome/${name}.svg`).size(size).flex_none().text_color(color);

function mark(t, status) {
  const slot = h_flex().w(14).h(14).flex_none().items_center().justify_center();
  if (status === "blocked") return slot.rounded(4).bg(t.blocked).text_size(10.5).font_bold().text_color(t.background).child("!");
  if (status === "working") return slot.child(glyph("spinner", 12, t.working).spin(900));
  if (status === "done") return slot.child(glyph("check", 12, t.done));
  return slot.child(div().size(7).rounded_full().border(1.5).border_color(status === "idle" ? t.idle : t.unknown));
}

// The program's own icon, as on the tabs.
function icon(t, { program }) {
  const slot = div().size(14).flex_none();
  if (!program?.icon) return slot;
  return slot.child(program.tint ? svg(program.icon).size(14).text_color(t.muted) : image(program.icon).size(14));
}

function agentRow(t, a, live, now) {
  return h_flex().id(`agent-${a.address}`).h(26).mt(1).flex_none().pl(22).pr(8).gap(8).rounded(6).items_center().cursor_pointer()
    .when(a.group === "blocked", (el) => el.bg(t.blocked + "26"))
    .hover((s) => s.bg(t.hover))
    .tooltip([
      `${a.name}${a.machine ? ` · ${a.machine}` : ""}`,
      a.status === "unknown" ? "Hasn't reported a status" : `${SAYS[a.status]}${a.since ? ` for ${age(now - a.since)}` : ""}`,
      `Session, sub-agents included: ${tokenTip(a.tokens)}`,
    ].join("\n"))
    .when(live, (el) => el.on_click(() => visit(a.address, a.paned)))
    .child(icon(t, a))
    .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(a.group === "idle" && !a.focused ? t.muted : t.foreground)
      .when(a.focused, (el) => el.font_semibold()).child(a.name))
    .child(mark(t, a.status));
}

function kidRow(t, a, k, live, now) {
  return h_flex().id(`kid-${a.address}-${k.id}`).h(20).flex_none().pl(44 + 12 * (k.depth - 1)).pr(8).gap(8).rounded(6).items_center()
    .hover((s) => s.bg(t.hover))
    .tooltip([k.name, [k.type, k.model, `${k.status}${k.since ? ` for ${age(now - k.since)}` : ""}`].filter(Boolean).join(" · "), tokenTip(k.tokens)].join("\n"))
    // Claude Code's own sub-agents have no terminal: a click goes to their parent.
    .when(live, (el) => el.cursor_pointer().on_click(() => (k.terminal ? visit(k.terminal, k.paned) : visit(a.address, a.paned))))
    .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(k.focused ? t.foreground : t.dim)
      .when(k.focused, (el) => el.font_semibold()).child(k.name))
    .child(mark(t, k.status));
}

class Tree extends SpaceList {
  branches(t, members) {
    const now = Date.now();
    return members.flatMap((a) => [agentRow(t, a, this.live, now), ...a.kids.map((k) => kidRow(t, a, k, this.live, now))]);
  }

  row(r, t, fill, from, sp) {
    const members = this.herd.filter((a) => a.space === r.w.id);
    // The open space is told by its brighter name, not by a fill.
    return v_flex().flex_none().child(super.row(r, { ...t, selected: t.chrome }, fill, from, sp)).children(this.branches(t, members))
      .when(members.length > 0, (el) => el.pb(4));
  }

  compact(r, t, fill) {
    return v_flex().flex_none().items_center().child(super.compact(r, t, fill)).children(this.faces(t, this.herd.filter((a) => a.space === r.w.id)));
  }

  faces(t, members) {
    return members.map((a) => h_flex()
      .id(`rail-${a.address}`).h(26).w(40).gap(4).justify_center().rounded(6).items_center()
      .when(a.group === "blocked", (el) => el.bg(t.blocked + "40")).when(a.focused, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover))
      .tooltip(`${a.name} · ${SAYS[a.group]}`)
      .when(this.live, (el) => el.on_click(() => visit(a.address, a.paned)))
      .child(icon(t, a)).child(mark(t, a.status)));
  }
}

const MAC_KEYS = { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", secondary: "⌘" };

export class Sidebar {
  constructor(cx) {
    this.tree = new Tree(cx, !checking());
    this.scroll = ScrollHandle.new();
  }

  search(t) {
    const hint = keys().find((k) => k.section === "global" && k.action === "app.palette")?.keys?.split(" ")[0]
      .split("-").map((k) => MAC_KEYS[k] ?? k.toUpperCase()).join("");
    return h_flex().id("tree-search").h(28).mx(8).flex_none().items_center().px(9).gap(8).rounded(7)
      .bg(t.hover).text_color(t.dim).hover((s) => s.bg(t.selected).text_color(t.foreground)).cursor_pointer().on_click(() => run("app.palette"))
      .child(image("frame/welcome/herdr.png").size(16).rounded(4).flex_none())
      .child(div().flex_1().min_w(0).truncate().text_size(12.5).child("Search or run"))
      .when(Boolean(hint), (el) => el.child(div().flex_none().text_size(11).child(hint)));
  }

  // Click a count to go to the first agent in that state.
  heading(t, herd, live) {
    const chip = (status) => {
      const them = herd.filter((a) => a.group === status);
      return h_flex().id(`count-${status}`).flex_none().h(20).px(4).gap(4).rounded(5).items_center().tooltip(`${SAYS[status]}: ${them.length}`)
        .text_color(t[status]).when(status === "blocked", (el) => el.bg(t.blocked + "26").font_semibold())
        .hover((s) => s.bg(t.hover))
        .when(live, (el) => el.cursor_pointer().on_click(() => visit(them[0].address, them[0].paned)))
        .child(mark(t, status)).child(String(them.length));
    };
    return h_flex().h(30).mt(1).mx(8).px(8).gap(4).flex_none().items_center().text_size(11.5)
      .child(div().flex_1().font_medium().text_color(t.dim).child("Spaces"))
      .children(ORDER.filter((s) => herd.some((a) => a.group === s)).map(chip))
      .child(this.plus(t));
  }

  plus(t) {
    return h_flex().id("tree-new-space").size(26).flex_none().items_center().justify_center().rounded(7).cursor_pointer()
      .hover((s) => s.bg(t.hover)).tooltip("New space").on_click(() => run("space.new")).child(glyph("plus", 15, t.dim));
  }

  render(t, narrow) {
    const sp = spaces();
    const tree = this.tree;
    tree.live = !shared("recess.demo");
    tree.herd = crew();
    const known = new Set(sp.map((s) => s.id));
    const stray = tree.herd.filter((a) => !known.has(a.space));
    if (tree.live) setAgentOrder([...sp.flatMap((s) => tree.herd.filter((a) => a.space === s.id)), ...stray].map((a) => a.address));
    const rows = tree.rows(t, narrow, sp);
    // Keep the shown space in view when it changes.
    const active = sp.find((s) => s.active)?.id;
    if (active !== this.revealed && tree.activeAt >= 0) {
      this.revealed = active;
      this.scroll.scroll_to_item(tree.activeAt);
    }
    const drop = (cx) => {
      if (tree.pressed === null) return;
      tree.pressed = tree.over = null;
      cx.notify();
    };
    return v_flex().size_full().min_h(0).text_size(13)
      .on_window_mouse_move((e, cx) => { if (e.pressed_button !== "left") drop(cx); })
      // On a Mac the window buttons sit where the top row's search field would be.
      .when(!narrow && window()?.platform === "macos" && !window()?.fullscreen, (el) => el.child(this.search(t)))
      .child(narrow ? h_flex().h(30).flex_none().justify_center().child(this.plus(t)) : this.heading(t, tree.herd, tree.live))
      .child(v_flex().id("tree-rows").flex_1().min_h(0).px(narrow ? 0 : 8).pb(8).overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
        .on_mouse_up("left", (_e, cx) => drop(cx))
        .children(rows)
        .when(narrow, (el) => el.child(v_flex().flex_none().items_center().children(tree.faces(t, stray))))
        .when(stray.length > 0 && !narrow, (el) => el.child(v_flex().flex_none()
          .child(div().px(8).pt(6).text_size(11.5).text_color(t.dim).child("Not in a space")).children(tree.branches(t, stray)))))
      .when(narrow, (el) => el.child(h_flex().h(28).flex_none().items_center().justify_center()
        .child(div().id("tree-expand").text_color(t.dim).hover((s) => s.text_color(t.foreground)).tooltip("Expand sidebar")
          // The width sheet-side remembered when it folded the sidebar.
          .on_click(() => run("layout.resize", { id: "sidebar", px: shared(JSON.stringify(["sidebar.width", shared("layout")])) ?? 268 }))
          .child("»"))));
  }
}
