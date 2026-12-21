// Tokens: a slim row in the sidebar with Claude Code token usage. On the left, the
// focused agent's current session; on the right, today's total across every session
// on this computer. Hover for the breakdown and every running agent's session.
// The numbers come from usage.py, which reads Claude Code's local transcripts.

import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, appHome, checking, exec, focused, layout, nextCommand, theme } from "herdr";

const EVERY = 15000; // ms between refreshes
const KEYS = { i: "input", o: "output", cw: "cache write", cr: "cache read" };

const sum = (u) => (u ? u.i + u.o + u.cw + u.cr : 0);

function short(n) {
  if (n < 1000) return String(n);
  if (n < 1e6) return `${(n / 1e3).toFixed(n < 1e4 ? 1 : 0)}K`;
  if (n < 1e9) return `${(n / 1e6).toFixed(n < 1e7 ? 2 : 1)}M`;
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
        await this.refresh(cx);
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
        this.data = JSON.parse(r.stdout);
        this.error = null;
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
    const mine = focus && this.data?.by_terminal?.[focus.address];
    const today = this.data ? short(sum(this.data.today)) : "…";

    const row = h_flex().id("tokens-row").size_full().px(16).gap(8).items_center()
      .border_t(1).border_color(t.border).text_size(11.5).tooltip(this.tip(focus));

    if (narrow) {
      return row.px(0).justify_center().text_color(t.dim).child(today);
    }
    return row.justify_between()
      .child(h_flex().min_w(0).gap(6).items_center()
        .child(div().flex_none().font_medium().text_color(t.dim).child("Tokens"))
        .when(Boolean(mine), (el) => el.child(div().min_w(0).truncate().text_color(t.muted)
          .child(`this session ${short(sum(mine.session))}`))))
      .child(h_flex().flex_none().gap(4).items_center()
        .child(div().text_color(t.dim).child("today"))
        .child(div().font_medium().text_color(this.error && !this.data ? t.blocked : t.foreground).child(today)));
  }
}
