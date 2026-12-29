import { PageHeaderHero } from "@/components/site/page-hero";
import { EVIDENCE_LIBRARY } from "@/content/evidence";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Research & evidence" };

export default function ResearchPage() {
  return (
    <>
      <PageHeaderHero
        eyebrow="Research & evidence"
        title="The platform stands on published research"
        lede="Every educational claim and every indicator traces back to published human-factors literature or official reports. These are the real sources — the in-app Evidence Library includes notes on how each one is used."
      />
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-14">
        {EVIDENCE_LIBRARY.map((e) => (
          <div key={e.id} className="rounded-xl border p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{e.type}</Badge>
              <span className="text-sm text-muted-foreground">{e.year}</span>
            </div>
            <h2 className="mt-3 font-semibold leading-snug">{e.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {e.authors} · {e.venue}
            </p>
            <p className="mt-3 text-sm">{e.summary}</p>
            {e.locator ? (
              <p className="mt-3 text-sm">
                <a
                  className="text-primary underline underline-offset-4"
                  href={e.locator}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  Source
                </a>
              </p>
            ) : null}
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Bibliographic details are stated only where we can verify them; where page numbers or
          other details were not verifiable they are omitted rather than guessed.
        </p>
      </div>
    </>
  );
}
