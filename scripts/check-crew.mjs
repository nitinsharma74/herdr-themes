// Checks that no agent is hidden: runs mods/recess/crew.js and farm.js with
// stand-ins for Herdr.
// node scripts/check-crew.mjs
import assert from "node:assert";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../mods/recess/crew.js", import.meta.url), "utf8")
  .replace(/^import .*$/gm, "").replace(/^export /gm, "");
const farm = readFileSync(new URL("../mods/recess/farm.js", import.meta.url), "utf8")
  .replace(/^import .*$/gm, "").replace(/^export /gm, "");
const { badgeOf, fit, line } = new Function(`${farm}; return { badgeOf, fit, line };`)();
const { cast, remember } = new Function("machines", `${src}; return { cast, remember };`)(
  () => [{ name: null, layout: "ready" }, { name: "box", layout: "unavailable" }, { name: "lab", layout: "ready" }]);
const crew = (list, all, usage = {}) => new Function("agents", "terminals", "shared", "run", "image", "demo", `${src}; return crew();`)(
  () => list, () => all, (key) => (key === "tokens.usage" ? usage : null));
const term = (address, parent, more = {}) => ({ address, parent, state: "live", program: { agent: true, name: "Claude Code" }, ...more });
const agent = (address, status) => ({ address, status, space_name: address, title: "" });
const u = { i: 1, o: 2, cw: 0, cr: 0 };

const herd = crew(
  [agent("t1", "working"), agent("t2", "idle"), agent("t5", "working"), { ...agent("tc", "working"), focused: true }],
  [term("t0", null, { program: { agent: false }, labels: { "herdr.space": "s1" } }), term("t1", null), term("t2", "t0"), term("t3", "t1", { status: "error" }),
    term("t4", "t0", { status: "working" }), term("t5", null), term("t6", null), term("tc", "t5"),
    term("t8", "t1", { status: "done" }),
    term("t9", "t2", { status: "done" }), term("ta", "t9", { status: "working" })],
  { t5: { session: u, subagents: [{ id: "a12345678", name: "Explore", status: "working", depth: 1, tokens: u }] } },
);
const by = Object.fromEntries(herd.map((a) => [a.address, a]));
assert.deepEqual(Object.keys(by).sort(), ["t1", "t2", "t4", "t5", "t6"]);
assert.equal(herd[0].address, "t1");            // its sub-agent t3 needs you
assert.equal(by.t1.kids[0].status, "blocked");
assert.equal(by.t2.group, "idle");              // started from a plain shell
assert.equal(by.t4.status, "working");          // no pane
assert.equal(by.t6.group, "idle");              // no status reported
assert.equal(by.t5.kids[1].focused, true);      // you are in its sub-agent's pane
assert.equal(by.t5.kids.length, 2);             // one of Claude Code's own, and one with a pane
assert.equal(by.t1.kids.length, 1);             // t8 has finished
assert.deepEqual(by.t2.kids.map((k) => k.id), ["t9", "ta"]); // finished, but its own sub-agent is running
assert.equal(by.t2.space, "s1");                // its shell's space

// A sub-agent that needs you wears its own badge, or its agent does when it isn't drawn.
assert.equal(badgeOf(by.t1, true), "working");
assert.equal(badgeOf(by.t1, false), "blocked");
assert.equal(badgeOf(by.t5, false), "working");

// No two agents are the same Claude up to eight, and nobody changes when another one ends.
const five = ["t19", "t1k", "t1s", "t1t", "t1x"], first = cast(five);
assert.equal(new Set(Object.values(first)).size, 5);
const { t19: _gone, ...rest } = first;
assert.deepEqual(cast(five.slice(1), first), rest);
const ids = Array.from({ length: 20 }, (_, i) => `t${i * 8}`);
assert.equal(new Set(Object.values(cast(ids.slice(0, 8)))).size, 8);
assert.equal(new Set(Object.values(cast(ids.slice(0, 8), cast(ids)))).size, 8); // twenty, then eight
assert.deepEqual(Object.values(cast(ids)).reduce((n, w) => (n[w]++, n), Array(8).fill(0)).sort(), [2, 2, 2, 2, 3, 3, 3, 3]);

// An agent on a machine that is offline keeps its Claude: a new agent takes another one.
const kept = remember([{ address: "t1", who: 1 }], { "box/t1": 2, "lab/t1": 3, t9: 4 });
assert.deepEqual(kept, { "box/t1": 2, t1: 1 });
assert.notEqual(cast(["t1", "t2"], kept).t2, 2);

// The tab line: nobody moves when the herd's order changes, and it never outgrows its share.
const few = Array.from({ length: 12 }, (_, i) => ({ address: `t${i}`, space: ["s2", "s1", "gone"][i % 3] }));
assert.deepEqual(line(few, ["s1", "s2"]).map((g) => [g.space, ...g.agents.map((a) => a.address)]),
  [["s1", "t1", "t4", "t7", "t10"], ["s2", "t0", "t3", "t6", "t9"], [null, "t2", "t5", "t8", "t11"]]);
assert.deepEqual(line([...few].reverse(), ["s1", "s2"]), line(few, ["s1", "s2"]));
const many = (n, kids = 0, homes = 1) => Array.from({ length: n }, (_, i) => ({ address: `t${i}`, space: `s${i % homes}`, kids: Array(i ? 0 : kids).fill({}) }));
const look = ({ shown, folded, kids }) => [shown.length, folded.length, kids];
assert.deepEqual(look(fit(many(7, 4))), [7, 0, true]);
assert.deepEqual(look(fit(many(9, 4))), [9, 0, false]);  // a number stands in for the sub-agents
assert.deepEqual(look(fit(many(24, 2))), [9, 15, false]);
assert.deepEqual(look(fit(many(24, 2, 24))), [8, 16, false]); // every one on its own tile
assert.equal(fit(many(24)).shown[0].address, "t0");      // the front of the herd, who need you, stay
for (const width of [100, 400, 700, 1650]) for (let n = 1; n < 30; n++) {
  const { shown, folded, px } = fit(many(n, 3, 5), width);
  assert.equal(shown.length + folded.length, n);
  assert(px <= Math.max(72, Math.min(540, Math.round(width * 0.4))), `${n} agents take ${px}px of ${width}`);
}
console.log("ok");
