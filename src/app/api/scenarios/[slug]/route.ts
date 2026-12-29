import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { listPublishedScenarios } from "@/features/training/service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    await requireSession();
    const { slug } = await params;
    const scenarios = await listPublishedScenarios();
    const found = scenarios.find((s) => s.slug === slug);
    if (!found) return json({ error: "not_found" }, 404);
    return json(found);
  } catch (error) {
    return routeError(error);
  }
}
