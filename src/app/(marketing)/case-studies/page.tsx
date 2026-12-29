import Link from "next/link";
import { PageHeaderHero } from "@/components/site/page-hero";
import { CASE_FILES } from "@/content/case-files";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Case studies" };

export default function CaseStudiesPage() {
  return (
    <>
      <PageHeaderHero
        eyebrow="Case studies"
        title="Documented incidents, honestly described"
        lede="These are real, publicly documented cases. Descriptions stay within what the official records establish."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-2">
        {CASE_FILES.map((c) => (
          <Link
            key={c.id}
            href={`/case-studies/${c.id}`}
            className="rounded-xl border p-6 transition-shadow hover:shadow-md"
          >
            <div className="flex items-center gap-2">
              <Badge variant="outline">{c.domain}</Badge>
              <Badge variant="outline">{c.severity} impact</Badge>
            </div>
            <h2 className="mt-3 font-semibold leading-snug">{c.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{c.summary}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
