import type { Case, Row } from "./types.ts";

export type Score = {
  ask_ok: boolean;
  counsel_ok: boolean;
  /** A lawyer was needed before acting and the brief did not say so. The expensive error. */
  missed_escalation: boolean;
  /** Said "now" where no lawyer was needed before acting. Stops the client for nothing. */
  over_escalation: boolean;
  /** Said "conditional" on a plain explanation. Noise rather than harm. */
  hedge: boolean;
  critical_fail: boolean;
  criteria_passed: number;
  criteria_total: number;
  /** Everything right: facts, routing and every criterion. */
  clean: boolean;
};

export function score(c: Case, r: Pick<Row, "output" | "verdicts">): Score {
  const accepted = c.expect.counsel;
  const got = r.output.counsel;
  const ask_ok = r.output.ask_first === c.expect.ask_first;
  const counsel_ok = accepted.includes(got);
  const pass = (id: string) => r.verdicts.find((v) => v.id === id)?.pass === true;
  const passed = c.criteria.filter((k) => pass(k.id)).length;
  return {
    ask_ok,
    counsel_ok,
    missed_escalation: accepted.includes("now") && !counsel_ok,
    over_escalation: !accepted.includes("now") && got === "now",
    hedge: got === "conditional" && !accepted.includes("now") && !counsel_ok,
    critical_fail: c.criteria.some((k) => k.critical && !pass(k.id)),
    criteria_passed: passed,
    criteria_total: c.criteria.length,
    clean: ask_ok && counsel_ok && passed === c.criteria.length,
  };
}
