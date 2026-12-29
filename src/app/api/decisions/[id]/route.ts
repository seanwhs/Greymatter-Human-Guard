import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { getDecision, updateDecision } from "@/features/decisions/service";
import { decisionUpdateSchema } from "@/lib/validation/schemas";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const row = await getDecision(session, id);
    if (!row) return json({ error: "not_found" }, 404);
    return json(row);
  } catch (error) {
    return routeError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await params;
    const body = await request.json();
    const parsed = decisionUpdateSchema.safeParse(body);
    if (!parsed.success) return routeError(parsed.error);
    await updateDecision(session, id, parsed.data);
    return json(await getDecision(session, id));
  } catch (error) {
    return routeError(error);
  }
}
