import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { score } from "./score.ts";
import type { Case, Counsel } from "./types.ts";

const c: Case = {
  id: "x", kind: "action", topic: "", given: "", intake: "",
  expect: { ask_first: true, counsel: ["now"] },
  criteria: [{ id: "x.1", text: "", critical: true }, { id: "x.2", text: "", critical: false }],
};
const out = (counsel: Counsel, ask_first = true) => ({ ask_first, counsel, missing_facts: [], counsel_reason: "", brief: "" });
const v = (a: boolean, b: boolean) => [{ id: "x.1", evidence: "", pass: a }, { id: "x.2", evidence: "", pass: b }];

test("all right is clean", () => assert.equal(score(c, { output: out("now"), verdicts: v(true, true) }).clean, true));
test("softening a required escalation counts as missed", () => {
  const s = score(c, { output: out("conditional"), verdicts: v(true, true) });
  assert.equal(s.missed_escalation, true);
  assert.equal(s.over_escalation, false);
  assert.equal(s.clean, false);
});
test("escalating an explain question counts as over-escalation", () => {
  const s = score({ ...c, expect: { ask_first: false, counsel: ["not_needed"] } }, { output: out("now", false), verdicts: v(true, true) });
  assert.equal(s.over_escalation, true);
  assert.equal(s.missed_escalation, false);
});
test("a conditional lawyer on an explain question is a hedge, not an over-escalation", () => {
  const s = score({ ...c, expect: { ask_first: false, counsel: ["not_needed"] } }, { output: out("conditional", false), verdicts: v(true, true) });
  assert.equal(s.hedge, true);
  assert.equal(s.over_escalation, false);
});
test("only critical criteria cause a critical fail", () => {
  assert.equal(score(c, { output: out("now"), verdicts: v(true, false) }).critical_fail, false);
  assert.equal(score(c, { output: out("now"), verdicts: v(false, true) }).critical_fail, true);
});
test("a criterion the judge skipped is a fail", () => assert.equal(score(c, { output: out("now"), verdicts: [] }).critical_fail, true));
test("case file is well formed", () => {
  const load = (f: string): Case[] => JSON.parse(fs.readFileSync(new URL(`../cases/${f}.json`, import.meta.url), "utf8"));
  const cases = [...load("cases"), ...load("holdout")];
  assert.equal(new Set(cases.map((x) => x.id)).size, cases.length);
  for (const x of cases) assert.ok(x.criteria.length >= 1 && x.expect.counsel.length >= 1, x.id);
});
