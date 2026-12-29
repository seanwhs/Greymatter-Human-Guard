import { describe, expect, it } from "vitest";
import { parseChecklist } from "./checklist";
import { deriveVerificationStatusSafe } from "./service-derive";

describe("parseChecklist", () => {
  const checklist = {
    independentlyReviewed: true,
    evidenceChecked: true,
    alternativesConsidered: false,
    missingInformationIdentified: false,
    contradictoryEvidenceConsidered: true,
    consequencesEvaluated: true,
    expertiseConsulted: false,
    notes: "",
  };

  it("parses JSON strings (postgres.js JSONB round-trip)", () => {
    const c = parseChecklist(JSON.stringify(checklist));
    expect(c.independentlyReviewed).toBe(true);
    expect(c.contradictoryEvidenceConsidered).toBe(true);
  });

  it("passes objects through unchanged", () => {
    expect(parseChecklist(checklist).independentlyReviewed).toBe(true);
  });

  it("returns empty object for null/undefined/garbage", () => {
    expect(parseChecklist(null)).toEqual({});
    expect(parseChecklist(undefined)).toEqual({});
    expect(parseChecklist("not json")).toEqual({});
    expect(parseChecklist(42)).toEqual({});
  });
});

describe("deriveVerificationStatus", () => {
  it("verified when all seven steps are true", () => {
    expect(deriveVerificationStatusSafe(7)).toBe("verified");
  });
  it("partially_verified for 1–6 steps", () => {
    expect(deriveVerificationStatusSafe(3)).toBe("partially_verified");
  });
  it("unverified for zero steps", () => {
    expect(deriveVerificationStatusSafe(0)).toBe("unverified");
  });
});
