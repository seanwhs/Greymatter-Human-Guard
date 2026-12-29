import { describe, expect, it } from "vitest";
import {
  checklistCompletedRatio,
  computeRiskIndicators,
  overallRiskLevel,
  type DecisionFact,
} from "./indicators";

function fact(partial: Partial<DecisionFact> & { humanDecision: DecisionFact["humanDecision"] }): DecisionFact {
  const emptyChecklist = {
    independentlyReviewed: false,
    evidenceChecked: false,
    alternativesConsidered: false,
    missingInformationIdentified: false,
    contradictoryEvidenceConsidered: false,
    consequencesEvaluated: false,
    expertiseConsulted: false,
  };
  return {
    impact: "medium",
    checklist: emptyChecklist,
    hasHumanReasoning: false,
    hasSupportingEvidence: false,
    date: "2026-01-15",
    ...partial,
  };
}

function fullChecklist(): DecisionFact["checklist"] {
  return {
    independentlyReviewed: true,
    evidenceChecked: true,
    alternativesConsidered: true,
    missingInformationIdentified: true,
    contradictoryEvidenceConsidered: true,
    consequencesEvaluated: true,
    expertiseConsulted: true,
  };
}

describe("sample-size guard", () => {
  it("reports insufficient_data below 5 decisions and nothing else", () => {
    const facts = [fact({ humanDecision: "accepted" }), fact({ humanDecision: "accepted" })];
    const indicators = computeRiskIndicators(facts);
    expect(indicators).toHaveLength(1);
    expect(indicators[0].severity).toBe("insufficient_data");
    expect(overallRiskLevel(indicators)).toBe("insufficient_data");
  });
});

describe("ethical constraint: acceptance rate alone never signals risk", () => {
  it("10/10 acceptance with complete verification stays LOW on all indicators", () => {
    const facts = Array.from({ length: 10 }, () =>
      fact({
        humanDecision: "accepted",
        checklist: fullChecklist(),
        hasHumanReasoning: true,
        hasSupportingEvidence: true,
      }),
    );
    const indicators = computeRiskIndicators(facts);
    for (const ind of indicators) {
      expect(["moderate", "elevated", "high"]).not.toContain(ind.severity);
    }
    expect(overallRiskLevel(indicators)).toBe("low");
});

describe("acceptance without verification", () => {
  it("flags elevated at ≥50% and high at ≥75%", () => {
    const base = fact({ humanDecision: "accepted" });
    const verified = fact({
      humanDecision: "accepted",
      checklist: fullChecklist(),
      hasHumanReasoning: true,
      hasSupportingEvidence: true,
    });
    // 8/10 accepted without verification → high
    const high = computeRiskIndicators([base, base, base, base, base, base, base, base, verified, verified]);
    const aov = high.find((i) => i.type === "acceptance_without_verification");
    expect(aov?.severity).toBe("high");
    expect(overallRiskLevel(high)).toBe("high");

    // 5/10 → elevated
    const elevated = computeRiskIndicators([
      base, base, base, base, base, verified, verified, verified, verified, verified,
    ]);
    expect(elevated.find((i) => i.type === "acceptance_without_verification")?.severity).toBe("elevated");

    // 3/10 → moderate
    const moderate = computeRiskIndicators([
      base, base, base, verified, verified, verified, verified, verified, verified, verified,
    ]);
    expect(moderate.find((i) => i.type === "acceptance_without_verification")?.severity).toBe("moderate");
  });
});

describe("verification activity", () => {
  it("reports elevated when almost no verification is documented", () => {
    const facts = Array.from({ length: 6 }, () =>
      fact({ humanDecision: "accepted" }),
    );
    const indicators = computeRiskIndicators(facts);
    expect(checklistCompletedRatio(facts)).toBe(0);
    expect(indicators.find((i) => i.type === "verification_activity")?.severity).toBe("elevated");
  });
});

describe("contradictory evidence indicator", () => {
  it("low when most decisions consider disconfirming evidence", () => {
    const good = fact({
      humanDecision: "modified",
      checklist: fullChecklist(),
      hasHumanReasoning: true,
      hasSupportingEvidence: true,
    });
    const indicators = computeRiskIndicators([good, good, good, good, good, good]);
    expect(indicators.find((i) => i.type === "contradictory_evidence")?.severity).toBe("low");
  });
});

describe("high-impact review indicator", () => {
  it("insufficient_data when fewer than 5 high-impact decisions exist", () => {
    const partial = fact({
      humanDecision: "accepted",
      impact: "critical",
      checklist: { ...fullChecklist(), expertiseConsulted: false },
    });
    const ordinary = fact({
      humanDecision: "modified",
      checklist: fullChecklist(),
      hasHumanReasoning: true,
      hasSupportingEvidence: true,
    });
    // 6 total facts (past the sample-size guard) but only 3 high-impact.
    const indicators = computeRiskIndicators([partial, partial, partial, ordinary, ordinary, ordinary]);
    expect(indicators.find((i) => i.type === "high_impact_review")?.severity).toBe("insufficient_data");
  });
});
});
