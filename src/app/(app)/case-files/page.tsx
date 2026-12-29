import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { CASE_FILES } from "@/content/case-files";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Case Files" };

export default function CaseFilesPage() {
  return (
    <>
      <PageHeader
        title="Case Files"
        description="Documented incidents where automation reliance played a role. Descriptions stay within what official records establish; references point to the original documents."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {CASE_FILES.map((c) => (
          <Link key={c.id} href={`/case-files/${c.id}`} className="group">
            <Card className="h-full transition-shadow group-hover:shadow-md">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{c.domain}</Badge>
                  <Badge variant="outline">{c.severity} impact</Badge>
                </div>
                <CardTitle className="text-base leading-snug">{c.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{c.summary}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
