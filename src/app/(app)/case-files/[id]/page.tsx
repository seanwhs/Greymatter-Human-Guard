import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCaseFile } from "@/content/case-files";
import { EVIDENCE_LIBRARY } from "@/content/evidence";

export default async function CaseFileDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const file = getCaseFile(id);
  if (!file) notFound();

  return (
    <>
      <div>
        <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
          <Link href="/case-files"><ArrowLeft className="size-4" /> Case Files</Link>
        </Button>
        <PageHeader title={file.title} description={file.summary} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>What happened</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm leading-7">
              {file.narrative.map((p, i) => <p key={i}>{p}</p>)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>What the records establish</CardTitle></CardHeader>
            <CardContent>
              <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                {file.establishedFacts.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Oversight lessons</CardTitle></CardHeader>
            <CardContent>
              <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                {file.lessons.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>References</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              {file.references.map((r) => {
                const item = EVIDENCE_LIBRARY.find((e) => e.id === r);
                return item ? (
                  <div key={r}>
                    <p className="text-foreground">{item.authors} ({item.year}).</p>
                    <p>{item.title}. {item.venue}.</p>
                    {item.locator ? (
                      <a className="text-xs text-primary underline underline-offset-4" href={item.locator} target="_blank" rel="noreferrer noopener">Source</a>
                    ) : null}
                  </div>
                ) : (
                  <p key={r}>{r}</p>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
