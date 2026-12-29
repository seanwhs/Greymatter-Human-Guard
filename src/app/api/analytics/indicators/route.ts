import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { getRecentFacts } from "@/features/decisions/service";
import { computeRiskIndicators, overallRiskLevel } from "@/lib/risk/indicators";

/** Personal risk indicators for the signed-in user's own decisions. */
export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const windowDays = Math.min(Math.max(Number(url.searchParams.get("windowDays") ?? 30), 7), 365);
    const facts = await getRecentFacts(session, windowDays);
    const indicators = computeRiskIndicators(facts, windowDays);
    return json({ overall: overallRiskLevel(indicators), windowDays, indicators });
  } catch (error) {
    return routeError(error);
  }
}
