/**
 * Automation-bias risk indicator framework — pure functions.
 *
 * Design commitments (mirroring the product's ethical constraints):
 * 1. Indicators describe *observed, documented behaviour* over a time window;
 *    they never diagnose a psychological trait or label a person.
 * 2. Acceptance rate alone can never produce an "elevated" or "high" result.
 * 3. Small samples are reported as `insufficient_data`, never interpolated
 *    into a risk level.
 * 4. Every result carries its supporting observations, sample size, window and
 *    the formula used, so users can audit how a level was derived.
 *
 * All functions are deterministic and covered by unit tests
 * (src/lib/risk/indicators.test.ts).
 */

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

const MIN_SAMPLE = 5;
const CHECKLIST_KEYS = [
  "independentlyReviewed",
  "evidenceChecked",
  "alternativesConsidered",
  "missingInformationIdentified",
  "contradictoryEvidenceConsidered",
  "consequencesEvaluated",
  "expertiseConsulted",
] as const;

export function checklistCompletedRatio(facts: DecisionFact[]): number {
  if (facts.length === 0) return 0;
  const done = facts.filter(
    (f) => CHECKLIST_KEYS.every((k) => f.checklist[k]) === true,
  ).length;
  return done / facts.length;
}

export function acceptanceRate(facts: DecisionFact[]): number {
  if (facts.length === 0) return 0;
  return facts.filter((f) => f.humanDecision === "accepted").length / facts.length;
}

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

/** Full indicator computation for a set of decisions in a time window. */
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

  /* 1 — Verification activity ------------------------------------------ */
  const fullChecklist = checklistCompletedRatio(facts);
  const anyChecklist =
    facts.filter((f) => CHECKLIST_KEYS.some((k) => f.checklist[k])).length / n;
  const verificationLevel: RiskLevel =
    fullChecklist >= 0.6
      ? "low"
      : fullChecklist >= 0.3
        ? "moderate"
        : anyChecklist >= 0.5
          ? "moderate"
          : "elevated";
  indicators.push({
    type: "verification_activity",
    severity: verificationLevel,
    description:
      `All seven verification steps were completed for ${pct(fullChecklist)} of decisions ` +
      `(${facts.filter((f) => CHECKLIST_KEYS.every((k) => f.checklist[k])).length}/${n}). ` +
      "Partial checklists still indicate documented verification activity.",
    supporting: {
      observations: [
        `Complete checklists: ${facts.filter((f) => CHECKLIST_KEYS.every((k) => f.checklist[k])).length}/${n}`,
        `Decisions with at least one verification step: ${facts.filter((f) => CHECKLIST_KEYS.some((k) => f.checklist[k])).length}/${n}`,
      ],
      sampleSize: n,
      windowDays,
      formulas: ["ratio = complete_checklists / total_decisions", "low ≥ 0.60, moderate ≥ 0.30, else elevated"],
    },
    interventions:
      verificationLevel === "low"
        ? ["Continue the current verification routine."]
        : [
            "Use the 7-step verification checklist on every AI recommendation.",
            "Start with high-impact decisions to build the habit.",
          ],
  });

  /* 2 — Acceptance with low verification (the automation-bias signal) --- */
  const acceptNoVerify = facts.filter(
    (f) =>
      f.humanDecision === "accepted" &&
      CHECKLIST_KEYS.filter((k) => f.checklist[k]).length <= 1,
  ).length;
  const acceptNoVerifyRate = acceptNoVerify / n;
  const arLevel: RiskLevel =
    acceptNoVerifyRate >= 0.75
      ? "high"
      : acceptNoVerifyRate >= 0.5
        ? "elevated"
        : acceptNoVerifyRate >= 0.25
          ? "moderate"
          : "low";
  indicators.push({
    type: "acceptance_without_verification",
    severity: arLevel,
    description:
      `${acceptNoVerify}/${n} accepted decisions had one or zero verification steps ` +
      `(${pct(acceptNoVerifyRate)}). Acceptance itself is not a problem — accepting *without* ` +
      "documented verification is the pattern worth attention.",
    supporting: {
      observations: [
        `Accepted decisions with ≤1 verification step: ${acceptNoVerify}`,
        `Overall acceptance rate: ${pct(acceptanceRate(facts))} (not used to compute this level)`,
      ],
      sampleSize: n,
      windowDays,
      formulas: ["rate = accepted_with_≤1_step / total_decisions", "high ≥ 0.75, elevated ≥ 0.50, moderate ≥ 0.25"],
    },
    interventions:
      arLevel === "low"
        ? ["Keep recording verification steps with each acceptance."]
        : [
            "Before accepting, complete at least the independent-review and evidence checks.",
            "For critical-impact decisions, require a full checklist.",
          ],
  });

  /* 3 — Missing human reasoning ----------------------------------------- */
  const noReasoning = facts.filter((f) => !f.hasHumanReasoning).length;
  const noReasoningRate = noReasoning / n;
  const hrLevel: RiskLevel =
    noReasoningRate >= 0.5 ? "elevated" : noReasoningRate >= 0.25 ? "moderate" : "low";
  indicators.push({
    type: "missing_human_reasoning",
    severity: hrLevel,
    description:
      `${noReasoning}/${n} decisions have no recorded human reasoning (${pct(noReasoningRate)}). ` +
      "Documented reasoning is what makes an oversight record reviewable later.",
    supporting: {
      observations: [`${noReasoning} decisions without reasoning notes`],
      sampleSize: n,
      windowDays,
      formulas: ["rate = decisions_without_reasoning / total_decisions", "elevated ≥ 0.50, moderate ≥ 0.25"],
    },
    interventions:
      hrLevel === "low"
        ? ["Continue recording your reasoning alongside each decision."]
        : [
            "Write one or two sentences of reasoning per decision — the 'why', not the 'what'.",
          ],
  });

  /* 4 — Contradictory evidence ------------------------------------------- */
  const considered = facts.filter((f) => f.checklist.contradictoryEvidenceConsidered).length;
  const consideredRate = considered / n;
  const ceLevel: RiskLevel =
    consideredRate >= 0.5 ? "low" : consideredRate >= 0.25 ? "moderate" : "elevated";
  indicators.push({
    type: "contradictory_evidence",
    severity: ceLevel,
    description:
      `Disconfirming evidence was explicitly considered in ${considered}/${n} decisions (${pct(consideredRate)}). ` +
      "Seeking disconfirming evidence is a practical antidote to automation bias.",
    supporting: {
      observations: [`${considered} decisions checked contradictory evidence`],
      sampleSize: n,
      windowDays,
      formulas: ["rate = contradictory_evidence_considered / total_decisions", "low ≥ 0.50, moderate ≥ 0.25"],
    },
    interventions:
      ceLevel === "low"
        ? ["Good practice — keep actively looking for disconfirming evidence."]
        : [
            "Add one 'what would prove this wrong?' question to your verification routine.",
            "Review the Calibration Lab lesson on disconfirming evidence.",
          ],
  });

  /* 5 — High-impact decisions without full review ------------------------ */
  const highImpact = facts.filter((f) => f.impact === "critical" || f.impact === "high");
  const highImpactUnreviewed = highImpact.filter(
    (f) => !CHECKLIST_KEYS.every((k) => f.checklist[k]),
  ).length;
  const hiRate = highImpact.length > 0 ? highImpactUnreviewed / highImpact.length : 0;
  const hiLevel: RiskLevel =
    highImpact.length < MIN_SAMPLE ? "insufficient_data" : hiRate >= 0.4 ? "elevated" : hiRate > 0 ? "moderate" : "low";
  indicators.push({
    type: "high_impact_review",
    severity: hiLevel,
    description:
      highImpact.length < MIN_SAMPLE
        ? `Only ${highImpact.length} high-impact decisions in the window — not enough to assess review coverage.`
        : `${highImpactUnreviewed}/${highImpact.length} high-impact decisions lack a complete verification checklist (${pct(hiRate)}).`,
    supporting: {
      observations: [
        `High-impact decisions: ${highImpact.length}`,
        `High-impact without full checklist: ${highImpactUnreviewed}`,
      ],
      sampleSize: n,
      windowDays,
      formulas: ["rate = high_impact_without_full_checklist / high_impact_decisions", "elevated ≥ 0.40, moderate > 0"],
    },
    interventions:
      hiLevel === "elevated"
        ? ["Route critical decisions through a mandatory full checklist or a second reviewer."]
        : ["Maintain full checklists for critical and high-impact decisions."],
  });

  /* 6 — Independent evidence --------------------------------------------- */
  const indep = facts.filter((f) => f.hasSupportingEvidence && f.checklist.evidenceChecked).length;
  const indepRate = indep / n;
  const ieLevel: RiskLevel = indepRate >= 0.5 ? "low" : indepRate >= 0.25 ? "moderate" : "elevated";
  indicators.push({
    type: "independent_evidence",
    severity: ieLevel,
    description:
      `Independent evidence was recorded and checked for ${indep}/${n} decisions (${pct(indepRate)}).`,
    supporting: {
      observations: [`${indep} decisions with recorded + checked evidence`],
      sampleSize: n,
      windowDays,
      formulas: ["rate = evidence_recorded_and_checked / total_decisions", "low ≥ 0.50, moderate ≥ 0.25"],
    },
    interventions:
      ieLevel === "low"
        ? ["Strong verification habit — keep it up."]
        : ["Attach at least one independent source to each AI recommendation before deciding."],
  });

  return indicators;
}

/** Overall level: the most severe non-insufficient indicator, or insufficient_data. */
export function overallRiskLevel(indicators: Indicator[]): RiskLevel {
  const order: RiskLevel[] = ["high", "elevated", "moderate", "low"];
  for (const level of order) {
    if (indicators.some((i) => i.severity === level)) return level;
  }
  return "insufficient_data";
}
