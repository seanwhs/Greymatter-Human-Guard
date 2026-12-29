import { describe, expect, it } from "vitest";
import {
  bayesPosterior,
  bayesUpdateOdds,
  brierScore,
  calibrationCurve,
  combineIndependentEvidence,
  expectedCalibrationError,
} from "./bayes";

describe("bayesPosterior", () => {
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

  it("likelihood ratio is sensitivity / falsePositiveRate", () => {
    const r = bayesPosterior({ prior: 0.5, sensitivity: 0.9, falsePositiveRate: 0.3 });
    expect(r.likelihoodRatio).toBeCloseTo(3, 6);
    expect(r.posterior).toBeCloseTo(0.75, 6);
  });

  it("a near-perfect test yields a high posterior when prior > 0", () => {
    const r = bayesPosterior({ prior: 0.4, sensitivity: 1, falsePositiveRate: 0.01 });
    // odds = (0.4/0.6) * 100 = 66.667 → p = 0.98522
    expect(r.posterior).toBeCloseTo(0.98522, 4);
  });

  it("rejects invalid probabilities", () => {
    expect(() => bayesPosterior({ prior: 1.2, sensitivity: 0.8, falsePositiveRate: 0.1 })).toThrow();
    expect(() => bayesPosterior({ prior: 0.5, sensitivity: -0.1, falsePositiveRate: 0.1 })).toThrow();
    expect(() => bayesPosterior({ prior: 0.5, sensitivity: 0.8, falsePositiveRate: 1 })).toThrow();
  });
});

describe("bayesUpdateOdds / combineIndependentEvidence", () => {
  it("LR of 1 leaves the belief unchanged", () => {
    expect(bayesUpdateOdds(0.3, 1)).toBeCloseTo(0.3, 10);
  });

  it("multiplies likelihood ratios for independent evidence", () => {
    const p = combineIndependentEvidence(0.1, [
      { sensitivity: 0.9, falsePositiveRate: 0.3 },
      { sensitivity: 0.8, falsePositiveRate: 0.4 },
    ]);
    // LR = 3 * 2 = 6 → odds = (1/9)*6 = 0.6667 → p = 0.4
    expect(p).toBeCloseTo(0.4, 6);
  });

  it("rejects non-positive likelihood ratios", () => {
    expect(() => bayesUpdateOdds(0.5, 0)).toThrow();
    expect(() => bayesUpdateOdds(0.5, -2)).toThrow();
  });
});

describe("brierScore", () => {
  it("perfect confident forecasts score 0", () => {
    expect(brierScore([{ stated: 100, outcome: 1 }, { stated: 0, outcome: 0 }])).toBeCloseTo(0);
  });
  it("confidently wrong forecasts score 1 on average", () => {
    // (1² + 1²) / 2
    expect(brierScore([{ stated: 100, outcome: 0 }, { stated: 0, outcome: 1 }])).toBeCloseTo(1);
  });
  it("mixed forecast matches hand computation", () => {
    // (0.1^2 + 0.2^2) / 2
    expect(brierScore([{ stated: 90, outcome: 1 }, { stated: 20, outcome: 0 }])).toBeCloseTo(0.025, 6);
  });
});

describe("calibrationCurve / expectedCalibrationError", () => {
  it("bins stated confidence into 10-point buckets", () => {
    const curve = calibrationCurve([
      { stated: 95, outcome: 1 },
      { stated: 97, outcome: 1 },
      { stated: 5, outcome: 0 },
    ]);
    expect(curve).toHaveLength(2);
    expect(curve[0].binStart).toBe(0);
    expect(curve[0].binEnd).toBe(10);
    expect(curve[1].binStart).toBe(90);
    expect(curve[1].binEnd).toBe(100);
    expect(curve[1].observedAccuracy).toBeCloseTo(100);
  });

  it("ECE is 0 for perfectly calibrated forecasts", () => {
    const pairs: Array<{ stated: number; outcome: 0 | 1 }> = [
      { stated: 50, outcome: 1 },
      { stated: 50, outcome: 0 },
    ];
    expect(expectedCalibrationError(pairs)).toBeCloseTo(0, 10);
  });

  it("ECE is positive for overconfident forecasts", () => {
    const ece = expectedCalibrationError(([
      { stated: 90, outcome: 0 },
      { stated: 90, outcome: 0 },
      { stated: 90, outcome: 1 },
      { stated: 90, outcome: 1 },
    ] as Array<{ stated: number; outcome: 0 | 1 }>));
    // all in bin 90-100: confidence 90%, accuracy 50% → ECE 0.4
    expect(ece).toBeCloseTo(0.4, 6);
  });
});
