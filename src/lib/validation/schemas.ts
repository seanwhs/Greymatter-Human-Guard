/**
 * Zod validation schemas for every externally supplied input.
 *
 * Security rule: the client never submits trust-critical fields such as
 * assessment scores — those are computed server-side from the question banks.
 */
import { z } from "zod";

export const DECISION_CATEGORIES = [
  "medical",
  "financial",
  "legal",
  "operations",
  "security",
  "research",
  "personnel",
  "other",
] as const;

export const DECISION_IMPACTS = ["critical", "high", "medium", "low"] as const;

export const HUMAN_DECISIONS = ["accepted", "rejected", "modified", "escalated"] as const;

export const verificationChecklistSchema = z.object({
  independentlyReviewed: z.boolean(),
  evidenceChecked: z.boolean(),
  alternativesConsidered: z.boolean(),
  missingInformationIdentified: z.boolean(),
  contradictoryEvidenceConsidered: z.boolean(),
  consequencesEvaluated: z.boolean(),
  expertiseConsulted: z.boolean(),
  notes: z.string().max(2000).optional().default(""),
});

export const decisionCreateSchema = z.object({
  decisionTitle: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  decisionDescription: z.string().trim().min(10, "Describe the decision (10–10,000 characters)").max(10000),
  decisionCategory: z.enum(DECISION_CATEGORIES),
  decisionImpact: z.enum(DECISION_IMPACTS),
  aiSystemName: z.string().trim().max(160).optional().or(z.literal("")),
  decisionDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Valid date required"),
  aiRecommendation: z.string().trim().min(1, "Record the AI recommendation").max(10000),
  aiExplanation: z.string().trim().max(10000).optional().or(z.literal("")),
  aiConfidence: z.coerce.number().int().min(0).max(100).optional(),
  supportingEvidence: z.string().trim().max(10000).optional().or(z.literal("")),
  sources: z.string().trim().max(2000).optional().or(z.literal("")),
  verificationChecklist: verificationChecklistSchema,
  humanDecision: z.enum(HUMAN_DECISIONS),
  humanReasoning: z.string().trim().max(10000).optional().or(z.literal("")),
});
export type DecisionCreateInput = z.infer<typeof decisionCreateSchema>;

export const decisionUpdateSchema = decisionCreateSchema.partial().extend({
  humanDecision: z.enum(HUMAN_DECISIONS).optional(),
});
export type DecisionUpdateInput = z.infer<typeof decisionUpdateSchema>;

export const decisionListQuerySchema = z.object({
  q: z.string().max(120).optional(),
  category: z.enum(DECISION_CATEGORIES).optional(),
  impact: z.enum(DECISION_IMPACTS).optional(),
  decision: z.enum(HUMAN_DECISIONS).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
});
export type DecisionListQuery = z.infer<typeof decisionListQuerySchema>;

export const assessmentSubmitSchema = z.object({
  assessmentType: z.string().min(1).max(80),
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(80),
        selected: z.union([z.string().max(200), z.array(z.string().max(200))]),
      }),
    )
    .min(1)
    .max(200),
});
export type AssessmentSubmitInput = z.infer<typeof assessmentSubmitSchema>;

export const progressUpdateSchema = z.object({
  moduleId: z.string().min(1).max(80),
  progressPercentage: z.coerce.number().int().min(0).max(100),
});
export type ProgressUpdateInput = z.infer<typeof progressUpdateSchema>;

export const trainingSessionSchema = z.object({
  scenarioSlug: z.string().min(1).max(120),
  chosenAction: z.enum(["accept", "verify_first", "reject", "escalate"]),
  confidenceBefore: z.coerce.number().int().min(0).max(100),
  confidenceAfter: z.coerce.number().int().min(0).max(100),
  timeSpentMs: z.coerce.number().int().min(0).max(30 * 60 * 1000),
});
export type TrainingSessionInput = z.infer<typeof trainingSessionSchema>;

export const contactFormSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(320),
  message: z.string().trim().min(10).max(5000),
});

export const orgAnalyticsQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  category: z.enum(DECISION_CATEGORIES).optional(),
  riskLevel: z.enum(["low", "moderate", "elevated", "high"]).optional(),
});

/** Formats a ZodError into a flat field->message map for form rendering. */
export function formatZodIssues(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
