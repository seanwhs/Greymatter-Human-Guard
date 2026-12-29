import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { listTrainingHistory } from "@/features/training/service";

export async function GET() {
  try {
    const session = await requireSession();
    return json({ sessions: await listTrainingHistory(session) });
  } catch (error) {
    return routeError(error);
  }
}
