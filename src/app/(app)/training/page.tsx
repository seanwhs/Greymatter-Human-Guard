import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireSession } from "@/lib/auth/guards";
import { listPublishedScenarios, listTrainingHistory } from "@/features/training/service";
import { TrainingPlayer, type ClientScenario } from "@/components/training/training-player";

export const metadata = { title: "Training Games" };
export const dynamic = "force-dynamic";

export default async function TrainingPage() {
  const session = await requireSession();
  const scenarios = await listPublishedScenarios();
  const history = await listTrainingHistory(session);

  const clientScenarios: ClientScenario[] = scenarios.map((s) => ({
    slug: s.slug,
    title: s.title,
    description: s.description,
    category: s.category,
    difficulty: s.difficulty,
    content: s.scenarioContent as ClientScenario["content"],
  }));

  const avg =
    history.length > 0 ? Math.round(history.reduce((a, h) => a + h.score, 0) / history.length) : null;

  return (
    <>
      <PageHeader
        title="Training games"
        description="Scenario-based practice: read the situation, weigh the AI recommendation against the available information, and decide. Scoring rewards right-instinct routes (verify vs escalate earn partial credit)."
      />

      {avg !== null ? (
        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <StatCard title="Sessions played" value={history.length} />
          <StatCard title="Average score" value={avg} hint="100 = exact route, 60 = right instinct" />
        </div>
      ) : null}

      {clientScenarios.length > 0 ? (
        <TrainingPlayer scenarios={clientScenarios} />
      ) : (
        <Card>
          <CardHeader><CardTitle>No scenarios available</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Run the database seed script (db/seed) to load training scenarios.
          </CardContent>
        </Card>
      )}

      <Card className="mt-10">
        <CardHeader><CardTitle className="text-base">Session history</CardTitle></CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sessions yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Scenario</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Completed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell>{h.scenarioTitle}</TableCell>
                    <TableCell className="capitalize">{h.scenarioCategory}</TableCell>
                    <TableCell><Badge variant={h.score >= 100 ? "default" : h.score >= 60 ? "secondary" : "destructive"}>{h.score}</Badge></TableCell>
                    <TableCell>{h.completedAt.toISOString().slice(0, 16).replace("T", " ")}</TableCell>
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
