import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { requireSession } from "@/lib/auth/guards";
import { getProgressMap } from "@/features/learn/service";
import { MODULES } from "@/content/modules";

export const metadata = { title: "Learn" };
export const dynamic = "force-dynamic";

const LEVELS = [
  { key: "beginner", label: "Beginner", blurb: "Core concepts: what automation bias is, calibrated trust, the verification habit." },
  { key: "intermediate", label: "Intermediate", blurb: "Omission errors, Bayesian updating, and the evidence behind the practices." },
  { key: "advanced", label: "Advanced", blurb: "Designing organizational oversight processes and keeping critical thinking alive." },
] as const;

export default async function LearnPage() {
  const session = await requireSession();
  const progress = await getProgressMap(session);

  return (
    <>
      <PageHeader
        title="Learning pathway"
        description="Structured modules grounded in published human-factors research. Progress is saved to your account as you complete sections."
      />
      <div className="space-y-10">
        {LEVELS.map((level) => {
          const mods = MODULES.filter((m) => m.level === level.key);
          return (
            <section key={level.key}>
              <div className="mb-4">
                <h2 className="text-lg font-semibold">{level.label}</h2>
                <p className="text-sm text-muted-foreground">{level.blurb}</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {mods.map((m) => {
                  const pct = progress.get(m.id) ?? 0;
                  return (
                    <Link key={m.id} href={`/learn/${m.id}`} className="group">
                      <Card className="h-full transition-shadow group-hover:shadow-md">
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <Badge variant="outline">{m.minutes} min</Badge>
                            {pct >= 100 ? <Badge className="bg-emerald-600">Completed</Badge> : pct > 0 ? <Badge variant="outline">In progress</Badge> : null}
                          </div>
                          <CardTitle className="text-base leading-snug">{m.title}</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <p className="text-sm text-muted-foreground">{m.summary}</p>
                          <Progress value={pct} />
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
