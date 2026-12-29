import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { listPublishedScenarios } from "@/features/training/service";

export async function GET() {
  try {
    await requireSession();
    return json({ scenarios: await listPublishedScenarios() });
  } catch (error) {
    return routeError(error);
  }
}
