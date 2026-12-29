import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { getDb } from "@/lib/db";
import { assessments } from "@/lib/db/schema";
import { and, eq } from "drizzle-orm";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const db = getDb();
    const [row] = await db
      .select()
      .from(assessments)
      .where(and(eq(assessments.id, id), eq(assessments.userId, session.dbUserId)))
      .limit(1);
    if (!row) return json({ error: "not_found" }, 404);
    return json(row);
  } catch (error) {
    return routeError(error);
  }
}
