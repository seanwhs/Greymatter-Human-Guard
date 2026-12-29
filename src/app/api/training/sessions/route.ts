import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { submitTrainingSession } from "@/features/training/service";
import { trainingSessionSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const parsed = trainingSessionSchema.safeParse(body);
    if (!parsed.success) return routeError(parsed.error);
    return json(await submitTrainingSession(session, parsed.data), 201);
  } catch (error) {
    return routeError(error);
  }
}
