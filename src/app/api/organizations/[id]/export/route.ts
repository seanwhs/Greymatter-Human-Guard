import { requireSession, assertOrganizationAccess } from "@/lib/auth/guards";
import { routeError } from "@/lib/api/respond";
import { getOrganizationAnalytics } from "@/features/analytics/service";

/** Organization-level CSV export (aggregate + per-category counts). Caller membership is verified. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    await assertOrganizationAccess(id);
    const session = await requireSession();
    const analytics = await getOrganizationAnalytics(session, {});

    const lines: string[] = [];
    lines.push("metric,value");
    lines.push(`members,${analytics.members}`);
    lines.push(`active_users,${analytics.activeUsers}`);
    lines.push(`decisions,${analytics.decisions}`);
    lines.push(`full_checklist_rate,${analytics.fullChecklistRate.toFixed(3)}`);
    lines.push(`training_sessions,${analytics.trainingSessions}`);
    lines.push(`avg_training_score,${analytics.avgTrainingScore.toFixed(1)}`);
    lines.push(`assessments_taken,${analytics.assessmentsTaken}`);
    lines.push(`avg_assessment_score,${analytics.avgAssessmentScore.toFixed(1)}`);
    lines.push(`overall_risk_level,${analytics.overall}`);
    lines.push("category,count");
    for (const c of analytics.decisionsByCategory) {
      lines.push(`${c.category},${c.count}`);
    }

    return new Response(lines.join("\n"), {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="greymatter-org-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return routeError(error);
  }
}
