/**
 * Training scoring matrix — the test referenced by
 * src/features/training/service.ts. Matrix: exact match 100; verify_first↔
 * escalate near-miss 60; anything else 0.
 */
import { describe, expect, it } from "vitest";
import { scoreTrainingAttempt } from "../src/features/training/scoring";

type Action = "accept" | "verify_first" | "reject" | "escalate";

describe("scoreTrainingAttempt", () => {
  it("scores 100 for an exact match", () => {
    const actions: Action[] = ["accept", "verify_first", "reject", "escalate"];
    for (const a of actions) {
      expect(scoreTrainingAttempt(a, a)).toBe(100);
    }
  });

  it("scores 60 for verify_first ↔ escalate near-miss (both directions)", () => {
    expect(scoreTrainingAttempt("verify_first", "escalate")).toBe(60);
    expect(scoreTrainingAttempt("escalate", "verify_first")).toBe(60);
  });

  it("scores 0 for everything else", () => {
    expect(scoreTrainingAttempt("accept", "verify_first")).toBe(0);
    expect(scoreTrainingAttempt("verify_first", "accept")).toBe(0);
    expect(scoreTrainingAttempt("reject", "escalate")).toBe(0);
    expect(scoreTrainingAttempt("accept", "reject")).toBe(0);
    expect(scoreTrainingAttempt("escalate", "accept")).toBe(0);
  });
});
