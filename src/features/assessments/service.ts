/**
 * Assessments service — grading happens SERVER-SIDE from the question banks.
 * The client submits only selected option ids; a score computed anywhere else
 * is never trusted.
 */
import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { assessments } from "@/lib/db/schema";
import type { SessionUser } from "@/lib/auth/guards";
import { recordAudit } from "@/lib/auth/guards";
import { QUESTION_BANKS, getBank } from "@/content/assessments";
import type { AssessmentSubmitInput } from "@/lib/validation/schemas";

export interface GradedAnswer {
  questionId: string;
  selected: string | string[];
  correct: boolean;
  correctIndex: number;
  explanation: string;
}

export interface AssessmentResult {
  score: number;
  total: number;
  passed: boolean;
  details: GradedAnswer[];
}

export async function gradeAndSave(
  session: SessionUser,
  input: AssessmentSubmitInput,
): Promise<AssessmentResult> {
  const bank = getBank(input.assessmentType);
  if (!bank) throw new Error("Unknown assessment type");
  const byId = new Map(bank.questions.map((q) => [q.id, q]));

  const details: GradedAnswer[] = [];
  let score = 0;
  for (const a of input.answers) {
    const q = byId.get(a.questionId);
    if (!q) continue;
    const selected = Array.isArray(a.selected) ? a.selected.join("|") : a.selected;
    const chosen = q.options[selected as unknown as number] ?? selected;
    const isCorrect = chosen === q.options[q.correctIndex];
    if (isCorrect) score += 1;
    details.push({
      questionId: q.id,
      selected: chosen,
      correct: isCorrect,
      correctIndex: q.correctIndex,
      explanation: q.explanation,
    });
  }

  const total = bank.questions.length;
  const passed = score / total >= bank.passMark;

  const db = getDb();
  await db.insert(assessments).values({
    userId: session.dbUserId,
    organizationId: session.organizationId,
    assessmentType: bank.id,
    score,
    totalQuestions: total,
    answers: details.map((d) => ({
      questionId: d.questionId,
      selected: d.selected,
      correct: d.correct,
    })),
  });
  await recordAudit({
    session,
    action: "assessment.submit",
    resourceType: "assessment",
    metadata: { assessmentType: bank.id, score, total },
  });

  return { score, total, passed, details };
}

export async function listAssessments(session: SessionUser, limit = 20) {
  const db = getDb();
  return db
    .select({
      id: assessments.id,
      assessmentType: assessments.assessmentType,
      score: assessments.score,
      totalQuestions: assessments.totalQuestions,
      completedAt: assessments.completedAt,
    })
    .from(assessments)
    .where(eq(assessments.userId, session.dbUserId))
    .orderBy(desc(assessments.completedAt))
    .limit(limit);
}

export const AVAILABLE_BANKS = QUESTION_BANKS.map((b) => ({
  id: b.id,
  title: b.title,
  level: b.level,
  questionCount: b.questions.length,
  passMark: b.passMark,
}));
