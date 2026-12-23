// The sidebar's footer: the machine, Files and Changes, and today's Claude Code tokens across
// every session on this computer. Hover the number for the breakdown and each running agent's
// session. The numbers come from usage.py, which reads Claude Code's local transcripts. They are
// shared as "tokens.usage" ({ address: { session, name, subagents } }) for the Recess mod.

import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, appHome, checking, exec, focused, layout, nextCommand, openOverlay, run, setShared, shared, spaces, theme, updates, window } from "herdr";

const EVERY = 5000; // ms between refreshes
const KEYS = { i: "input", o: "output", cw: "cache write", cr: "cache read" };

const sum = (u) => (u ? u.i + u.o + u.cw + u.cr : 0);

function short(n) {
  if (n < 1000) return String(n);
  if (n < 999500) return `${(n / 1e3).toFixed(n < 9950 ? 1 : 0)}K`;
  if (n < 999950000) return `${(n / 1e6).toFixed(n < 9995000 ? 2 : 1)}M`;
  return `${(n / 1e9).toFixed(2)}B`;
}

const breakdown = (u) => Object.entries(KEYS).map(([k, label]) => `${label} ${short(u[k])}`).join(" · ");

function findNode(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export default class Tokens extends View {
  init(_props, cx) {
    this.data = null;
    this.error = null;
    this.busy = false;
    if (checking()) return;
    this.refresh(cx);
    cx.spawn(async (cx) => {
      for (;;) {
        await cx.sleep(EVERY);
        if (window()?.visible) await this.refresh(cx);
      }
    });
    cx.spawn(async (cx) => {
      for (;;) {
        if ((await nextCommand()) === "refresh") await this.refresh(cx);
      }
    });
  }

  async refresh(cx) {
    if (this.busy) return;
    this.busy = true;
    try {
      const r = await exec("python3", ["-I", `${appHome()}/mods/tokens/usage.py`], { timeout: 60000 });
      if (r.code === 0) {
        const got = JSON.parse(r.stdout);
        // Without hc there is a total but no sessions: keep the ones it knew.
        if (got.error) got.by_terminal = this.data?.by_terminal ?? {};
        this.data = got;
        // Every mod redraws on a shared change, so only write real ones.
        const next = JSON.stringify(this.data.by_terminal);
        if (next !== this.sent) setShared("tokens.usage", this.data.by_terminal);
        this.sent = next;
        this.error = got.error ?? null;
      } else {
        this.error = r.stderr.trim().split("\n").pop() || `usage.py exited ${r.code}`;
      }
    } catch (e) {
      this.error = String(e?.message ?? e);
    }
    this.busy = false;
    cx.notify();
  }

  tip(focus) {
    const d = this.data;
    if (!d) return this.error ?? "Reading Claude Code usage…";
    const lines = [`Today, all sessions: ${short(sum(d.today))} tokens`, `  ${breakdown(d.today)}`];
    for (const a of agents()) {
      const s = d.by_terminal?.[a.address];
      if (!s) continue;
      const name = a.pane_name || s.name || a.space_name || a.address;
      lines.push(`${a.address === focus?.address ? "▸ " : ""}${name}: ${short(sum(s.session))}`, `  ${breakdown(s.session)}`);
    }
    if (this.error) lines.push(`Last refresh failed: ${this.error}`);
    return lines.join("\n");
  }

  render(_cx) {
    const t = theme();
    const width = findNode(layout(), "sidebar")?.size?.px ?? 268;
    const narrow = !(typeof width === "number" && width >= 160);
    const list = agents();
    // The window's focused terminal (or the agent a block shows), not each tab's own focus.
    const f = focused();
    const focus = list.find((a) => a.address === (f?.agent ?? f?.terminal)) ?? null;
    const today = this.data ? short(sum(this.data.today)) : "…";

    const { app, mode } = updates();
    const update = app.ready || (app.available && !(mode === "auto" && app.downloading));
    const machine = spaces().find((s) => s.active)?.machine ?? null;
    const glyph = (name, size) => svg(`mods/workspace-chrome/${name}.svg`).size(size).flex_none();
    const button = (id, tip, action) => h_flex().id(id).h(26).px(6).gap(8).flex_none().items_center().rounded(7).text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).cursor_pointer().tooltip(tip).on_click(action);
    const machines = button("foot-machines", machine ?? "This computer",
      () => openOverlay({ mod: "sheet-side", kind: "popup", width: 220, height: 320, props: { menu: "machines" } }))
      .child(glyph(machine ? "server" : "monitor", 15)).when(Boolean(machine) && !narrow, (el) => el.child(machine));
    const gear = button("foot-settings", "Settings", () => run("app.settings")).relative().child(glyph("settings", 15))
      .when(Boolean(update), (el) => el.child(div().absolute().top(3).right(3).size(5).rounded_full().bg(t.accent)));
    // Files and Changes: a second click closes the panel. The tab line remembers it per space.
    const panel = findNode(layout(), "panel"), body = findNode(layout(), "panel-body");
    const side = (id, label, icon) => {
      const on = panel && !panel.hidden && body?.active === id;
      return button(`foot-${id}`, label, () => {
        if (on) return run("layout.hide", { id: "panel" });
        run("layout.select", { stack: "panel-body", child: id });
        run("layout.show", { id: "panel" });
      }).accessibility_label(label).when(on, (el) => el.bg(t.selected).text_color(t.foreground)).child(svg(icon).size(15).flex_none());
    };
    const enabled = shared("workspace.panels") ?? ["files", "changes"];
    const row = h_flex().size_full().px(narrow ? 0 : 10).items_center().text_size(11.5);
    if (narrow) return row.justify_center().child(machines).child(gear);
    return row.justify_between()
      .child(h_flex().gap(2).items_center().child(machines)
        .when(enabled.includes("files"), (el) => el.child(side("files", "Files", "mods/files/file.svg")))
        .when(enabled.includes("changes"), (el) => el.child(side("changes", "Changes", "mods/changes/changes.svg"))))
      .child(h_flex().gap(6).items_center()
        .child(div().id("tokens-today").text_color(this.error && !this.data ? t.blocked : t.dim).tooltip(this.tip(focus)).child(`${today} today`))
        .child(gear));
  }
}
