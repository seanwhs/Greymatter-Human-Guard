/**
 * Analytics service — personal dashboard and organization dashboard.
 *
 * The organization dashboard aggregates *process* metrics only. It never
 * exposes another member's decision details; individual rows stay private to
 * their owner.
 */
import "server-only";
import { and, avg, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  assessments,
  decisionLogs,
  organizationMembers,
  trainingSessions,
  userProgress,
} from "@/lib/db/schema";
import type { SessionUser } from "@/lib/auth/guards";
import { getRecentFacts } from "@/features/decisions/service";
import { computeRiskIndicators, overallRiskLevel, type Indicator } from "@/lib/risk/indicators";
import { MODULES } from "@/content/modules";
import type { DecisionFact } from "@/lib/risk/indicators";
import { parseChecklist } from "@/features/decisions/checklist";

export interface UserDashboard {
  totals: {
    decisions: number;
    decisionsLast30: number;
    fullChecklistRate: number;
    modulesCompleted: number;
    modulesTotal: number;
  };
  latestAssessment: { type: string; score: number; total: number; completedAt: Date } | null;
  training: { sessions: number; avgScore: number };
  risk: { overall: string; indicators: Indicator[]; windowDays: number };
}

export async function getUserDashboard(session: SessionUser): Promise<UserDashboard> {
  const db = getDb();
  const [{ value: decisions }] = await db
    .select({ value: count() })
    .from(decisionLogs)
    .where(eq(decisionLogs.userId, session.dbUserId));

  const recentFacts = await getRecentFacts(session, 30);
  const fullChecklist = recentFacts.filter((f) =>
    Object.values(f.checklist).every(Boolean),
  ).length;
  const fullChecklistRate = recentFacts.length > 0 ? fullChecklist / recentFacts.length : 0;

  const [latestAssessment] = await db
    .select({
      type: assessments.assessmentType,
      score: assessments.score,
      total: assessments.totalQuestions,
      completedAt: assessments.completedAt,
    })
    .from(assessments)
    .where(eq(assessments.userId, session.dbUserId))
    .orderBy(desc(assessments.completedAt))
    .limit(1);

  const [trainingAgg] = await db
    .select({ sessions: count(), avgScore: avg(trainingSessions.score) })
    .from(trainingSessions)
    .where(eq(trainingSessions.userId, session.dbUserId));

  const progressRows = await db
    .select({ status: userProgress.completionStatus })
    .from(userProgress)
    .where(eq(userProgress.userId, session.dbUserId));
  const modulesCompleted = progressRows.filter((p) => p.status === "completed").length;

  const indicators = computeRiskIndicators(recentFacts, 30);

  return {
    totals: {
      decisions,
      decisionsLast30: recentFacts.length,
      fullChecklistRate,
      modulesCompleted,
      modulesTotal: MODULES.length,
    },
    latestAssessment: latestAssessment ?? null,
    training: {
      sessions: trainingAgg?.sessions ?? 0,
      avgScore: trainingAgg?.avgScore ? Number(trainingAgg.avgScore) : 0,
    },
    risk: { overall: overallRiskLevel(indicators), indicators, windowDays: 30 },
  };
}

/* ------------------------------------------------------- organization ---- */

export interface OrgAnalyticsFilters {
  from?: string;
  to?: string;
  category?: string;
  riskLevel?: string;
}

export interface OrganizationAnalytics {
  members: number;
  activeUsers: number;
  decisions: number;
  fullChecklistRate: number;
  trainingSessions: number;
  avgTrainingScore: number;
  assessmentsTaken: number;
  avgAssessmentScore: number;
  decisionsByCategory: Array<{ category: string; count: number }>;
  indicators: Indicator[];
  overall: string;
  windowDays: number;
  note: string;
}

function normalizeChecklist(raw: unknown): DecisionFact["checklist"] {
  const c = parseChecklist(raw);
  return {
    independentlyReviewed: c.independentlyReviewed === true,
    evidenceChecked: c.evidenceChecked === true,
    alternativesConsidered: c.alternativesConsidered === true,
    missingInformationIdentified: c.missingInformationIdentified === true,
    contradictoryEvidenceConsidered: c.contradictoryEvidenceConsidered === true,
    consequencesEvaluated: c.consequencesEvaluated === true,
    expertiseConsulted: c.expertiseConsulted === true,
  };
}

export async function getOrganizationAnalytics(
  session: SessionUser,
  filters: OrgAnalyticsFilters,
): Promise<OrganizationAnalytics> {
  const db = getDb();
  if (!session.clerkOrganizationId || !session.organizationId) {
    throw new Error("No active organization");
  }
  const windowDays = 90;
  const since = new Date();
  since.setDate(since.getDate() - windowDays);
  if (filters.from && !Number.isNaN(Date.parse(filters.from))) {
    since.setTime(Date.parse(filters.from));
  }

  const decisionFilters = [
    eq(decisionLogs.organizationId, session.organizationId),
    gte(decisionLogs.decisionDate, since),
  ];
  if (filters.category) {
    decisionFilters.push(eq(decisionLogs.decisionCategory, filters.category));
  }
  if (filters.riskLevel) {
    decisionFilters.push(eq(decisionLogs.riskLevel, filters.riskLevel));
  }
  if (filters.to && !Number.isNaN(Date.parse(filters.to))) {
    const to = new Date(filters.to);
    to.setHours(23, 59, 59, 999);
    decisionFilters.push(sql`${decisionLogs.decisionDate} <= ${to}`);
  }

  const rows = await db
    .select({
      userId: decisionLogs.userId,
      humanDecision: decisionLogs.humanDecision,
      decisionImpact: decisionLogs.decisionImpact,
      decisionCategory: decisionLogs.decisionCategory,
      verificationChecklist: decisionLogs.verificationChecklist,
      humanReasoning: decisionLogs.humanReasoning,
      supportingEvidence: decisionLogs.supportingEvidence,
      decisionDate: decisionLogs.decisionDate,
    })
    .from(decisionLogs)
    .where(and(...decisionFilters));

  const facts: DecisionFact[] = rows.map((r) => ({
    humanDecision: r.humanDecision as DecisionFact["humanDecision"],
    impact: r.decisionImpact as DecisionFact["impact"],
    checklist: normalizeChecklist(r.verificationChecklist),
    hasHumanReasoning: Boolean(r.humanReasoning),
    hasSupportingEvidence: Boolean(r.supportingEvidence),
    date: r.decisionDate.toISOString().slice(0, 10),
  }));

  const activeUsers = new Set(rows.map((r) => r.userId)).size;

  const [memberCount] = await db
    .select({ value: count() })
    .from(organizationMembers)
    .where(eq(organizationMembers.organizationId, session.organizationId));

  const memberRows = await db
    .select({ userId: organizationMembers.userId })
    .from(organizationMembers)
    .where(eq(organizationMembers.organizationId, session.organizationId));
  const ids = memberRows.map((m) => m.userId);

  let trainingSessionsCount = 0;
  let avgTrainingScore = 0;
  let assessmentsTaken = 0;
  let avgAssessmentScore = 0;
  if (ids.length > 0) {
    const [tAgg] = await db
      .select({ sessions: count(), avgScore: avg(trainingSessions.score) })
      .from(trainingSessions)
      .where(inArray(trainingSessions.userId, ids));
    trainingSessionsCount = tAgg?.sessions ?? 0;
    avgTrainingScore = tAgg?.avgScore ? Number(tAgg.avgScore) : 0;

    const [aAgg] = await db
      .select({ taken: count(), avgScore: avg(assessments.score) })
      .from(assessments)
      .where(inArray(assessments.userId, ids));
    assessmentsTaken = aAgg?.taken ?? 0;
    avgAssessmentScore = aAgg?.avgScore ? Number(aAgg.avgScore) : 0;
  }

  const full = facts.filter((f) => Object.values(f.checklist).every(Boolean)).length;
  const byCategory = new Map<string, number>();
  for (const r of rows) {
    byCategory.set(r.decisionCategory, (byCategory.get(r.decisionCategory) ?? 0) + 1);
  }

  const indicators = computeRiskIndicators(facts, windowDays);

  return {
    members: memberCount?.value ?? 0,
    activeUsers,
    decisions: rows.length,
    fullChecklistRate: facts.length > 0 ? full / facts.length : 0,
    trainingSessions: trainingSessionsCount,
    avgTrainingScore,
    assessmentsTaken,
    avgAssessmentScore,
    decisionsByCategory: [...byCategory.entries()].map(([category, c]) => ({ category, count: c })),
    indicators,
    overall: overallRiskLevel(indicators),
    windowDays,
    note:
      "These are process metrics over documented verification activity for this organization's " +
      "decisions within the window. They describe workflow patterns — not individual people.",
  };
}
