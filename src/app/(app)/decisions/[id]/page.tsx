import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { RiskBadge } from "@/components/shared/risk-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { requireSession } from "@/lib/auth/guards";
import { getDecision } from "@/features/decisions/service";
import { CHECKLIST_LABELS, CHECKLIST_ORDER, parseChecklist, type ChecklistKey } from "@/features/decisions/checklist";

export const metadata = { title: "Decision detail" };
export const dynamic = "force-dynamic";

export default async function DecisionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;
  const decision = await getDecision(session, id);
  if (!decision) notFound();

  const checklist = parseChecklist(decision.verificationChecklist);
  const completed = CHECKLIST_ORDER.filter((k) => checklist[k] === true).length;

  return (
    <>
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
          <Link href="/decisions"><ArrowLeft className="size-4" /> Decision history</Link>
        </Button>
        <PageHeader title={decision.decisionTitle}>
          <RiskBadge level={decision.riskLevel} />
        </PageHeader>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>The decision</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="capitalize">{decision.decisionCategory}</Badge>
                <Badge variant="outline" className="capitalize">{decision.decisionImpact} impact</Badge>
                <Badge variant="outline">{decision.decisionDate.toISOString().slice(0, 10)}</Badge>
                {decision.aiSystemName ? <Badge variant="outline">{decision.aiSystemName}</Badge> : null}
              </div>
              <p className="whitespace-pre-wrap leading-6">{decision.decisionDescription}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>AI recommendation</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="whitespace-pre-wrap leading-6">{decision.aiRecommendation}</p>
              {decision.aiExplanation ? (
                <p className="whitespace-pre-wrap text-muted-foreground">{decision.aiExplanation}</p>
              ) : null}
              {decision.aiConfidence !== null ? (
                <p className="text-xs text-muted-foreground">AI-reported confidence: {decision.aiConfidence}% (display value, not evidence)</p>
              ) : null}
              {decision.supportingEvidence ? (
                <div>
                  <p className="text-xs font-medium uppercase text-muted-foreground">Supporting evidence</p>
                  <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{decision.supportingEvidence}</p>
                </div>
              ) : null}
              {decision.sources ? (
                <div>
                  <p className="text-xs font-medium uppercase text-muted-foreground">Sources</p>
                  <p className="mt-1 text-muted-foreground">{decision.sources}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Verification checklist</CardTitle>
              <Badge variant="outline">{completed} of 7 steps · {decision.verificationStatus.replace(/_/g, " ")}</Badge>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {CHECKLIST_ORDER.map((k) => {
                const done = checklist[k] === true;
                return (
                  <div key={k} className="flex items-start gap-3">
                    <span className={done ? "text-primary" : "text-muted-foreground"}>{done ? "✓" : "○"}</span>
                    <div>
                      <span className={done ? "font-medium" : "text-muted-foreground"}>
                        {CHECKLIST_LABELS[k as ChecklistKey].label}
                      </span>
                      {!done ? <span className="block text-xs text-muted-foreground">Not recorded</span> : null}
                    </div>
                  </div>
                );
              })}
              {typeof checklist.notes === "string" && checklist.notes ? (
                <p className="mt-2 rounded-md bg-muted p-3 text-muted-foreground">{checklist.notes}</p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Human decision</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Badge className="capitalize">{decision.humanDecision}</Badge>
              <Separator />
              <p className="whitespace-pre-wrap leading-6 text-muted-foreground">
                {decision.humanReasoning ?? "No reasoning recorded."}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Record</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-xs text-muted-foreground">
              <p>Created {decision.createdAt.toISOString().slice(0, 16).replace("T", " ")}</p>
              <p>Updated {decision.updatedAt.toISOString().slice(0, 16).replace("T", " ")}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
