import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { getProgressMap, upsertProgress } from "@/features/learn/service";
import { progressUpdateSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const session = await requireSession();
    const map = await getProgressMap(session);
    return json(Object.fromEntries(map));
  } catch (error) {
    return routeError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const parsed = progressUpdateSchema.safeParse(body);
    if (!parsed.success) return routeError(parsed.error);
    return json(await upsertProgress(session, parsed.data.moduleId, parsed.data.progressPercentage), 201);
  } catch (error) {
    return routeError(error);
  }
}
