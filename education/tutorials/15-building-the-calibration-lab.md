# Part 15 — Building the Calibration Lab

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Part 14 gave the platform a pure-function risk engine. This part builds the teaching side of the
same idea: the **Calibration Lab** (`/calibration`), an interactive page where users practise
exactly the probabilistic reasoning the platform's analytics are built on — Bayesian updating with
natural frequencies, and confidence calibration measured with Brier scores and reliability bins.
The math lives in `src/lib/calibration/bayes.ts` (pure, unit-tested); the UI lives in
`src/components/calibration/calibration-lab.tsx` and is mounted by
`src/app/(app)/calibration/page.tsx`.

## Learning objectives

1. Implement `bayesPosterior`, `bayesUpdateOdds`, `combineIndependentEvidence`, `brierScore`,
   `calibrationCurve` and `expectedCalibrationError` as pure, validated functions.
2. Explain why the lab presents **natural frequencies per 10,000** alongside percentages
   (Gigerenzer & Hoffrage, 1995).
3. Reproduce the classic mammography result (prior 1%, sensitivity 80%, false-positive rate 9.6%
   → posterior ≈ 7.76%) in a unit test.
4. Build a tabbed exercise UI that computes *only* through the verified library — no ad-hoc math
   in components.
5. Understand why confidence questions clamp sliders to 50–100% and why Brier/ECE are hidden
   until at least two questions are answered.

## Prerequisites

- Part 14 (pure-function modules and Vitest basics).
- Basic probability: conditional probability, prior/posterior, likelihood ratios.
- React client components with `useState`/`useMemo`, and the shadcn/ui primitives already in the
  repo (`Tabs`, `Slider`, `Alert`, `Card`, `Field`, `Input`, `Button`).

## Concepts in plain English

**Bayesian updating in odds form.** Convert a prior probability to *prior odds* = P/(1−P),
multiply by the **likelihood ratio** of the evidence — LR = P(positive | true) / P(positive |
false) = sensitivity / false-positive rate — and convert back: posterior = odds/(1+odds).
`bayesPosterior` does exactly this after validating that all three inputs are probabilities in
[0, 1] and that the false-positive rate is not the degenerate value 1.

**Natural frequencies.** People reason far better with counts than with conditional percentages.
Instead of saying "the posterior is 7.76%", the lab shows: out of 10,000 people, 80 are true
positives and 950.4 are false positives, so 1,030.4 test positive, and 80/1,030.4 ≈ 7.8%. The
frequencies are computed inside `bayesPosterior` and returned in `result.frequencies`.

**Brier score.** For each forecast, take (stated probability − outcome)² and average. Range is
[0, 2]; 0 is perfect, 1 is "confidently wrong on average". The lab takes `stated` as a percentage
and divides by 100 internally.

**Reliability curve.** `calibrationCurve` groups forecasts into 10-point bins (0–10, 10–20, …
90–100) and reports each bin's mean stated confidence and observed accuracy. Empty bins are
omitted. Confidence 95 and 97 both land in the 90–100 bin.

**Expected Calibration Error (ECE).** The sample-size-weighted mean absolute gap between
confidence and accuracy across bins. Perfectly calibrated → 0; the test with four 90%-confidence
forecasts that are half right yields exactly 0.4.

**Confidence floor at 50%.** For binary true/false questions, 50% is guessing. Letting users
state 30% would just measure vocabulary, so the slider runs 50→100.

## Step-by-step instructions

**Step 1 — Write the math library first.**
Create `src/lib/calibration/bayes.ts` with a header comment stating the rule the UI must follow:
the UI layer may only calculate through these helpers, no ad-hoc approximations in components.
Every function is pure and synchronous.

**Step 2 — Add input validation.**
`assertProbability(v, name)` throws unless the value is a finite number in [0, 1];
`bayesUpdateOdds` additionally rejects likelihood ratios ≤ 0; `brierScore` and
`expectedCalibrationError` reject empty arrays; `combineIndependentEvidence` rejects evidence
items with non-positive rates. Fail loudly on nonsense input — this is a teaching library.

**Step 3 — Implement the Bayesian primitives.**
`bayesPosterior` computes the odds-form posterior and the per-10,000 frequencies
(`truePositives = 10000 · prior · sensitivity`, `falsePositives = 10000 · (1−prior) · fpr`),
rounding counts to six decimals. `bayesUpdateOdds` is the one-step version; the lab's
"strong evidence" and "weak evidence" exercises use it implicitly through
`bayesPosterior`.

**Step 4 — Implement the calibration primitives.**
`brierScore` clamps each stated percentage, squares the gap to the 0/1 outcome and averages.
`calibrationCurve` accumulates per-bin `{conf, hits, count}` in a `Map`, sorts by bin start, and
returns `{binStart, binEnd, meanConfidence, observedAccuracy, count}` with `binEnd = binStart + 10`.
`expectedCalibrationError` reuses the curve and sums `(binCount/total) · |meanConfidence −
observedAccuracy|` (both divided by 100 so the result is in [0, 1]).

**Step 5 — Test the math.**
Create `src/lib/calibration/bayes.test.ts`. The anchor test is the mammography problem:
`bayesPosterior({ prior: 0.01, sensitivity: 0.8, falsePositiveRate: 0.096 })` must satisfy
`posterior ≈ 0.0776` and frequencies `truePositives ≈ 80`, `falsePositives ≈ 950.4`,
`positiveResults ≈ 1030.4`. Also pin: LR = sensitivity/fpr (0.9/0.3 = 3 → posterior 0.75 at
prior 0.5), LR of 1 leaving belief unchanged, `combineIndependentEvidence(0.1, [LR 3, LR 2])`
→ 0.4, Brier edge cases (0, 1, and the mixed (0.1² + 0.2²)/2 = 0.025 case), bin membership for
95/97 → the 90–100 bin, ECE = 0 for a calibrated pair, and ECE = 0.4 for the overconfident set.
The finished file contains 14 tests.

**Step 6 — Build the tab shell.**
`CalibrationLab` is a `"use client"` component rendering a `Tabs` with three triggers:
`bayes` ("Bayesian updating"), `confidence` ("Confidence calibration") and `about` ("Why this
matters"), with `defaultValue="bayes"`.

**Step 7 — Implement the Bayesian exercises.**
Define a `BAYES_EXERCISES` array of three items, each with `id`, `title`, `setup`, the three
inputs and a `takeaway`:

- `mammography` — prior 0.01, sensitivity 0.8, fpr 0.096.
- `strong-evidence` — prior 0.05, sensitivity 0.9, fpr 0.01 (LR = 90; 5% → ~83%).
- `weak-evidence` — prior 0.5, sensitivity 0.55, fpr 0.45 (LR ≈ 1.22; 50% → 55%).

`BayesExercise` renders the setup, a number input for the user's guess (0–100), a "Reveal answer"
button, and — once revealed — an `Alert` with the posterior and the guess error, plus a box
listing the natural frequencies and the odds-form calculation. The result comes from
`useMemo(() => bayesPosterior(ex), [ex])`.

**Step 8 — Implement the confidence exercise.**
`CONFIDENCE_QUESTIONS` holds six general-knowledge true/false statements with their answers
(Eiffel Tower 1889 → true; Pacific bigger than Atlantic+Indian → true; sound faster in air than
water → false; Great Barrier Reef visible from orbit → true; bananas are botanical berries →
true; Kilimanjaro in the Rift Valley → false). `CalibrationExercise` stores
`{choice, confidence}` per question (confidence default 50), builds `pairs` from answered
questions via `useMemo`, and only computes `brierScore`, `expectedCalibrationError` and
`calibrationCurve` when **at least two** questions are answered. After "Score my calibration" it
shows per-question correctness with a one-line factual explanation, the Brier score, the ECE as a
percentage, and a hand-rolled reliability bar per bin — plus an honest caveat that six questions
make coarse bins and this demonstrates the method rather than measuring anyone.

**Step 9 — Write the "Why this matters" tab.**
Three short paragraphs: automation bias is at root a calibration failure; the lab uses the same
primitives the analytics use; natural frequencies exist because Gigerenzer & Hoffrage (1995)
showed they dramatically improve Bayesian reasoning.

**Step 10 — Mount the page.**
`src/app/(app)/calibration/page.tsx` is a server component with `metadata` that renders a
`PageHeader` and `<CalibrationLab />`.

## Real code excerpts

The posterior with natural frequencies — `src/lib/calibration/bayes.ts`:

```ts
export function bayesPosterior({ prior, sensitivity, falsePositiveRate }: BayesInputs): BayesResult {
  assertProbability(prior, "prior");
  assertProbability(sensitivity, "sensitivity");
  assertProbability(falsePositiveRate, "falsePositiveRate");
  if (falsePositiveRate === 1) throw new Error("falsePositiveRate of 1 is degenerate");

  const lr = sensitivity / falsePositiveRate;
  const odds = (prior / (1 - prior)) * lr;
  const posterior = odds / (1 + odds);

  const population = 10000;
  const truePositives = population * prior * sensitivity;
  const falsePositives = population * (1 - prior) * falsePositiveRate;
  const positiveResults = truePositives + falsePositives;

  return { prior, likelihoodRatio: lr, posterior,
    frequencies: { population, truePositives: round6(truePositives),
                   falsePositives: round6(falsePositives), positiveResults: round6(positiveResults) } };
}
```

The anchor test — `src/lib/calibration/bayes.test.ts`:

```ts
it("solves the classic mammography problem (1% prevalence, 80% sensitivity, 9.6% FPR)", () => {
  const r = bayesPosterior({ prior: 0.01, sensitivity: 0.8, falsePositiveRate: 0.096 });
  // odds = (0.01/0.99) * (0.8/0.096) = 0.084175...
  expect(r.posterior).toBeCloseTo(0.0776, 3);
});

it("computes natural frequencies per 10,000", () => {
  const r = bayesPosterior({ prior: 0.01, sensitivity: 0.8, falsePositiveRate: 0.096 });
  expect(r.frequencies.truePositives).toBeCloseTo(80, 1);
  // 9900 healthy × 0.096
  expect(r.frequencies.falsePositives).toBeCloseTo(950.4, 1);
  expect(r.frequencies.positiveResults).toBeCloseTo(1030.4, 1);
});
```

Binning — `src/lib/calibration/bayes.ts` (the `Math.min(…, 90)` cap is what keeps stated 100%
out of a phantom 100–110 bin):

```ts
const p = clampProbability(stated / 100);
const binStart = Math.min(Math.floor(p * 10) * 10, 90);
```

The UI's single calculation path — `src/components/calibration/calibration-lab.tsx`:

```tsx
import {
  bayesPosterior,
  brierScore,
  calibrationCurve,
  expectedCalibrationError,
} from "@/lib/calibration/bayes";
// ...
const result = useMemo(() => bayesPosterior(ex), [ex]);
const posteriorPct = Math.round(result.posterior * 1000) / 10;
```

The guard that hides premature statistics — `src/components/calibration/calibration-lab.tsx`:

```tsx
const brier = pairs.length >= 2 ? brierScore(pairs) : null;
const ece = pairs.length >= 2 ? expectedCalibrationError(pairs) : null;
const curve = pairs.length >= 2 ? calibrationCurve(pairs) : [];
```

The confidence slider — note the floor of 50 and the explanatory caption:

```tsx
<Slider
  id={`conf-${q.id}`}
  min={50}
  max={100}
  step={1}
  value={[answers[q.id].confidence]}
  onValueChange={(v) => setConf(q.id, v[0])}
/>
<p className="text-xs text-muted-foreground">
  50% = guessing. 100% = certain. Calibrated confidence matches your hit rate.
</p>
```

## Why key decisions were made

**One calculation path.** The header comment forbids ad-hoc approximations in components. If the
UI and the analytics ever computed Brier scores differently, the platform would be teaching one
number and reporting another — precisely the credibility failure the product exists to prevent.
Tests pin each primitive so refactors cannot drift.

**Validation that throws.** A teaching library that silently returns `NaN` for a prior of 1.2
would hide the user's mistake. Throwing on invalid probabilities, non-positive LRs and empty
inputs makes the failure mode obvious and testable.

**Natural frequencies in every exercise.** The takeaways deliberately walk the count path
("80 true positives vs 950 false positives per 10,000") *and* the percentage path. Research
consistently shows the frequency format reduces base-rate neglect; showing both formats teaches
the translation between them.

**Guess-then-reveal.** Every Bayes exercise asks for the user's estimate *before* revealing the
answer and reports the gap in percentage points. The learning comes from the prediction error, not
from reading the correct number.

**50–100% confidence and a two-question minimum.** Below 50% a binary answer is just an inverted
statement, so the slider floor is 50. Statistics over a single answered question are meaningless,
so Brier/ECE/curve render only from two answers — and the button itself is `disabled` until then.

**Honest caveats.** The results box states outright that six questions make the bins coarse and
that the exercise "demonstrates the method, not a measurement of you" — mirroring the
behaviour-not-diagnosis stance from Part 14.

## Expected result

- `npm test` passes the 14 calibration tests (26 tests repository-wide across three files).
- The mammography exercise reveals posterior ≈ 7.76% (displayed as "≈ 7.8%" via the UI's
  one-decimal rounding of 7.76), with 80 true positives and 950 false positives per 10,000.
- The strong-evidence exercise moves a 5% belief to ~83%; the weak-evidence exercise barely moves
  50% → 55%.
- Answering fewer than two confidence questions keeps the statistics hidden; answering two or
  more and scoring shows a Brier score, an ECE percentage and one bar per occupied bin.
- `/calibration` renders the three tabs with the "Why this matters" copy, citing
  `src/lib/calibration/bayes.ts` as the single math source.

## Common mistakes

- **Computing the posterior in the component** (`0.8 / (0.8 + 0.096)`-style shortcuts). Route
  every calculation through `bayes.ts`; components stay presentation-only.
- **Forgetting `round6` on frequencies.** Floating-point artifacts like 950.4000000000001 leak
  into the UI.
- **Bin boundaries off by one.** `Math.floor(p * 10) * 10` maps 10% exactly to bin 10, not bin 0;
  the cap at 90 keeps stated-100% out of a nonexistent bin.
- **Averaging Brier scores of unanswered questions.** Build `pairs` only from answered questions —
  the component filters on `choice !== null`.
- **Letting the confidence slider start at 0.** With 0–100 sliders, users must understand that
  40% means "I probably have it backwards"; 50 as the floor keeps the exercise about calibration,
  not inversion.
- **Using `toBe` for floating-point assertions.** Use `toBeCloseTo(expected, digits)` as the test
  file does throughout.

## Troubleshooting

- **`Error: falsePositiveRate of 1 is degenerate`** — you set fpr to 1; every possible result is
  positive, so the LR is undefined. Pick a rate < 1.
- **Posterior shows 0 for a 0 prior** — that is mathematically correct (odds 0 stay 0); choose a
  positive prior to demonstrate updating.
- **Reliability bars show a bin like `90–100` with accuracy 100%** — that is the 95/97 bin from
  the test data; with six real answers, expect at most a handful of occupied bins.
- **The tab content does not render** — make sure the component file starts with `"use client"`;
  `useState` in a server component throws.
- **Slider events not firing** — the shadcn `Slider` is controlled; pass `value={[state]}` (an
  array), not a number, and update from `onValueChange={(v) => setConf(q.id, v[0])}`.

## Hands-on exercise

Add a fourth Bayes exercise, `security-alert` (conceptual data — choose your own numbers):

1. Pick a prior of 0.5%, a "detector" sensitivity of 0.9 and a false-positive rate of 0.05
   (LR = 18).
2. Before coding, hand-compute the per-10,000 frequencies and the posterior; write them into the
   `takeaway` string.
3. Add the exercise to `BAYES_EXERCISES` and confirm the UI reveals a posterior consistent with
   your hand computation (odds = (0.005/0.995) × 18 ≈ 0.0905 → posterior ≈ 8.3%).
4. Add a unit test in `src/lib/calibration/bayes.test.ts` asserting the same posterior with
   `toBeCloseTo`, and run `npm test`.

## Knowledge-check questions

1. Why does the mammography exercise show ~7.8% while the test sensitivity is 80%?
2. What does `combineIndependentEvidence` assume about its evidence items, and what happens to
   the likelihood ratios?
3. Why are Brier, ECE and the curve hidden until at least two questions are answered?

*(Answers: 1. Because 9,900 healthy people × 9.6% produce ≈ 950 false positives against ≈ 80 true
positives; the base rate dominates the likelihood ratio.
2. The naive-Bayes independence assumption; their likelihood ratios multiply (LR 3 × LR 2 = 6 in
the test) and the product is applied to the prior odds in one step.
3. Summary statistics over a single forecast are undefined/meaningless, and premature numbers
would teach the wrong lesson; the module's functions also throw on empty input.)*

## Completion checklist

- [ ] `src/lib/calibration/bayes.ts` exports all six primitives with input validation.
- [ ] `src/lib/calibration/bayes.test.ts` contains 14 green tests including the mammography
      anchor (posterior ≈ 0.0776).
- [ ] The lab has three tabs and computes only through the library.
- [ ] All three Bayesian exercises show natural frequencies per 10,000 alongside percentages.
- [ ] Confidence sliders run 50–100 and statistics require ≥ 2 answered questions.
- [ ] `/calibration` renders via `src/app/(app)/calibration/page.tsx`.

## Official docs

- Vitest — https://vitest.dev
- Playwright — https://playwright.dev
- shadcn/ui Chart — https://ui.shadcn.com/docs/components/chart
- Next.js — https://nextjs.org/docs
- Drizzle ORM — https://orm.drizzle.team

## Next tutorial

Part 16 — **Implementing Assessments and Training Games**: server-side-graded question banks
where the answer key never reaches the browser, and scenario-based training with a documented
100/60/0 scoring matrix.
