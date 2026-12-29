import { PageHeader } from "@/components/shared/page-header";
import { RiskBadge } from "@/components/shared/risk-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { requireSession } from "@/lib/auth/guards";
import { getUserDashboard } from "@/features/analytics/service";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const session = await requireSession();
  const data = await getUserDashboard(session);

  return (
    <>
      <PageHeader
        title="Analytics & risk indicators"
        description="Transparent indicators computed from your recorded decisions. Every card shows its supporting observations, sample size, time window and formula."
      />

      <Alert className="mb-8">
        <AlertTitle>How to read these indicators</AlertTitle>
        <AlertDescription>
          They describe documented verification behaviour over a time window — a property of the
          workflow, not a diagnosis of a person. Acceptance rate alone never raises a level; with
          fewer than five decisions the result is &ldquo;not enough data&rdquo; by design. A completed
          checklist documents that verification happened; it does not prove the decision was correct.
        </AlertDescription>
      </Alert>

      <div className="mb-8 flex items-center gap-3">
        <span className="text-sm font-medium">Overall level (last 30 days):</span>
        <RiskBadge level={data.risk.overall} />
        <span className="text-xs text-muted-foreground">
          {data.totals.decisionsLast30} decision{data.totals.decisionsLast30 === 1 ? "" : "s"} in window
        </span>
      </div>

      <div className="space-y-4">
        {data.risk.indicators.map((ind) => (
          <Card key={ind.type}>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-base capitalize">{ind.type.replace(/_/g, " ")}</CardTitle>
              <RiskBadge level={ind.severity} />
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="text-muted-foreground">{ind.description}</p>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Supporting observations
                  </p>
                  <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                    {ind.supporting.observations.map((o, i) => <li key={i}>{o}</li>)}
                    <li>Sample size: {ind.supporting.sampleSize} decisions</li>
                    <li>Window: last {ind.supporting.windowDays} days</li>
                  </ul>
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Formulas &amp; thresholds
                  </p>
                  <ul className="space-y-1 text-muted-foreground">
                    {ind.supporting.formulas.map((f, i) => (
                      <li key={i}><code className="rounded bg-muted px-1.5 py-0.5 text-xs">{f}</code></li>
                    ))}
                  </ul>
                </div>
              </div>
              {ind.severity !== "low" ? (
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Recommended interventions
                  </p>
                  <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                    {ind.interventions.map((v, i) => <li key={i}>{v}</li>)}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>

      <Accordion type="single" collapsible className="mt-10">
        <AccordionItem value="method">
          <AccordionTrigger>Methodology notes</AccordionTrigger>
          <AccordionContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Indicators are computed by pure functions in{" "}
              <code className="rounded bg-muted px-1">src/lib/risk/indicators.ts</code>, covered by
              unit tests including the constraint that acceptance rate alone can never produce an
              elevated or high result.
            </p>
            <p>
              Thresholds are deliberately conservative and documented per indicator. Levels:
              Low, Moderate, Elevated, High — plus &ldquo;Not enough data&rdquo; below the five-decision
              minimum.
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </>
  );
}
