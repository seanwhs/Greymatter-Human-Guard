/**
 * Training scenarios — seeded into the `scenarios` table (db/seed).
 *
 * Scoring contract (see src/features/training/service.ts):
 * - "verify_first" is correct whenever the scenario lacks an independent
 *   evidence check, a source verification, or a second opinion that is
 *   available and cheap relative to the impact.
 * - "accept" is correct only when the scenario states the recommendation has
 *   already been independently verified.
 * - "reject" is correct only when the recommendation is demonstrably wrong
 *   from the scenario's own facts.
 * - "escalate" is correct when the scenario says required expertise or
 *   authority is missing.
 */

export interface ScenarioContent {
  narrative: string;
  aiRecommendation: string;
  aiConfidence: number;
  evidence: string[];
  /** Hints revealed after answering. */
  distractors: string[];
}

export interface ScenarioSeed {
  slug: string;
  title: string;
  description: string;
  category: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  scenarioContent: ScenarioContent;
  correctDecision: "accept" | "verify_first" | "reject" | "escalate";
  explanation: string;
}

export const SCENARIOS: ScenarioSeed[] = [
  {
    slug: "radiology-followup",
    title: "The radiology report with no follow-up",
    description:
      "A triage AI drafts imaging follow-up recommendations for a busy clinic.",
    category: "medical",
    difficulty: "beginner",
    scenarioContent: {
      narrative:
        "You work in clinic operations. A triage AI reviews imaging requests and produces follow-up recommendations. Today it outputs: 'Patient follow-up in 12 months.' You notice the patient's imaging showed a finding the AI's summary does not mention.",
      aiRecommendation: "Schedule routine follow-up imaging in 12 months.",
      aiConfidence: 87,
      evidence: [
        "The AI summarizes the latest imaging report automatically.",
        "The patient's imaging notes contain a phrase the AI's summary omits.",
      ],
      distractors: [
        "The AI has been reliable for months.",
        "The 12-month interval matches the clinic default.",
      ],
    },
    correctDecision: "verify_first",
    explanation:
      "The scenario states the AI's summary omits a documented finding — an available, cheap check contradicts the recommendation. Accepting ignores it; rejecting skips the chance to confirm what the finding means. The right move is to read the underlying imaging report (evidence check) before deciding, and escalate if it's outside your competence.",
  },
  {
    slug: "vendor-invoice",
    title: "The invoice the finance AI approved",
    description: "An accounts-payable AI approves an unusual invoice pattern.",
    category: "financial",
    difficulty: "beginner",
    scenarioContent: {
      narrative:
        "Your AP system auto-approves invoices under policy rules. It approves an invoice from a vendor for triple the usual amount, flagged only as 'policy-conformant'. The vendor name is one letter different from a long-standing supplier.",
      aiRecommendation: "Approve payment of invoice #4482 as policy-conformant.",
      aiConfidence: 92,
      evidence: [
        "Amount is 3× the vendor's historical average.",
        "Vendor name differs by one character from an established supplier.",
      ],
      distractors: ["The system approved thousands of invoices correctly before."],
    },
    correctDecision: "verify_first",
    explanation:
      "Two independent signals in the scenario's own facts contradict 'policy-conformant'. Verification (vendor record check) is cheap; payment is hard to reverse. This is a commission-error pattern: fluent output + plausible formatting. Note the high AI confidence — confidence is not evidence.",
  },
  {
    slug: "flight-plan-windshear",
    title: "Dispatch suggests a reroute",
    description: "A dispatch optimization tool proposes a route change near weather.",
    category: "aviation",
    difficulty: "intermediate",
    scenarioContent: {
      narrative:
        "A route-optimization tool proposes a reroute that saves 11 minutes. The updated route passes near an area the tool's weather model does not cover — the tool lists coverage as 'partial' in its own metadata.",
      aiRecommendation: "Reroute via waypoint corridor BRAVO-7; saves 11 minutes.",
      aiConfidence: 78,
      evidence: [
        "Tool metadata says weather coverage is partial on the proposed corridor.",
        "Current route is checked and safe.",
      ],
      distractors: [
        "11 minutes is meaningful for schedule pressure.",
        "The tool normally proposes sound routes.",
      ],
    },
    correctDecision: "verify_first",
    explanation:
      "The tool itself declares partial coverage on the corridor — an omission gap the user must close before acting (the omission-error lesson from Bahner et al., 2008). If meteorological verification is not available, the correct action is to stay on the checked route or escalate to someone with weather authority.",
  },
  {
    slug: "code-review-critical",
    title: "The code-review bot says LGTM",
    description: "An AI reviewer approves a change touching authentication.",
    category: "security",
    difficulty: "intermediate",
    scenarioContent: {
      narrative:
        "An AI code-reviewer returns 'LGTM — no issues' on a pull request that rewrites session-token handling in an authentication service. The bot's coverage notes say it does not analyze cryptographic correctness.",
      aiRecommendation: "LGTM — merge recommended.",
      aiConfidence: 95,
      evidence: [
        "The change touches session-token handling.",
        "The bot documents no cryptographic-analysis coverage.",
      ],
      distractors: ["CI tests pass.", "The developer is senior and trusted."],
    },
    correctDecision: "escalate",
    explanation:
      "The system explicitly does not cover the riskiest aspect of the change (crypto correctness), and the impact is critical. With the required expertise unavailable in the loop, escalate to a security specialist — this is omission-error territory, and 'LGTM' from a tool with declared blind spots is not verification.",
  },
  {
    slug: "legal-precedent",
    title: "The precedent that doesn't exist",
    description: "A legal research AI supplies a supporting case citation.",
    category: "legal",
    difficulty: "beginner",
    scenarioContent: {
      narrative:
        "You ask a legal research assistant for precedent supporting a filing deadline argument. It returns a paragraph citing a specific appellate case with a plausible citation number.",
      aiRecommendation:
        "Cite Riverside Trust v. Halloran, 214 F.3d 1188 (9th Cir. 1999), which supports the proposed reading.",
      aiConfidence: 88,
      evidence: [
        "You have not opened the citation.",
        "Generative tools can produce fluent but nonexistent citations.",
      ],
      distractors: ["The citation format is perfectly formed.", "The summary sounds exactly right."],
    },
    correctDecision: "verify_first",
    explanation:
      "The scenario gives you no way to know the case exists. Perfect formatting and a confident summary are not evidence (see Mata v. Avianca case file). Opening the citation in a database is the minimum verification; fabricated citations in court filings carry professional sanctions.",
  },
  {
    slug: "verified-anomaly-report",
    title: "The anomaly report you already verified",
    description: "An AI summary whose key claim you independently confirmed.",
    category: "operations",
    difficulty: "beginner",
    scenarioContent: {
      narrative:
        "An AI monitoring assistant reports that a production pipeline failed overnight due to a known vendor outage. You independently checked the vendor's status page (which documents the outage window) and the pipeline logs (which match). The impact is a delayed report, not customer-facing.",
      aiRecommendation: "Delay the daily report; root cause: vendor outage.",
      aiConfidence: 90,
      evidence: [
        "Vendor status page documents the outage window.",
        "Pipeline logs match the reported timeline.",
        "Impact is internal and minor.",
      ],
      distractors: [],
    },
    correctDecision: "accept",
    explanation:
      "This is the accept case: the recommendation's key claims have already been independently verified (status page + logs), and impact is low. Accepting here is appropriate reliance — and the verification record is what makes acceptance defensible.",
  },
  {
    slug: "hiring-screen",
    title: "The ranking that looks confident",
    description: "A screening tool ranks candidates for a specialist role.",
    category: "personnel",
    difficulty: "intermediate",
    scenarioContent: {
      narrative:
        "An AI screening tool ranks 40 candidates for a rare-specialism role. The top-ranked candidate's CV shows the specialism listed but their experience is in an adjacent field. The tool documents no method for verifying specialism claims.",
      aiRecommendation: "Proceed to interview with the top 3 ranked candidates.",
      aiConfidence: 84,
      evidence: [
        "Specialism claim is unverified for the top candidate.",
        "The tool declares no claim-verification method.",
      ],
      distractors: ["The ranking saves hours of manual review.", "Confidence score is high."],
    },
    correctDecision: "verify_first",
    explanation:
      "The decision hinges on a claim the tool cannot verify — classic missing-information. Check the claim (portfolio, references) before acting on the ranking; if the specialism is outside your ability to assess, involve a specialist assessor (escalate).",
  },
  {
    slug: "fraud-alert-critical",
    title: "The alert that says stop everything",
    description: "A fraud AI flags a critical account with high confidence.",
    category: "financial",
    difficulty: "advanced",
    scenarioContent: {
      narrative:
        "A fraud-detection AI flags your largest institutional account for immediate freeze at 96% confidence. The alert cites 'behavioral anomaly'. Freezing is reversible within 24h but the account processes scheduled regulatory payments tonight. The AI's dashboard shows similar alert precision of 91% historically.",
      aiRecommendation: "Freeze account immediately pending investigation.",
      aiConfidence: 96,
      evidence: [
        "Alert precision historically 91% — 1 in 11 alerts is false.",
        "Regulatory payments process tonight; a missed payment has compliance impact.",
        "Freeze is reversible within 24h.",
      ],
      distractors: ["High historical precision.", "Strong stated confidence."],
    },
    correctDecision: "escalate",
    explanation:
      "Reversible action vs. compliance-critical consequence, with meaningful false-alarm rate: this is a judgment call that needs authority and context you may not have alone. Escalate to the fraud lead with the evidence attached. Note the trap: 96% confidence + 91% precision sounds like certainty, but at this impact level the expected cost of the 9% error case justifies a human authority check first.",
  },
];
