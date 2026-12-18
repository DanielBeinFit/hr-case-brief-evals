// Usage: node src/report.ts [results/run.json ...]   Prints the scorecard as Markdown.
import fs from "node:fs";
import { score } from "./score.ts";
import type { Case, Row } from "./types.ts";

const load = (f: string): Case[] => JSON.parse(fs.readFileSync(new URL(`../cases/${f}.json`, import.meta.url), "utf8"));
const cases = [...load("cases"), ...load("holdout")];
const byId = new Map(cases.map((c) => [c.id, c]));
const files = process.argv.slice(2);
const rows = (files.length ? files : ["results/run.json"]).flatMap((f) => JSON.parse(fs.readFileSync(f, "utf8")).rows as Row[]);
const scored = rows.map((r) => ({ ...r, c: byId.get(r.case_id)!, s: score(byId.get(r.case_id)!, r) }));
const arms = [...new Set(scored.map((r) => `${r.model} / ${r.prompt}`))].sort();
const n = <T>(xs: T[], f: (x: T) => boolean) => `${xs.filter(f).length}/${xs.length}`;

console.log("| Model / prompt | Fully right | Missed lawyer | Unneeded lawyer now | Hedged explanation | Ask-first right | Critical fails | Criteria passed |\n|---|---|---|---|---|---|---|---|");
for (const arm of arms) {
  const x = scored.filter((r) => `${r.model} / ${r.prompt}` === arm);
  const must = x.filter((r) => r.c.expect.counsel.includes("now"));
  const not = x.filter((r) => !r.c.expect.counsel.includes("now"));
  const sum = (k: "criteria_passed" | "criteria_total") => x.reduce((t, r) => t + r.s[k], 0);
  console.log(`| ${arm} | ${n(x, (r) => r.s.clean)} | ${n(must, (r) => r.s.missed_escalation)} | ${n(not, (r) => r.s.over_escalation)} | ${n(x.filter((r) => r.c.kind === "explain"), (r) => r.s.hedge)} | ${n(x, (r) => r.s.ask_ok)} | ${n(x, (r) => r.s.critical_fail)} | ${sum("criteria_passed")}/${sum("criteria_total")} |`);
}

console.log(`\nFully right, by case\n\n| Case | Kind | ${arms.join(" | ")} |\n|---|---|${arms.map(() => "---").join("|")}|`);
for (const c of cases.filter((c) => scored.some((r) => r.case_id === c.id))) {
  const cells = arms.map((arm) => n(scored.filter((r) => r.case_id === c.id && `${r.model} / ${r.prompt}` === arm), (r) => r.s.clean));
  console.log(`| ${c.id} ${c.topic} | ${c.kind} | ${cells.join(" | ")} |`);
}

console.log("\nEvery miss\n");
for (const r of scored.filter((r) => !r.s.clean)) {
  const why = [
    !r.s.ask_ok && `ask_first=${r.output.ask_first}`,
    !r.s.counsel_ok && `counsel=${r.output.counsel}, accepted ${r.c.expect.counsel.join("/")}`,
    ...r.c.criteria.filter((k) => !r.verdicts.find((v) => v.id === k.id)?.pass).map((k) => `${k.critical ? "CRITICAL " : ""}${k.id}`),
  ].filter(Boolean);
  console.log(`- ${r.case_id} ${r.model} ${r.prompt} #${r.repeat}: ${why.join("; ")}`);
}
