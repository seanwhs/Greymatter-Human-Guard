/** Learning progress service — persists module progress for authenticated users. */
import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { userProgress } from "@/lib/db/schema";
import type { SessionUser } from "@/lib/auth/guards";
import { getModule } from "@/content/modules";

export async function upsertProgress(
  session: SessionUser,
  moduleId: string,
  progressPercentage: number,
): Promise<{ completionStatus: string }> {
  if (!getModule(moduleId)) throw new Error("Unknown module");
  const status =
    progressPercentage >= 100 ? "completed" : progressPercentage > 0 ? "in_progress" : "not_started";
  const db = getDb();
  await db
    .insert(userProgress)
    .values({
      userId: session.dbUserId,
      moduleId,
      completionStatus: status,
      progressPercentage,
    })
    .onConflictDoUpdate({
      target: [userProgress.userId, userProgress.moduleId],
      set: {
        completionStatus: status,
        progressPercentage,
        updatedAt: new Date(),
      },
    });
  return { completionStatus: status };
}

export async function getProgressMap(session: SessionUser): Promise<Map<string, number>> {
  const db = getDb();
  const rows = await db
    .select({ moduleId: userProgress.moduleId, progressPercentage: userProgress.progressPercentage })
    .from(userProgress)
    .where(eq(userProgress.userId, session.dbUserId));
  return new Map(rows.map((r) => [r.moduleId, r.progressPercentage]));
}
