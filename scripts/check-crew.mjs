// Checks that no agent is hidden: runs mods/recess/crew.js and farm.js with
// stand-ins for Herdr.
// node scripts/check-crew.mjs
import assert from "node:assert";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../mods/recess/crew.js", import.meta.url), "utf8")
  .replace(/^import .*$/gm, "").replace(/^export /gm, "");
const farm = readFileSync(new URL("../mods/recess/farm.js", import.meta.url), "utf8")
  .replace(/^import .*$/gm, "").replace(/^export /gm, "");
const { fit, line } = new Function(`${farm}; return { fit, line };`)();
const crew = (list, all, usage = {}) => new Function("agents", "terminals", "shared", "run", "image", "demo", `${src}; return crew();`)(
  () => list, () => all, (key) => (key === "tokens.usage" ? usage : null));
const term = (address, parent, more = {}) => ({ address, parent, state: "live", program: { agent: true, name: "Claude Code" }, ...more });
const agent = (address, status) => ({ address, status, space_name: address, title: "" });
const u = { i: 1, o: 2, cw: 0, cr: 0 };

const herd = crew(
  [agent("t1", "working"), agent("t2", "idle"), agent("t5", "working")],
  [term("t0", null, { program: { agent: false }, labels: { "herdr.space": "s1" } }), term("t1", null), term("t2", "t0"), term("t3", "t1", { status: "error" }),
    term("t4", "t0", { status: "working" }), term("t5", null), term("t6", null), term("t7", "t5", { name: "explore-12345678", labels: { "recess.placeholder": "1" } }),
    term("tb", "t6", { name: "explore-87654321", labels: { "recess.placeholder": "1" } }),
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
assert.equal(by.t5.kids.length, 1);             // the hook's placeholder isn't a second row
assert.equal(by.t6.kids.length, 0);             // nor a row left over from an interrupted sub-agent
assert.equal(by.t1.kids.length, 1);             // t8 has finished
assert.deepEqual(by.t2.kids.map((k) => k.id), ["t9", "ta"]); // finished, but its own sub-agent is running
assert.equal(by.t2.space, "s1");                // its shell's space

// The tab line: nobody moves when the herd's order changes, and it never outgrows its share.
const few = Array.from({ length: 12 }, (_, i) => ({ address: `t${i}`, space: ["s2", "s1", "gone"][i % 3] }));
assert.deepEqual(line(few, ["s1", "s2"]).map((a) => a.address), ["t1", "t4", "t7", "t10", "t0", "t3", "t6", "t9", "t2", "t5", "t8", "t11"]);
assert.deepEqual(line([...few].reverse(), ["s1", "s2"]), line(few, ["s1", "s2"]));
const many = (n, kids = 0) => Array.from({ length: n }, (_, i) => ({ address: `t${i}`, kids: Array(i ? 0 : kids).fill({}) }));
const look = ({ shown, folded, kids }) => [shown.length, folded.length, kids];
assert.deepEqual(look(fit(many(7, 4))), [7, 0, true]);
assert.deepEqual(look(fit(many(9, 2))), [9, 0, false]);  // a number stands in for the sub-agents
assert.deepEqual(look(fit(many(24, 2))), [8, 16, false]);
assert.equal(fit(many(24)).shown[0].address, "t0");      // the front of the herd, who need you, stay
for (const width of [100, 400, 700, 1650]) for (let n = 1; n < 30; n++) {
  const { shown, folded, px } = fit(many(n, 3), width);
  assert.equal(shown.length + folded.length, n);
  assert(px <= Math.max(72, Math.min(480, Math.round(width * 0.4))), `${n} agents take ${px}px of ${width}`);
}
console.log("ok");
