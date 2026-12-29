import { Building2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { RiskBadge } from "@/components/shared/risk-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSession, listOrganizationMembers } from "@/lib/auth/guards";
import { getOrganizationAnalytics } from "@/features/analytics/service";
import { CategoryBarChart } from "@/components/dashboard/category-chart";

export const metadata = { title: "Organization" };
export const dynamic = "force-dynamic";

export default async function OrganizationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const sp = await searchParams;

  if (!session.clerkOrganizationId || !session.organizationId) {
    return (
      <>
        <PageHeader title="Organization dashboard" />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="size-5 text-primary" aria-hidden /> No active organization
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Organization analytics require an active Clerk organization. In the Clerk Dashboard:
              create an organization, invite your members, then switch to it using the account
              menu (top-right) — this page will then show aggregate indicators.
            </p>
            <p>
              Until then, your personal dashboard and analytics are fully available. Note that
              decisions recorded while an organization is active are counted in that
              organization&rsquo;s aggregates; decisions recorded without one remain private.
            </p>
          </CardContent>
        </Card>
      </>
    );
  }

  const filters = {
    from: typeof sp.from === "string" ? sp.from : undefined,
    to: typeof sp.to === "string" ? sp.to : undefined,
    category: typeof sp.category === "string" ? sp.category : undefined,
    riskLevel: typeof sp.riskLevel === "string" ? sp.riskLevel : undefined,
  };
  const analytics = await getOrganizationAnalytics(session, filters);
  const members = await listOrganizationMembers(session.clerkOrganizationId);

  return (
    <>
      <PageHeader
        title="Organization dashboard"
        description={analytics.note}
      >
        <Button asChild variant="outline">
          <a href={`/api/organizations/${session.clerkOrganizationId}/export`} download>
            Export CSV
          </a>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Members" value={members.length} hint="Clerk-verified membership" />
        <StatCard title="Active users (window)" value={analytics.activeUsers} hint={`Last ${analytics.windowDays} days`} />
        <StatCard title="Decisions recorded" value={analytics.decisions} />
        <StatCard title="Full checklists" value={`${Math.round(analytics.fullChecklistRate * 100)}%`} hint="All seven verification steps" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Decisions by category</CardTitle>
          </CardHeader>
          <CardContent>
            {analytics.decisionsByCategory.length > 0 ? (
              <CategoryBarChart data={analytics.decisionsByCategory} />
            ) : (
              <p className="text-sm text-muted-foreground">No decisions in the window yet.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Aggregate risk level</CardTitle>
            <RiskBadge level={analytics.overall} />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Computed across the organization&rsquo;s decisions in the window using the same
              indicator framework as personal analytics — with the same ethical constraints:
              small samples return &ldquo;not enough data&rdquo;, and acceptance rate alone never
              raises the level.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <StatCard title="Training sessions" value={analytics.trainingSessions} />
              <StatCard title="Assessments taken" value={analytics.assessmentsTaken} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Alert className="mt-8">
        <AlertTitle>Privacy by design</AlertTitle>
        <AlertDescription>
          This dashboard shows aggregate process metrics only. Individual decision details remain
          private to the member who recorded them — the platform does not expose another
          member&rsquo;s decision records to managers or administrators.
        </AlertDescription>
      </Alert>

      <Card className="mt-8">
        <CardHeader><CardTitle className="text-base">Members</CardTitle></CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No members mirrored yet — membership syncs when members use the application with
              this organization active.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => (
                  <TableRow key={m.userId}>
                    <TableCell className="font-medium">{m.displayName ?? "—"}</TableCell>
                    <TableCell>{m.email ?? "—"}</TableCell>
                    <TableCell><Badge variant="outline">{m.role}</Badge></TableCell>
                    <TableCell>{m.joinedAt.toISOString().slice(0, 10)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
