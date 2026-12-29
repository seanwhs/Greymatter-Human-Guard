import Link from "next/link";
import { ArrowRight, ClipboardCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { RiskBadge } from "@/components/shared/risk-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { requireSession } from "@/lib/auth/guards";
import { getUserDashboard } from "@/features/analytics/service";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  const data = await getUserDashboard(session);
  const firstName = session.displayName?.split(" ")[0] ?? "there";

  return (
    <>
      <PageHeader
        title={`Welcome, ${firstName}`}
        description="Your oversight practice at a glance. Indicators describe documented verification activity in the last 30 days — they are process feedback, not judgments about you."
      >
        <Button asChild>
          <Link href="/decisions/new">
            <ClipboardCheck aria-hidden /> New verification
          </Link>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Decisions recorded" value={data.totals.decisions} hint={`${data.totals.decisionsLast30} in the last 30 days`} />
        <StatCard title="Full checklists (30d)" value={`${Math.round(data.totals.fullChecklistRate * 100)}%`} hint="All seven verification steps completed" />
        <StatCard
          title="Latest assessment"
          value={
            data.latestAssessment
              ? `${data.latestAssessment.score}/${data.latestAssessment.total}`
              : "—"
          }
          hint={data.latestAssessment ? data.latestAssessment.type : "No assessment taken yet"}
        />
        <StatCard
          title="Training sessions"
          value={data.training.sessions}
          hint={data.training.sessions > 0 ? `Average score ${Math.round(data.training.avgScore)}` : "Try a scenario"}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Automation-bias indicators (30 days)</CardTitle>
            <RiskBadge level={data.risk.overall} />
          </CardHeader>
          <CardContent className="space-y-4">
            {data.risk.indicators.map((ind) => (
              <div key={ind.type} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium capitalize">
                    {ind.type.replace(/_/g, " ")}
                  </span>
                  <RiskBadge level={ind.severity} />
                </div>
                <p className="text-xs text-muted-foreground">{ind.description}</p>
                {ind.interventions[0] && ind.severity !== "low" ? (
                  <p className="text-xs text-primary">Suggested: {ind.interventions[0]}</p>
                ) : null}
              </div>
            ))}
            <p className="pt-2 text-xs text-muted-foreground">
              Computed from your own recorded decisions. Acceptance rate alone never raises a
              level; see the indicator explanations under Analytics.
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/analytics">
                Full analytics <ArrowRight className="ml-2 size-3.5" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Learning progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Modules completed</span>
              <span className="font-medium">
                {data.totals.modulesCompleted} / {data.totals.modulesTotal}
              </span>
            </div>
            <Progress
              value={
                data.totals.modulesTotal > 0
                  ? (data.totals.modulesCompleted / data.totals.modulesTotal) * 100
                  : 0
              }
            />
            <div className="flex flex-wrap gap-2 pt-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/learn">Continue learning</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/calibration">Calibration Lab</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/training">Training games</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
