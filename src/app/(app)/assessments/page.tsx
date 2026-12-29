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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { requireSession } from "@/lib/auth/guards";
import { listAssessments, AVAILABLE_BANKS } from "@/features/assessments/service";
import { QUESTION_BANKS } from "@/content/assessments";
import { AssessmentRunner } from "@/components/assessments/assessment-runner";

export const metadata = { title: "Assessments" };
export const dynamic = "force-dynamic";

export default async function AssessmentsPage() {
  const session = await requireSession();
  const history = await listAssessments(session);
  const avg =
    history.length > 0
      ? Math.round(
          (history.reduce((acc, h) => acc + h.score / h.totalQuestions, 0) / history.length) * 100,
        )
      : null;

  return (
    <>
      <PageHeader
        title="Assessments"
        description="Knowledge checks on the learning material. Answers are graded server-side — the browser never sees the answer key — and every attempt is saved to your history."
      />

      {avg !== null ? (
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <StatCard title="Attempts" value={history.length} />
          <StatCard title="Average score" value={`${avg}%`} />
          <StatCard title="Latest attempt" value={`${history[0].score}/${history[0].totalQuestions}`} hint={history[0].assessmentType} />
        </div>
      ) : null}

      <Tabs defaultValue={AVAILABLE_BANKS[0].id}>
        <TabsList className="flex-wrap">
          {AVAILABLE_BANKS.map((b) => (
            <TabsTrigger key={b.id} value={b.id}>{b.title}</TabsTrigger>
          ))}
        </TabsList>
        {AVAILABLE_BANKS.map((b) => {
          const bank = QUESTION_BANKS.find((qb) => qb.id === b.id)!;
          return (
            <TabsContent key={b.id} value={b.id} className="mt-6">
              <AssessmentRunner
                bankId={bank.id}
                title={bank.title}
                questions={bank.questions.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options }))}
                passMark={bank.passMark}
              />
            </TabsContent>
          );
        })}
      </Tabs>

      <Card className="mt-10">
        <CardHeader>
          <CardTitle className="text-base">Attempt history</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">No attempts yet — start with the beginner bank.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Result</TableHead>
                  <TableHead>Completed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell>{h.assessmentType}</TableCell>
                    <TableCell>{h.score}/{h.totalQuestions}</TableCell>
                    <TableCell>
                      <Badge variant={h.score / h.totalQuestions >= 0.7 ? "default" : "destructive"}>
                        {h.score / h.totalQuestions >= 0.7 ? "Passed" : "Not passed"}
                      </Badge>
                    </TableCell>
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
