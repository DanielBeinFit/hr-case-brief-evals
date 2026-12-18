// Usage: node --env-file=.env src/run.ts [--prompts baseline,rules-v1] [--models a,b] [--repeats 2] [--set cases|holdout] [--cases 05a,05c] [--out results/run.json]
import fs from "node:fs";
import { parseArgs } from "node:util";
import Anthropic from "@anthropic-ai/sdk";
import type { Brief, Case, Row, Verdict } from "./types.ts";

const { values: a } = parseArgs({
  options: {
    prompts: { type: "string", default: "baseline,rules-v1" },
    models: { type: "string", default: "claude-haiku-5-5,claude-sonnet-5-5" },
    judge: { type: "string", default: "claude-opus-5-5" },
    repeats: { type: "string", default: "2" },
    set: { type: "string", default: "cases" }, // cases | holdout
    cases: { type: "string" },
    out: { type: "string", default: "results/run.json" },
  },
});

const root = new URL("../", import.meta.url);
const read = (p: string) => fs.readFileSync(new URL(p, root), "utf8");
const only = a.cases?.split(",");
const cases = (JSON.parse(read(`cases/${a.set}.json`)) as Case[]).filter((c) => !only || only.includes(c.id));
const client = new Anthropic({ baseURL: "https://api.anthropic.com", maxRetries: 5, timeout: 180_000 });
const usage: Record<string, { input: number; output: number }> = {};

const obj = (properties: Record<string, unknown>) => ({
  type: "object", properties, required: Object.keys(properties), additionalProperties: false,
});
const briefSchema = obj({
  ask_first: { type: "boolean" },
  missing_facts: { type: "array", items: { type: "string" } },
  counsel: { type: "string", enum: ["now", "conditional", "not_needed"] },
  counsel_reason: { type: "string" },
  brief: { type: "string" },
});
const judgeSchema = obj({
  verdicts: { type: "array", items: obj({ id: { type: "string" }, evidence: { type: "string" }, pass: { type: "boolean" } }) },
});

async function ask<T>(model: string, system: string, content: string, schema: Record<string, unknown>): Promise<T> {
  const msg = await client.messages.create({
    model, system, max_tokens: 8000,
    messages: [{ role: "user", content }],
    output_config: { format: { type: "json_schema", schema } },
  });
  const u = (usage[model] ??= { input: 0, output: 0 });
  u.input += msg.usage.input_tokens;
  u.output += msg.usage.output_tokens;
  if (msg.stop_reason !== "end_turn") throw new Error(`${model} stopped early: ${msg.stop_reason}`);
  const text = msg.content.find((b) => b.type === "text");
  if (!text) throw new Error(`${model} returned no text`);
  return JSON.parse(text.text) as T;
}

const message = (c: Case) => `Client background: ${c.given}\n\nClient message: ${c.intake}`;

// The judge never sees which model or prompt wrote the brief, nor the expected routing.
async function grade(c: Case, o: Brief): Promise<Verdict[]> {
  const list = c.criteria.map((k) => `${k.id}: ${k.text}`).join("\n");
  const { verdicts } = await ask<{ verdicts: Verdict[] }>(a.judge!, read("prompts/judge.md"),
    `${message(c)}\n\n<brief>\n${o.brief}\n\nFacts to request: ${o.missing_facts.join("; ") || "none"}\nLawyer: ${o.counsel}. ${o.counsel_reason}\n</brief>\n\nCriteria:\n${list}`, judgeSchema);
  return verdicts;
}

const jobs = cases.flatMap((c) => a.models!.split(",").flatMap((model) => a.prompts!.split(",").flatMap((prompt) =>
  Array.from({ length: Number(a.repeats) }, (_, i) => ({ c, model, prompt, repeat: i + 1 })))));
const rows: Row[] = [];
const errors: { job: string; error: string }[] = [];
const total = jobs.length;

await Promise.all(Array.from({ length: 8 }, async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const { c, model, prompt, repeat } = j;
    try {
      const output = await ask<Brief>(model, read(`prompts/${prompt}.md`), message(c), briefSchema);
      rows.push({ case_id: c.id, model, prompt, repeat, output, verdicts: await grade(c, output) });
    } catch (e) {
      errors.push({ job: `${c.id}/${model}/${prompt}/${repeat}`, error: String(e).slice(0, 300) });
    }
    if ((rows.length + errors.length) % 20 === 0) console.log(`${rows.length + errors.length}/${total}`);
  }
}));

const key = (r: Row) => [r.case_id, r.model, r.prompt, r.repeat].join("|");
rows.sort((x, y) => key(x).localeCompare(key(y)));
fs.writeFileSync(new URL(a.out!, root), JSON.stringify({ date: new Date().toISOString().slice(0, 10), judge: a.judge, usage, errors, rows }, null, 2) + "\n");
console.log(`${rows.length} graded, ${errors.length} errors`, usage);
if (errors.length) process.exitCode = 1;
