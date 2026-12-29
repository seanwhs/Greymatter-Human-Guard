import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";
import { gradeAndSave, listAssessments, AVAILABLE_BANKS } from "@/features/assessments/service";
import { assessmentSubmitSchema } from "@/lib/validation/schemas";

export async function GET() {
  try {
    const session = await requireSession();
    return json({ banks: AVAILABLE_BANKS, history: await listAssessments(session) });
  } catch (error) {
    return routeError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const parsed = assessmentSubmitSchema.safeParse(body);
    if (!parsed.success) return routeError(parsed.error);
    const result = await gradeAndSave(session, parsed.data);
    return json(result, 201);
  } catch (error) {
    return routeError(error);
  }
}
