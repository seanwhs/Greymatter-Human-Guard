import { PageHeader } from "@/components/shared/page-header";
import { EVIDENCE_LIBRARY } from "@/content/evidence";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Evidence Library" };

export default function EvidencePage() {
  return (
    <>
      <PageHeader
        title="Evidence Library"
        description="The research this platform is built on. Summaries describe only what each source establishes; bibliographic details are stated only where verifiable."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {EVIDENCE_LIBRARY.map((e) => (
          <Card key={e.id} className="h-full">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{e.type}</Badge>
                <span className="text-sm text-muted-foreground">{e.year}</span>
              </div>
              <CardTitle className="text-base leading-snug">{e.title}</CardTitle>
              <p className="text-sm text-muted-foreground">{e.authors} · {e.venue}</p>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">{e.summary}</p>
              <p>
                <span className="font-medium text-foreground">Used here for:</span>{" "}
                <span className="text-muted-foreground">{e.relevance}</span>
              </p>
              {e.locator ? (
                <a className="inline-block text-primary underline underline-offset-4" href={e.locator} target="_blank" rel="noreferrer noopener">
                  Source
                </a>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
