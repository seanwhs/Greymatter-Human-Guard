/**
 * Calibration Lab — verified probabilistic reasoning primitives.
 *
 * Every function here is pure and covered by unit tests
 * (src/lib/calibration/bayes.test.ts). The UI layer must only use these
 * helpers for calculations; no ad-hoc approximations in components.
 */

export interface BayesInputs {
  /** Prior probability P(H) in [0,1]. */
  prior: number;
  /** P(positive test | hypothesis true) — sensitivity. */
  sensitivity: number;
  /** P(positive test | hypothesis false) — false-positive rate. */
  falsePositiveRate: number;
}

export interface BayesResult {
  prior: number;
  likelihoodRatio: number;
  posterior: number;
  /** Natural-frequency counts per 10,000 (Gigerenzer & Hoffrage, 1995). */
  frequencies: {
    population: number;
    truePositives: number;
    falsePositives: number;
    positiveResults: number;
  };
}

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

  return {
    prior,
    likelihoodRatio: lr,
    posterior,
    frequencies: {
      population,
      truePositives: round6(truePositives),
      falsePositives: round6(falsePositives),
      positiveResults: round6(positiveResults),
    },
  };
}

/** Sequential Bayesian updating: applies a likelihood ratio to the current belief. */
export function bayesUpdateOdds(prior: number, likelihoodRatio: number): number {
  assertProbability(prior, "prior");
  if (likelihoodRatio <= 0) throw new Error("likelihoodRatio must be > 0");
  const odds = (prior / (1 - prior)) * likelihoodRatio;
  return odds / (1 + odds);
}

/**
 * Combines independent evidence items (naive Bayes assumption).
 * Each item is {sensitivity, falsePositiveRate}; the likelihood ratios multiply.
 */
export function combineIndependentEvidence(
  prior: number,
  items: Array<{ sensitivity: number; falsePositiveRate: number }>,
): number {
  const lr = items.reduce((acc, it) => {
    if (it.sensitivity <= 0 || it.falsePositiveRate <= 0) {
      throw new Error("evidence items must have positive rates");
    }
    return acc * (it.sensitivity / it.falsePositiveRate);
  }, 1);
  return bayesUpdateOdds(prior, lr);
}

/** Brier score for a set of (stated confidence, actual outcome 0|1) pairs. Range [0,2]; lower is better. */
export function brierScore(pairs: Array<{ stated: number; outcome: 0 | 1 }>): number {
  if (pairs.length === 0) throw new Error("brierScore requires at least one pair");
  const sum = pairs.reduce((acc, { stated, outcome }) => {
    const p = clampProbability(stated / 100);
    return acc + (p - outcome) ** 2;
  }, 0);
  return sum / pairs.length;
}

/**
 * Calibration bins for a reliability diagram: groups stated confidence into
 * 10-point bins and reports mean confidence vs. observed accuracy per bin.
 * Bins with no observations are omitted.
 */
export function calibrationCurve(
  pairs: Array<{ stated: number; outcome: 0 | 1 }>,
): Array<{ binStart: number; binEnd: number; meanConfidence: number; observedAccuracy: number; count: number }> {
  const bins = new Map<number, { conf: number; hits: number; count: number }>();
  for (const { stated, outcome } of pairs) {
    const p = clampProbability(stated / 100);
    const binStart = Math.min(Math.floor(p * 10) * 10, 90);
    const b = bins.get(binStart) ?? { conf: 0, hits: 0, count: 0 };
    b.conf += p * 100;
    b.hits += outcome;
    b.count += 1;
    bins.set(binStart, b);
  }
  return [...bins.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([binStart, b]) => ({
      binStart,
      binEnd: binStart + 10,
      meanConfidence: b.conf / b.count,
      observedAccuracy: (b.hits / b.count) * 100,
      count: b.count,
    }));
}

/**
 * Expected Calibration Error (ECE): weighted mean absolute gap between
 * confidence and accuracy across calibration bins. Range [0,1].
 */
export function expectedCalibrationError(
  pairs: Array<{ stated: number; outcome: 0 | 1 }>,
): number {
  const curve = calibrationCurve(pairs);
  const total = pairs.length;
  if (total === 0) throw new Error("expectedCalibrationError requires at least one pair");
  return curve.reduce(
    (acc, b) => acc + (b.count / total) * Math.abs(b.meanConfidence / 100 - b.observedAccuracy / 100),
    0,
  );
}

/* ------------------------------------------------------------------ utils */

function assertProbability(v: number, name: string): void {
  if (!Number.isFinite(v) || v < 0 || v > 1) {
    throw new Error(`${name} must be a probability in [0, 1]`);
  }
}

function clampProbability(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function round6(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}
