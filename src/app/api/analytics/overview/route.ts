import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { getUserDashboard } from "@/features/analytics/service";

export async function GET() {
  try {
    const session = await requireSession();
    return json(await getUserDashboard(session));
  } catch (error) {
    return routeError(error);
  }
}
