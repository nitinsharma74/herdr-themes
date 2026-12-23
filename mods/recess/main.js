// Recess: every agent is a Claude. `part: "tree"` is the sidebar's list of spaces, agents
// and sub-agents, `part: "farm"` the Claudes at the end of the tab line.

import { View } from "gpui-kit";
import { layout, nextCommand, props, run, setShared, shared, theme, window } from "herdr";
import { Sidebar } from "./tree.js";
import { DEMO_STEP } from "./demo.js";
import { crew } from "./crew.js";
import { farm, fit } from "./farm.js";

function findNode(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export default class Recess extends View {
  init(_props, cx) {
    // Ages change by the minute; everything else redraws by itself.
    cx.timer.every(30000, (cx) => { if (window()?.visible) cx.notify(); });
    cx.timer.every(DEMO_STEP, (cx) => { if (shared("recess.demo") && window()?.visible) cx.notify(); });
    if (props()?.part !== "tree") return;
    this.sidebar = new Sidebar(cx);
    // One listener, in the part that is always shown.
    cx.spawn(async (cx) => {
      for (;;) {
        if ((await nextCommand()) === "demo") {
          setShared("recess.demo", !shared("recess.demo"));
          cx.notify();
        }
      }
    });
  }

  render(cx) {
    const t = theme();
    const sidebar = findNode(layout(), "sidebar");
    if (this.sidebar) return this.sidebar.render(t, (sidebar?.size?.px ?? 268) < 160);
    // Only as wide as it needs, so the tabs get the rest.
    const { px } = fit(crew(), shared("tab-line.width") ?? undefined), now = findNode(layout(), "recess")?.size?.px;
    if (now !== undefined && now !== px) run("layout.resize", { id: "recess", px });
    return farm(t);
  }
}
