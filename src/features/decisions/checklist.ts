/** Shared checklist metadata — single source of truth for wizard, review and engine. */
export const CHECKLIST_ORDER = [
  "independentlyReviewed",
  "evidenceChecked",
  "alternativesConsidered",
  "missingInformationIdentified",
  "contradictoryEvidenceConsidered",
  "consequencesEvaluated",
  "expertiseConsulted",
] as const;

export type ChecklistKey = (typeof CHECKLIST_ORDER)[number];

/**
 * JSONB columns may come back from the driver as a JSON string or an object
 * (depending on driver/version). Normalize before property access.
 */
export function parseChecklist(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}

export const CHECKLIST_LABELS: Record<ChecklistKey, { label: string; help: string }> = {
  independentlyReviewed: {
    label: "Independently reviewed the recommendation",
    help: "Form your own view before reading the AI's output in detail.",
  },
  evidenceChecked: {
    label: "Verified the supporting evidence",
    help: "Opened at least one cited source and confirmed it says what the AI claims.",
  },
  alternativesConsidered: {
    label: "Considered alternative explanations",
    help: "Asked what a competent person who disagrees would argue.",
  },
  missingInformationIdentified: {
    label: "Identified missing information",
    help: "Listed what you would need to be confident, and what is absent.",
  },
  contradictoryEvidenceConsidered: {
    label: "Considered contradictory evidence",
    help: "Actively searched for disconfirming information.",
  },
  consequencesEvaluated: {
    label: "Evaluated possible consequences",
    help: "Matched verification depth to the decision's impact.",
  },
  expertiseConsulted: {
    label: "Considered whether specialist expertise is needed",
    help: "Escalation to a specialist is a valid and encouraged outcome.",
  },
};
