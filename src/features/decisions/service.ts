/**
 * Decision Verification service.
 *
 * All access goes through server-side session guards. Detail-level access is
 * owner-only (organization dashboards consume aggregates, not member rows).
 */
import "server-only";
import { and, count, desc, eq, gte, ilike, lte, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { decisionLogs } from "@/lib/db/schema";
import type { SessionUser } from "@/lib/auth/guards";
import { recordAudit } from "@/lib/auth/guards";
import type {
  DecisionCreateInput,
  DecisionListQuery,
  DecisionUpdateInput,
} from "@/lib/validation/schemas";
import type { DecisionFact } from "@/lib/risk/indicators";
import { CHECKLIST_ORDER, parseChecklist } from "@/features/decisions/checklist";
import { deriveVerificationStatusSafe } from "./service-derive";

const IMPACT_TO_RISK: Record<string, string> = {
  critical: "high",
  high: "elevated",
  medium: "moderate",
  low: "low",
};

export function deriveVerificationStatus(checklist: DecisionCreateInput["verificationChecklist"]): string {
  const steps = CHECKLIST_ORDER.filter((k) => checklist[k] === true).length;
  return deriveVerificationStatusSafe(steps);
}

function emptyToNull(v?: string | null): string | null {
  return v && v.length > 0 ? v : null;
}

export async function createDecision(
  session: SessionUser,
  input: DecisionCreateInput,
): Promise<{ id: string }> {
  const db = getDb();
  const verificationStatus = deriveVerificationStatus(input.verificationChecklist);
  const [row] = await db
    .insert(decisionLogs)
    .values({
      userId: session.dbUserId,
      organizationId: session.organizationId,
      decisionTitle: input.decisionTitle,
      decisionDescription: input.decisionDescription,
      decisionCategory: input.decisionCategory,
      decisionImpact: input.decisionImpact,
      aiSystemName: emptyToNull(input.aiSystemName),
      decisionDate: new Date(input.decisionDate),
      aiRecommendation: input.aiRecommendation,
      aiExplanation: emptyToNull(input.aiExplanation),
      aiConfidence: input.aiConfidence ?? null,
      supportingEvidence: emptyToNull(input.supportingEvidence),
      sources: emptyToNull(input.sources),
      verificationChecklist: input.verificationChecklist,
      humanDecision: input.humanDecision,
      humanReasoning: emptyToNull(input.humanReasoning),
      verificationStatus,
      riskLevel: IMPACT_TO_RISK[input.decisionImpact] ?? "low",
    })
    .returning({ id: decisionLogs.id });

  await recordAudit({
    session,
    action: "decision.create",
    resourceType: "decision_log",
    resourceId: row.id,
    metadata: { verificationStatus, impact: input.decisionImpact },
  });
  return { id: row.id };
}

export async function updateDecision(
  session: SessionUser,
  id: string,
  input: DecisionUpdateInput,
): Promise<void> {
  const db = getDb();
  const [existing] = await db
    .select({ userId: decisionLogs.userId, checklist: decisionLogs.verificationChecklist })
    .from(decisionLogs)
    .where(eq(decisionLogs.id, id))
    .limit(1);
  if (!existing || existing.userId !== session.dbUserId) {
    throw new Error("Not found");
  }

  const checklist = parseChecklist(
    input.verificationChecklist ?? existing.checklist,
  ) as DecisionCreateInput["verificationChecklist"];
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.decisionTitle !== undefined) patch.decisionTitle = input.decisionTitle;
  if (input.decisionDescription !== undefined) patch.decisionDescription = input.decisionDescription;
  if (input.decisionCategory !== undefined) patch.decisionCategory = input.decisionCategory;
  if (input.decisionImpact !== undefined) {
    patch.decisionImpact = input.decisionImpact;
    patch.riskLevel = IMPACT_TO_RISK[input.decisionImpact] ?? "low";
  }
  if (input.aiSystemName !== undefined) patch.aiSystemName = emptyToNull(input.aiSystemName);
  if (input.decisionDate !== undefined) patch.decisionDate = new Date(input.decisionDate);
  if (input.aiRecommendation !== undefined) patch.aiRecommendation = input.aiRecommendation;
  if (input.aiExplanation !== undefined) patch.aiExplanation = emptyToNull(input.aiExplanation);
  if (input.aiConfidence !== undefined) patch.aiConfidence = input.aiConfidence;
  if (input.supportingEvidence !== undefined) patch.supportingEvidence = emptyToNull(input.supportingEvidence);
  if (input.sources !== undefined) patch.sources = emptyToNull(input.sources);
  if (input.verificationChecklist !== undefined) patch.verificationChecklist = input.verificationChecklist;
  patch.verificationStatus = deriveVerificationStatus(checklist);
  if (input.humanDecision !== undefined) patch.humanDecision = input.humanDecision;
  if (input.humanReasoning !== undefined) patch.humanReasoning = emptyToNull(input.humanReasoning);

  await db.update(decisionLogs).set(patch).where(eq(decisionLogs.id, id));
  await recordAudit({ session, action: "decision.update", resourceType: "decision_log", resourceId: id });
}

export interface DecisionRow {
  id: string;
  decisionTitle: string;
  decisionCategory: string;
  decisionImpact: string;
  decisionDate: Date;
  humanDecision: string;
  verificationStatus: string;
  riskLevel: string;
}

export interface DecisionListResult {
  rows: DecisionRow[];
  total: number;
  page: number;
  pageSize: number;
}

export async function listDecisions(
  session: SessionUser,
  query: DecisionListQuery,
): Promise<DecisionListResult> {
  const db = getDb();
  const pageSize = 20;
  const filters: SQL[] = [eq(decisionLogs.userId, session.dbUserId)];
  if (query.q) filters.push(ilike(decisionLogs.decisionTitle, `%${query.q}%`));
  if (query.category) filters.push(eq(decisionLogs.decisionCategory, query.category));
  if (query.impact) filters.push(eq(decisionLogs.decisionImpact, query.impact));
  if (query.decision) filters.push(eq(decisionLogs.humanDecision, query.decision));
  if (query.from && !Number.isNaN(Date.parse(query.from))) {
    filters.push(gte(decisionLogs.decisionDate, new Date(query.from)));
  }
  if (query.to && !Number.isNaN(Date.parse(query.to))) {
    const to = new Date(query.to);
    to.setHours(23, 59, 59, 999);
    filters.push(lte(decisionLogs.decisionDate, to));
  }
  const where = and(...filters);

  const rows = await db
    .select({
      id: decisionLogs.id,
      decisionTitle: decisionLogs.decisionTitle,
      decisionCategory: decisionLogs.decisionCategory,
      decisionImpact: decisionLogs.decisionImpact,
      decisionDate: decisionLogs.decisionDate,
      humanDecision: decisionLogs.humanDecision,
      verificationStatus: decisionLogs.verificationStatus,
      riskLevel: decisionLogs.riskLevel,
    })
    .from(decisionLogs)
    .where(where)
    .orderBy(desc(decisionLogs.decisionDate))
    .limit(pageSize)
    .offset((query.page - 1) * pageSize);

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(decisionLogs)
    .where(where);

  return { rows, total, page: query.page, pageSize };
}

export async function getDecision(session: SessionUser, id: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(decisionLogs)
    .where(and(eq(decisionLogs.id, id), eq(decisionLogs.userId, session.dbUserId)))
    .limit(1);
  return row ?? null;
}

/** Converts stored decisions into facts for the risk-indicator engine. */
export function toFact(row: {
  humanDecision: string;
  decisionImpact: string;
  verificationChecklist: unknown;
  humanReasoning: string | null;
  supportingEvidence: string | null;
  decisionDate: Date;
}): DecisionFact {
  const c = parseChecklist(row.verificationChecklist);
  const bool = (k: string) => c[k] === true;
  return {
    humanDecision: row.humanDecision as DecisionFact["humanDecision"],
    impact: row.decisionImpact as DecisionFact["impact"],
    checklist: {
      independentlyReviewed: bool("independentlyReviewed"),
      evidenceChecked: bool("evidenceChecked"),
      alternativesConsidered: bool("alternativesConsidered"),
      missingInformationIdentified: bool("missingInformationIdentified"),
      contradictoryEvidenceConsidered: bool("contradictoryEvidenceConsidered"),
      consequencesEvaluated: bool("consequencesEvaluated"),
      expertiseConsulted: bool("expertiseConsulted"),
    },
    hasHumanReasoning: Boolean(row.humanReasoning && row.humanReasoning.length > 0),
    hasSupportingEvidence: Boolean(row.supportingEvidence && row.supportingEvidence.length > 0),
    date: row.decisionDate.toISOString().slice(0, 10),
  };
}

export async function getRecentFacts(
  session: SessionUser,
  windowDays: number,
): Promise<DecisionFact[]> {
  const db = getDb();
  const since = new Date();
  since.setDate(since.getDate() - windowDays);
  const rows = await db
    .select({
      humanDecision: decisionLogs.humanDecision,
      decisionImpact: decisionLogs.decisionImpact,
      verificationChecklist: decisionLogs.verificationChecklist,
      humanReasoning: decisionLogs.humanReasoning,
      supportingEvidence: decisionLogs.supportingEvidence,
      decisionDate: decisionLogs.decisionDate,
    })
    .from(decisionLogs)
    .where(and(eq(decisionLogs.userId, session.dbUserId), gte(decisionLogs.decisionDate, since)))
    .orderBy(desc(decisionLogs.decisionDate));
  return rows.map(toFact);
}

/** CSV export of the user's own decisions (respects the same filters). */
export async function exportDecisionsCsv(
  session: SessionUser,
  query: DecisionListQuery,
): Promise<string> {
  const { rows } = await listDecisions(session, { ...query, page: 1 });
  // listDecisions caps at pageSize; for export fetch all matching rows.
  const db = getDb();
  const filters: SQL[] = [eq(decisionLogs.userId, session.dbUserId)];
  if (query.category) filters.push(eq(decisionLogs.decisionCategory, query.category));
  if (query.impact) filters.push(eq(decisionLogs.decisionImpact, query.impact));
  if (query.decision) filters.push(eq(decisionLogs.humanDecision, query.decision));
  if (query.from && !Number.isNaN(Date.parse(query.from))) {
    filters.push(gte(decisionLogs.decisionDate, new Date(query.from)));
  }
  if (query.to && !Number.isNaN(Date.parse(query.to))) {
    const to = new Date(query.to);
    to.setHours(23, 59, 59, 999);
    filters.push(lte(decisionLogs.decisionDate, to));
  }
  const all = await db
    .select()
    .from(decisionLogs)
    .where(and(...filters))
    .orderBy(desc(decisionLogs.decisionDate));

  const header = [
    "id",
    "date",
    "title",
    "category",
    "impact",
    "ai_recommendation",
    "human_decision",
    "verification_status",
    "risk_level",
    "human_reasoning",
  ];
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [header.join(",")];
  for (const r of all) {
    lines.push(
      [
        r.id,
        r.decisionDate.toISOString().slice(0, 10),
        r.decisionTitle,
        r.decisionCategory,
        r.decisionImpact,
        r.aiRecommendation,
        r.humanDecision,
        r.verificationStatus,
        r.riskLevel,
        r.humanReasoning ?? "",
      ]
        .map(escape)
        .join(","),
    );
  }
  await recordAudit({ session, action: "decision.export", resourceType: "decision_log" });
  return lines.join("\n");
}
