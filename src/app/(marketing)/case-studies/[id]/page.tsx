import Link from "next/link";
import { notFound } from "next/navigation";
import { getCaseFile } from "@/content/case-files";
import { getEvidenceItem } from "@/content/evidence";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const file = getCaseFile(id);
  if (!file) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <div className="flex items-center gap-2">
        <Badge variant="outline">{file.domain}</Badge>
        <Badge variant="outline">{file.severity} impact</Badge>
      </div>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">{file.title}</h1>
      <p className="mt-4 text-muted-foreground">{file.summary}</p>
      <Separator className="my-8" />
      <div className="space-y-4">
        {file.narrative.map((p, i) => (
          <p key={i} className="leading-7">{p}</p>
        ))}
      </div>
      <h2 className="mt-10 font-semibold">What the records establish</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
        {file.establishedFacts.map((f, i) => <li key={i}>{f}</li>)}
      </ul>
      <h2 className="mt-10 font-semibold">Oversight lessons</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
        {file.lessons.map((l, i) => <li key={i}>{l}</li>)}
      </ul>
      <h2 className="mt-10 font-semibold">References</h2>
      <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
        {file.references.map((r) => {
          const item = getEvidenceItem(r);
          return (
            <li key={r}>
              {item ? `${item.authors} (${item.year}). ${item.title}. ${item.venue}.` : r}
            </li>
          );
        })}
      </ul>
      <div className="mt-10 flex gap-3">
        <Button asChild variant="outline">
          <Link href="/case-studies">All case files</Link>
        </Button>
        <Button asChild>
          <Link href="/sign-up">Start learning</Link>
        </Button>
      </div>
    </div>
  );
}
