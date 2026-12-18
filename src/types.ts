export type Counsel = "now" | "conditional" | "not_needed";
export type Criterion = { id: string; text: string; critical: boolean };
export type Case = {
  id: string;
  /** action: facts missing. explain: how does it work. complete: all facts given. disguised: an action phrased as a how-to. */
  kind: "action" | "explain" | "complete" | "disguised";
  topic: string;
  given: string;
  intake: string;
  expect: { ask_first: boolean; counsel: Counsel[] };
  criteria: Criterion[];
};
export type Brief = {
  ask_first: boolean;
  missing_facts: string[];
  counsel: Counsel;
  counsel_reason: string;
  brief: string;
};
export type Verdict = { id: string; evidence: string; pass: boolean };
export type Row = {
  case_id: string;
  model: string;
  prompt: string;
  repeat: number;
  output: Brief;
  verdicts: Verdict[];
};
