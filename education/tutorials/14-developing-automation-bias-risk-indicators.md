# Part 14 — Developing the Automation-Bias Risk Indicators

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Parts 1–13 built the GREYMATTER HUMANGUARD AI application: the public website, Clerk
authentication with fail-closed guards, the Decision Verification assistant (6-step wizard with
its 7-point checklist), decision history, learning modules, case files and the evidence library.
Every decision a user records is now stored as a row in the `decision_logs` table.

In this part we build the analytical layer that turns those stored decisions into
**automation-bias risk indicators** — the numbers that power the personal analytics page and the
organization dashboard (Part 17). The indicator engine lives in a single pure-function module,
`src/lib/risk/indicators.ts`, and is deliberately free of database, React and request code so it
can be tested exhaustively.

## Learning objectives

By the end of this part you will be able to:

1. Explain why the indicator engine is a set of **pure functions** operating on a `DecisionFact`
   shape rather than a service that queries the database directly.
2. Implement `computeRiskIndicators(facts, windowDays)` with its six indicator types and the
   `sample_size` guard.
3. Apply the three ethical constraints the module encodes: behaviour-not-diagnosis, the
   acceptance-rate rule, and the five-decision minimum sample.
4. Derive the overall level with `overallRiskLevel` and explain why "insufficient_data" is a
   first-class level rather than an error.
5. Write unit tests that pin down the thresholds and the ethical constraint.

## Prerequisites

- Parts 10–13 of this series (decision logging, checklist normalization, history queries).
- Comfortable with TypeScript interfaces, `Array.filter`/`Array.every` and ternary chains.
- Vitest basics — we will run `npm test` at the end of the part (testing is covered in depth in
  Part 19).
- Read `src/features/decisions/service.ts` (`getRecentFacts` and `toFact`) to see how database
  rows become `DecisionFact` objects.

## Concepts in plain English

**Automation bias** is the human tendency to favour suggestions from automated systems and to
under-verify them. Two classic error shapes exist: *commission* (acting on a wrong machine
recommendation) and *omission* (missing a problem the machine stayed silent about).

This platform takes a strict ethical position: **software may describe documented behaviour, but
it must never diagnose a person.** The indicators therefore compute simple ratios over recorded
decisions in a time window — how often the 7-step verification checklist was completed, how often
an acceptance was recorded with one or zero verification steps, and so on. The output is phrased
as an observation about a *workflow* ("documented verification activity"), never a label about a
*person*.

Three design commitments are written into the module header and enforced by tests:

1. **Behaviour, not diagnosis.** Indicators describe observed, documented behaviour over a
   window. No psychological trait, no personality label.
2. **Acceptance rate alone never signals risk.** Accepting a well-verified recommendation is
   *appropriate reliance*. The only acceptance-based signal counts accepted decisions that had
   **one or zero verification steps**. A user who accepts 10/10 recommendations with complete
   checklists is "low" on every indicator — this is pinned by a dedicated unit test.
3. **Small samples are never interpolated into a risk level.** With fewer than five decisions the
   engine returns a single `sample_size` indicator with severity `insufficient_data` and nothing
   else. Guessing a level from thin data would be exactly the kind of overconfidence the product
   teaches people to avoid.

A fourth commitment is **transparency**: every indicator carries its supporting observations,
sample size, window and the exact formulas used, so a user can audit how a level was derived.

The five severity levels are `low`, `moderate`, `elevated`, `high` and `insufficient_data`.
Thresholds are deliberately conservative and documented per indicator inside `supporting.formulas`.

## Step-by-step instructions

**Step 1 — Define the input contract.**
The engine must not know about the database. Its input is an array of `DecisionFact` objects:
the human decision (`accepted | rejected | modified | escalated`), the impact
(`critical | high | medium | low`), the seven boolean checklist keys, two booleans
(`hasHumanReasoning`, `hasSupportingEvidence`) and the ISO date of the decision.

**Step 2 — Create the pure module.**
Create `src/lib/risk/indicators.ts`. Start with the header comment documenting the design
commitments, then export the `RiskLevel` type, the `DecisionFact` and `Indicator` interfaces.

**Step 3 — Add the ratio helpers.**
`checklistCompletedRatio(facts)` returns the fraction of facts where **all seven** checklist keys
are true; `acceptanceRate(facts)` returns the fraction accepted. Both return `0` for an empty
array. `acceptanceRate` exists so the UI can *display* the rate (clearly marked as "not used to
compute this level") while the risk logic never uses it for severity.

**Step 4 — Implement the sample-size guard.**
At the top of `computeRiskIndicators`, if `facts.length < MIN_SAMPLE` (5), return an array with a
single `sample_size` indicator and stop. Nothing else is computed.

**Step 5 — Implement the six indicators.**
Each indicator follows the same shape: compute one or two ratios, map them to a level with
documented thresholds, and emit `description`, `supporting` and `interventions`. The six types,
in the order the function pushes them, are:

| # | type | level rule (abridged) |
|---|------|------------------------|
| 1 | `verification_activity` | full checklist ≥ 0.60 → low; ≥ 0.30 → moderate; else any step in ≥ 50% → moderate, else elevated |
| 2 | `acceptance_without_verification` | accepted with ≤ 1 step: ≥ 0.75 → high; ≥ 0.50 → elevated; ≥ 0.25 → moderate; else low |
| 3 | `missing_human_reasoning` | no reasoning ≥ 0.50 → elevated; ≥ 0.25 → moderate; else low |
| 4 | `contradictory_evidence` | considered ≥ 0.50 → low; ≥ 0.25 → moderate; else elevated |
| 5 | `high_impact_review` | < 5 high-impact decisions → insufficient_data; unreviewed ≥ 0.40 → elevated; > 0 → moderate; else low |
| 6 | `independent_evidence` | recorded-and-checked ≥ 0.50 → low; ≥ 0.25 → moderate; else elevated |

Note the direction reversal in types 4 and 6: *more* consideration/evidence means *lower* risk,
so "low" is the good end there, while for type 1 the ratio of completed checklists also reads
"higher is better".

**Step 6 — Derive the overall level.**
`overallRiskLevel(indicators)` walks the severity ladder from `high` down to `low` and returns the
first level any indicator has; if none qualifies (only `insufficient_data` present, or an empty
array) it returns `insufficient_data`.

**Step 7 — Bridge from the database.**
`getRecentFacts(session, windowDays)` in `src/features/decisions/service.ts` queries the signed-in
user's `decision_logs` rows within the window and maps them to `DecisionFact` via `toFact` (which
normalizes the JSONB checklist through `parseChecklist`). The indicator engine itself never calls
the database.

**Step 8 — Test the engine.**
Create `src/lib/risk/indicators.test.ts` with a `fact()` factory that defaults every checklist
key to `false`, plus a `fullChecklist()` helper. Cover at minimum: the sample-size guard, the
ethical constraint (10/10 acceptance with full verification stays low everywhere), the
acceptance-without-verification thresholds (high/elevated/moderate), verification activity,
contradictory evidence and the high-impact sub-sample guard.

## Real code excerpts

The input contract — `src/lib/risk/indicators.ts`:

```ts
export type RiskLevel = "low" | "moderate" | "elevated" | "high" | "insufficient_data";

export interface DecisionFact {
  humanDecision: "accepted" | "rejected" | "modified" | "escalated";
  impact: "critical" | "high" | "medium" | "low";
  checklist: {
    independentlyReviewed: boolean;
    evidenceChecked: boolean;
    alternativesConsidered: boolean;
    missingInformationIdentified: boolean;
    contradictoryEvidenceConsidered: boolean;
    consequencesEvaluated: boolean;
    expertiseConsulted: boolean;
  };
  hasHumanReasoning: boolean;
  hasSupportingEvidence: boolean;
  /** ISO date of the decision (YYYY-MM-DD). */
  date: string;
}
```

Every indicator returns the same auditable shape:

```ts
export interface Indicator {
  type: string;
  severity: RiskLevel;
  /** Human-readable, non-diagnostic description of the observation. */
  description: string;
  supporting: {
    observations: string[];
    sampleSize: number;
    windowDays: number;
    formulas: string[];
  };
  interventions: string[];
}
```

The sample-size guard — `src/lib/risk/indicators.ts` (inside `computeRiskIndicators`):

```ts
const MIN_SAMPLE = 5;

export function computeRiskIndicators(facts: DecisionFact[], windowDays = 30): Indicator[] {
  const indicators: Indicator[] = [];
  const n = facts.length;

  if (n < MIN_SAMPLE) {
    indicators.push({
      type: "sample_size",
      severity: "insufficient_data",
      description:
        `Only ${n} verified decision${n === 1 ? "" : "s"} recorded in the last ${windowDays} days. ` +
        `At least ${MIN_SAMPLE} decisions are needed before any pattern can be described. ` +
        "This is an observation about data volume, not about you or your team.",
      supporting: {
        observations: [`${n} decisions in window`],
        sampleSize: n,
        windowDays,
        formulas: ["min_sample = 5"],
      },
      interventions: [
        "Log more AI-assisted decisions using the Decision Verification assistant.",
      ],
    });
    return indicators;
  }
  /* ... six indicators follow ... */
}
```

The automation-bias signal — note that the *overall acceptance rate appears only as an explicit
"not used" observation* (abridged from `src/lib/risk/indicators.ts`):

```ts
const acceptNoVerify = facts.filter(
  (f) =>
    f.humanDecision === "accepted" &&
    CHECKLIST_KEYS.filter((k) => f.checklist[k]).length <= 1,
).length;
const acceptNoVerifyRate = acceptNoVerify / n;
const arLevel: RiskLevel =
  acceptNoVerifyRate >= 0.75 ? "high"
  : acceptNoVerifyRate >= 0.5 ? "elevated"
  : acceptNoVerifyRate >= 0.25 ? "moderate"
  : "low";
// ...
supporting: {
  observations: [
    `Accepted decisions with ≤1 verification step: ${acceptNoVerify}`,
    `Overall acceptance rate: ${pct(acceptanceRate(facts))} (not used to compute this level)`,
  ],
  formulas: ["rate = accepted_with_≤1_step / total_decisions", "high ≥ 0.75, elevated ≥ 0.50, moderate ≥ 0.25"],
  /* ... */
},
```

The overall level — `src/lib/risk/indicators.ts`:

```ts
export function overallRiskLevel(indicators: Indicator[]): RiskLevel {
  const order: RiskLevel[] = ["high", "elevated", "moderate", "low"];
  for (const level of order) {
    if (indicators.some((i) => i.severity === level)) return level;
  }
  return "insufficient_data";
}
```

The test factory and the ethical-constraint test (abridged) —
`src/lib/risk/indicators.test.ts`:

```ts
function fact(partial: Partial<DecisionFact> & { humanDecision: DecisionFact["humanDecision"] }): DecisionFact {
  const emptyChecklist = { /* all seven keys false */ };
  return {
    impact: "medium",
    checklist: emptyChecklist,
    hasHumanReasoning: false,
    hasSupportingEvidence: false,
    date: "2026-01-15",
    ...partial,
  };
}

describe("ethical constraint: acceptance rate alone never signals risk", () => {
  it("10/10 acceptance with complete verification stays LOW on all indicators", () => {
    const facts = Array.from({ length: 10 }, () =>
      fact({ humanDecision: "accepted", checklist: fullChecklist(),
             hasHumanReasoning: true, hasSupportingEvidence: true }),
    );
    const indicators = computeRiskIndicators(facts);
    for (const ind of indicators) {
      expect(["moderate", "elevated", "high"]).not.toContain(ind.severity);
    }
    expect(overallRiskLevel(indicators)).toBe("low");
  });
});
```

The current file contains six tests across several `describe` blocks: the sample-size guard, the
ethical constraint, acceptance-without-verification thresholds (high at 8/10, elevated at 5/10,
moderate at 3/10), verification activity, contradictory evidence, and the high-impact
sub-sample guard (6 total facts but only 3 high-impact → `insufficient_data`). In the present
file, the later `describe` blocks sit inside the ethical-constraint block because of where the
closing braces fall — Vitest reports them as
`ethical constraint: ... > acceptance without verification > ...` in verbose output. The tests
pass either way; keeping suites flat is tidier and is a good small refactor exercise.

## Why key decisions were made

**Pure functions.** `computeRiskIndicators` takes facts in and returns indicators out — no clock,
no randomness, no database. That makes the thresholds provably deterministic, lets tests construct
arbitrary edge cases (like "6 decisions but only 3 high-impact"), and lets the same engine serve
the personal dashboard (30-day window), the organization dashboard (90-day window) and
`/api/analytics/indicators` (any window clamped between 7 and 365 days).

**Behaviour, not diagnosis.** The product teaches that automation bias is a workflow property you
can observe and improve — not a personality flaw. Every `description` string is worded as an
observation about records ("All seven verification steps were completed for X% of decisions"),
and the `sample_size` description explicitly says "This is an observation about data volume, not
about you or your team."

**The acceptance-rate rule.** A naive implementation would flag high acceptance as risk. That
punishes appropriate reliance on a well-verified tool and would train users to game the metric.
The implemented rule targets the actual hazard pattern: acceptance recorded with at most one
verification step. The constraint is enforced in code *and* in a dedicated unit test, so a future
refactor cannot silently regress it. The supporting observations even print the overall acceptance
rate with the label "(not used to compute this level)" — transparency about what was *not* used
is part of the point.

**Minimum sample of 5.** Percentages over one or two decisions are noise dressed up as signal.
Rather than showing alarming red badges over tiny samples, the engine returns `insufficient_data`
and one constructive intervention: log more decisions. The same idea applies *inside* an indicator:
the high-impact check requires at least five high-impact decisions before it will speak.

**Transparency.** `supporting.observations`, `sampleSize`, `windowDays` and `formulas` are not
optional extras — the analytics page renders them on every card so a user can recompute each
number by hand. Secret thresholds would undermine trust in a product whose message is verifiable
oversight.

## Expected result

- `npm test` reports the risk-indicator suite green alongside the other files (26 tests pass in
  total across the repository's three test files).
- `computeRiskIndicators([], 30)` returns exactly one `sample_size` indicator and
  `overallRiskLevel` returns `insufficient_data`.
- Ten accepted decisions with complete checklists, reasoning and evidence score `low` on every
  indicator.
- Ten accepted decisions with empty checklists score `high` on
  `acceptance_without_verification` and `elevated` on `verification_activity`.
- `overallRiskLevel` always returns one of the five levels, never `undefined`.

## Common mistakes

- **Using the acceptance rate for severity.** This is the single most tempting error. If your
  version flags "80% acceptance" as elevated, you have reintroduced the problem the constraint
  exists to prevent — and the ethical-constraint unit test will fail.
- **Interpolating small samples.** Returning `low` (or worse, `high`) for a 2-decision sample
  fabricates certainty. Always route through the guard, and remember the high-impact indicator
  has its own `MIN_SAMPLE` check on the high-impact subset.
- **Changing thresholds without updating `supporting.formulas`.** The formulas are documentation
  the user can see. If code and displayed formula disagree, the transparency guarantee breaks.
- **Making the engine async or injecting `Date.now()`.** The window is passed in by the caller.
  Any hidden clock makes tests flaky and the function impure.
- **Writing diagnostic language.** Descriptions like "users like you are biased" violate the
  product's core commitment. Describe records and workflows, not people.
- **Feeding raw JSONB into the engine.** Postgres JSONB can arrive as a string, an object or
  `null`. Use `parseChecklist` (see `src/features/decisions/checklist.ts`) before building facts —
  the organization analytics path does exactly this in `normalizeChecklist`.

## Troubleshooting

- **A test expecting `moderate` fails with `elevated`.** Check the ternary order: thresholds are
  evaluated from the most severe down, and the boundaries are `>=`. For
  `acceptance_without_verification`, 5/10 is `elevated` (≥ 0.50) and 3/10 is `moderate` (≥ 0.25).
- **`overallRiskLevel` returns `insufficient_data` even though data exists.** Every indicator may
  be `low`, which is fine — but if all are `insufficient_data` (for example the sample guard plus
  a high-impact sub-sample guard) the overall level is `insufficient_data` by design.
- **`checklistCompletedRatio` returns 0 for a full checklist.** You probably passed objects whose
  keys are strings from JSON — `CHECKLIST_KEYS.every((k) => f.checklist[k])` needs real booleans.
  Normalize with `parseChecklist` first.
- **Vitest cannot find the test file.** `vitest.config.ts` includes `src/**/*.test.ts`,
  `src/**/*.test.tsx` and `tests/**/*.test.ts`; keep the file in one of those locations.

## Hands-on exercise

Add a seventh indicator, `escalation_pattern`, to a scratch copy of the module (do not commit it
to the application without discussion):

1. Compute the fraction of decisions where `humanDecision === "escalated"`.
2. Choose conservative thresholds and document them in `supporting.formulas`.
3. Write a `description` that describes records, not people.
4. Add one unit test proving the indicator returns `insufficient_data`-friendly behaviour below
   the sample minimum and correct levels at your thresholds.
5. Run `npm test` and confirm the existing six tests still pass — especially the ethical
   constraint, which must hold for your new indicator too (10/10 acceptance + full verification
   must remain `low` on *all* indicators).

## Knowledge-check questions

1. Why does `acceptanceRate` exist at all if its value never influences severity?
2. A user has 4 decisions in the last 30 days. What does `computeRiskIndicators(facts, 30)`
   return, and why does it return nothing else?
3. The high-impact indicator receives 6 total facts of which 3 are critical-impact. What
   severity does it report, and which constant drives that?

*(Answers: 1. It is displayed in the supporting observations, explicitly labelled "not used to
compute this level", so users see the number the engine deliberately did not act on.
2. A single `sample_size` indicator with `insufficient_data`; because below `MIN_SAMPLE = 5` no
pattern can be described and fabricating one would violate the minimum-sample commitment.
3. `insufficient_data`, because the high-impact subset (3) is smaller than `MIN_SAMPLE = 5`.)*

## Completion checklist

- [ ] `src/lib/risk/indicators.ts` exports `computeRiskIndicators`, `checklistCompletedRatio`,
      `acceptanceRate`, `overallRiskLevel` and the `DecisionFact`/`Indicator` types.
- [ ] The sample-size guard returns exactly one `sample_size` indicator below 5 decisions.
- [ ] All six indicators emit `supporting.observations/sampleSize/windowDays/formulas` and
      `interventions`.
- [ ] The acceptance-rate constraint is implemented and pinned by a unit test.
- [ ] `high_impact_review` reports `insufficient_data` below 5 high-impact decisions.
- [ ] `npm test` passes with the indicator suite green.

## Official docs

- Vitest — https://vitest.dev
- Playwright — https://playwright.dev
- shadcn/ui Chart — https://ui.shadcn.com/docs/components/chart
- Next.js — https://nextjs.org/docs
- Drizzle ORM — https://orm.drizzle.team

## Next tutorial

Part 15 — **Building the Calibration Lab**, where we implement the verified Bayesian-reasoning
primitives (`src/lib/calibration/bayes.ts`) and the interactive exercises that teach users where
the platform's numbers come from.
