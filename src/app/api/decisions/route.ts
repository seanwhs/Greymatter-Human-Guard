import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { createDecision, listDecisions } from "@/features/decisions/service";
import { decisionCreateSchema, decisionListQuerySchema } from "@/lib/validation/schemas";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const parsed = decisionListQuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) return routeError(parsed.error);
    return json(await listDecisions(session, parsed.data));
  } catch (error) {
    return routeError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const parsed = decisionCreateSchema.safeParse(body);
    if (!parsed.success) return routeError(parsed.error);
    return json(await createDecision(session, parsed.data), 201);
  } catch (error) {
    return routeError(error);
  }
}
