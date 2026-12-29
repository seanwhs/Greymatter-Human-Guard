import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireSession } from "@/lib/auth/guards";
import { getProgressMap } from "@/features/learn/service";
import { getModule } from "@/content/modules";
import { EVIDENCE_LIBRARY } from "@/content/evidence";
import { ModuleProgressButton } from "@/components/learn/module-progress";

export const dynamic = "force-dynamic";

export default async function ModulePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;
  const module = getModule(id);
  if (!module) notFound();

  const progress = await getProgressMap(session);
  const done = (progress.get(module.id) ?? 0) >= 100;

  return (
    <>
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
          <Link href="/learn"><ArrowLeft className="size-4" /> Learning pathway</Link>
        </Button>
        <PageHeader title={module.title} description={module.summary}>
          <ModuleProgressButton moduleId={module.id} done={done} />
        </PageHeader>
      </div>

      <div className="space-y-6">
        {module.sections.map((s, i) => (
          <Card key={i}>
            <CardHeader>
              <CardTitle className="text-base">
                <span className="mr-2 text-muted-foreground">{i + 1}.</span>
                {s.heading}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {s.body.map((p, j) => (
                <p
                  key={j}
                  className="leading-7 text-foreground/90 [&_strong]:font-semibold"
                  dangerouslySetInnerHTML={{ __html: renderInline(p) }}
                />
              ))}
              {s.keyPoint ? (
                <Alert>
                  <AlertTitle>Key point</AlertTitle>
                  <AlertDescription>{s.keyPoint}</AlertDescription>
                </Alert>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-8">
        <h2 className="mb-3 font-semibold">References</h2>
        <ul className="space-y-2 text-sm text-muted-foreground">
          {module.references.map((r) => {
            const item = EVIDENCE_LIBRARY.find((e) => e.id === r);
            return item ? (
              <li key={r}>
                {item.authors} ({item.year}). <span className="text-foreground">{item.title}</span>. {item.venue}.
              </li>
            ) : (
              <li key={r}>{r}</li>
            );
          })}
        </ul>
        <Badge variant="outline" className="mt-4">{module.level}</Badge>
      </div>
    </>
  );
}

/** Minimal inline formatter for **bold** — content files use it sparingly. */
function renderInline(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}
