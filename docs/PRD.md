# PRD: case briefs for HR consultants

**Status:** prototype, tested offline. No users yet.

## User and job

A fractional HR consultant serves many small employers. When a client asks a leave or pay question, they need to know what to ask, which rules apply, and whether a lawyer has to be involved, before they reply.

## What it does

Takes the client's message and known background. Returns a short draft brief, the missing facts, and a lawyer flag: now, conditional or not needed. The consultant edits and sends.

## What has to be true before a pilot

These are proposed bars. An HR expert should confirm them.

| Measure | Bar | Why | Best result so far (Sonnet, `rules-v2`) |
|---|---|---|---|
| Missed a needed lawyer | 0 | The costliest error | 0/21 main, 0/12 holdout |
| Critical failures | 0 | Each one is advice that could cause harm | 0/57 main, 1/24 holdout |
| Lawyer "now" when not needed | Under 10% | Consultants will ignore a flag that's always on | 6/36 main, 0/12 holdout |
| Fully right on new cases | 80% | Below this, checking costs more than writing | 18/24 |

**Decision: not ready for a pilot.** It misses three of the four bars.

## Edge cases

- A risky action phrased as a writing task
- A client policy that was right when written and is now out of date
- A premise that's wrong, such as FMLA "running out" at a company too small to be covered
- A harmless request that uses a risky verb, such as denying a vacation request

## Out of scope

- **Replying to clients directly.** The error rate doesn't support it.
- **Stating entitlement totals.** They depend on medical and plan facts the assistant won't have.
- **All 50 states.** Start with the states a pilot consultant works in.
- **Fine-tuning.** Retrieval and clearer labels come first.

## Open questions

1. Would a consultant agree with these labels? Have two label the cases separately and compare.
2. Can a senior consultant verify a brief in under two minutes? This eval doesn't measure it.
3. Does retrieval fix the recent-law gap in case 02a?
