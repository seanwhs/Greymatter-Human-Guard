/**
 * Training game service.
 *
 * Scoring matrix (documented; unit-tested in tests/training-scoring.test.ts):
 * - Exact match with the scenario's correct action: 100
 * - verify_first when the correct action is escalate (or vice versa):
 *   60 — right instinct, imperfect route
 * - Anything else: 0
 */
import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { scenarios, trainingSessions } from "@/lib/db/schema";
import type { SessionUser } from "@/lib/auth/guards";
import { recordAudit } from "@/lib/auth/guards";
import { scoreTrainingAttempt } from "./scoring";
import type { TrainingSessionInput } from "@/lib/validation/schemas";

export async function submitTrainingSession(
  session: SessionUser,
  input: TrainingSessionInput,
): Promise<{ score: number; scenarioTitle: string; explanation: string; correctDecision: string }> {
  const db = getDb();
  const [scenario] = await db
    .select()
    .from(scenarios)
    .where(eq(scenarios.slug, input.scenarioSlug))
    .limit(1);
  if (!scenario || !scenario.isPublished) throw new Error("Unknown scenario");

  const chosen = input.chosenAction;
  const correct = scenario.correctDecision as TrainingSessionInput["chosenAction"];
  const score = scoreTrainingAttempt(chosen, correct);

  await db.insert(trainingSessions).values({
    userId: session.dbUserId,
    scenarioId: scenario.id,
    answers: {
      chosenAction: chosen,
      confidenceBefore: input.confidenceBefore,
      confidenceAfter: input.confidenceAfter,
      timeSpentMs: input.timeSpentMs,
    },
    score,
  });
  await recordAudit({
    session,
    action: "training.session",
    resourceType: "training_session",
    metadata: { scenarioSlug: input.scenarioSlug, score },
  });

  return {
    score,
    scenarioTitle: scenario.title,
    explanation: scenario.explanation,
    correctDecision: correct,
  };
}

export async function listTrainingHistory(session: SessionUser, limit = 20) {
  const db = getDb();
  return db
    .select({
      id: trainingSessions.id,
      score: trainingSessions.score,
      completedAt: trainingSessions.completedAt,
      scenarioTitle: scenarios.title,
      scenarioCategory: scenarios.category,
    })
    .from(trainingSessions)
    .innerJoin(scenarios, eq(trainingSessions.scenarioId, scenarios.id))
    .where(eq(trainingSessions.userId, session.dbUserId))
    .orderBy(desc(trainingSessions.completedAt))
    .limit(limit);
}

export async function listPublishedScenarios() {
  const db = getDb();
  return db
    .select({
      slug: scenarios.slug,
      title: scenarios.title,
      description: scenarios.description,
      category: scenarios.category,
      difficulty: scenarios.difficulty,
      scenarioContent: scenarios.scenarioContent,
    })
    .from(scenarios)
    .where(eq(scenarios.isPublished, true))
    .orderBy(scenarios.difficulty, scenarios.title);
}
