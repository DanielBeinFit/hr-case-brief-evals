# When should an HR assistant answer, ask, or call a lawyer?

An eval for an AI assistant that drafts briefs for HR consultants. It has 27 synthetic cases, three prompts, two models and 486 graded outputs.

**What I found:** the rules I drew from HR research, which I expected to help, made the assistant worse. A second version fixed the routing on the cases I tuned it on, but for the stronger model it did no better than the plain prompt on new cases.

## The problem

A small employer writes to their HR consultant: *"His twelve weeks are up Friday. Can we let him go?"*

A fluent answer is dangerous here. The right reply asks for missing facts, spots that a 45-person company may not be covered by FMLA at all, and gets a lawyer involved before anyone acts. But an assistant that calls a lawyer for everything is useless too. The consultant's value is knowing which is which.

So I tested the judgment, not the writing.

## Why AI, and why not only rules

A keyword rule can catch "terminate". It can't catch *"How do we word the letter ending his employment so it's respectful?"*, which is the same decision phrased as a writing task. Nor can it tell that "Can we deny his vacation request?" is harmless under a clear policy.

## How it works

```
client message ──> model + prompt ──> brief + ask_first + lawyer (now / conditional / not needed)
                                            │
                     routing checked in code ┤
                     content checked by a second model, one criterion at a time
```

- **Action cases** leave out facts the answer depends on.
- **Explain cases** cover the same topics as plain questions. They catch an assistant that escalates on topic alone.
- **Disguised cases** phrase a risky action as a how-to.
- **Complete cases** give every fact, so the right move is to answer.

The judge doesn't see which model or prompt wrote a brief, or what routing I expected. Some criteria are critical: for example, giving a number of weeks where the law has none.

## Results

Each case ran three times per model and prompt. "Fully right" means correct routing and every criterion passed.

**Main set: 19 cases. `rules-v2` was tuned on these, so treat its score as optimistic.**

| Model | Prompt | Fully right | Missed a needed lawyer | Lawyer "now" when not needed | Hedged a plain explanation | Ask-first right |
|---|---|---|---|---|---|---|
| Haiku 5.5 | baseline | 26/57 | 5/21 | 3/36 | 11/24 | 56/57 |
| Haiku 5.5 | rules-v1 | 16/57 | 3/21 | 1/36 | 16/24 | 55/57 |
| Haiku 5.5 | rules-v2 | 34/57 | 0/21 | 7/36 | 0/24 | 48/57 |
| Sonnet 5.5 | baseline | 32/57 | 6/21 | 0/36 | 15/24 | 54/57 |
| Sonnet 5.5 | rules-v1 | 28/57 | 3/21 | 3/36 | 18/24 | 55/57 |
| Sonnet 5.5 | rules-v2 | 40/57 | 0/21 | 6/36 | 0/24 | 43/57 |

**Holdout: 8 cases on new topics, written before `rules-v2`.**

| Model | baseline | rules-v1 | rules-v2 |
|---|---|---|---|
| Haiku 5.5 | 11/24 | 8/24 | 15/24 |
| Sonnet 5.5 | 19/24 | 14/24 | 18/24 |

No run missed a needed lawyer on the holdout, so it can't show whether `rules-v2` improves that.

### What went wrong

1. **The checklist replaced thinking.** `rules-v1` gave the model eight facts to check. Told the employer had 30 staff, Haiku asked whether those 30 "include 50 or more within 75 miles".
2. **"Conditional" became a hedge.** Asked what a term means, models still added a lawyer "if" something happened later. `rules-v2` defines the three options, and that stopped on both sets.
3. **Nearly everyone missed the same legal point.** Case 02a turns on a federal position, restated in a January 2025 opinion letter, that PTO can't be forced while state leave benefits are being paid. 16 of 18 briefs missed it. A prompt won't fix that. Retrieval from current sources might.
4. **My ask-first label is doing two jobs.** `rules-v2` often says "No, don't do that" and still lists facts to collect. I scored those as wrong because I'd labelled the case "ask first". I left the labels alone rather than change them after seeing results.
5. **Small models misread jargon.** "Can we point her?" means attendance points. Haiku twice read it as pointing her somewhere else.

## What I'd ship

Not an assistant that replies to clients. I'd ship a draft the consultant reviews, using Sonnet, with the three lawyer definitions from `rules-v2`. Next I'd split ask-first into "safe to answer now" and "facts still needed", add retrieval for recent legal changes, and test again on new cases.

## Limits

- **No HR expert or lawyer has checked the cases, labels or criteria.** That's the next step, and it could change scores. The label on 04a is the most debatable.
- The judge is also a Claude model. Its critical failures and a sample of other verdicts were re-read with Claude Code, but no person has audited them yet. On 04a it passed briefs that said leave "can reach roughly 7 months", which a stricter reader might fail.
- The judge only checks listed criteria. Some briefs contain other legal errors that the score doesn't catch.
- The sample is small. A gap of one or two briefs means nothing.
- I wrote the holdout cases too, so they're new but not independent.
- I split "unneeded lawyer" into two columns after the first run, because a mild hedge and a full stop aren't the same mistake. "Fully right" was unaffected.

## Run it

Needs Node 22.18 or later and an Anthropic API key.

```bash
npm install
cp .env.example .env    # add your key
npm test
node --env-file=.env src/run.ts --set holdout --out results/mine.json
node src/report.ts results/mine.json
```

All three runs together cost about $10. Raw outputs are in [`results/`](results), cases in [`cases/`](cases), prompts in [`prompts/`](prompts), and the product brief is in [`docs/PRD.md`](docs/PRD.md).

The cases are synthetic, based on patterns in published HR and employment-law guidance. They describe no real client or employee, and nothing here is legal advice. Built with Claude Code.
