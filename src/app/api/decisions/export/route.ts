import { requireSession } from "@/lib/auth/guards";
import { routeError } from "@/lib/api/respond";
import { exportDecisionsCsv } from "@/features/decisions/service";
import { decisionListQuerySchema } from "@/lib/validation/schemas";

/** CSV export of the signed-in user's own decisions (never another member's). */
export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const parsed = decisionListQuerySchema.safeParse(Object.fromEntries(url.searchParams));
    const query = parsed.success ? parsed.data : { page: 1 };
    const csv = await exportDecisionsCsv(session, query);
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="greymatter-decisions-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return routeError(error);
  }
}
