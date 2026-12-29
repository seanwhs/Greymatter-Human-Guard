import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { RiskBadge } from "@/components/shared/risk-badge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { ClipboardCheck } from "lucide-react";
import { requireSession } from "@/lib/auth/guards";
import { listDecisions } from "@/features/decisions/service";
import { DECISION_CATEGORIES, DECISION_IMPACTS, HUMAN_DECISIONS, decisionListQuerySchema } from "@/lib/validation/schemas";

export const metadata = { title: "Decision history" };
export const dynamic = "force-dynamic";

export default async function DecisionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const sp = await searchParams;
  const parsed = decisionListQuerySchema.safeParse({
    q: typeof sp.q === "string" ? sp.q : undefined,
    category: typeof sp.category === "string" ? sp.category : undefined,
    impact: typeof sp.impact === "string" ? sp.impact : undefined,
    decision: typeof sp.decision === "string" ? sp.decision : undefined,
    page: sp.page ?? 1,
  });
  const query = parsed.success ? parsed.data : { page: 1 };
  const { rows, total, page, pageSize } = await listDecisions(session, query);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <PageHeader
        title="Decision history"
        description="Every recorded verification of an AI-assisted decision. Ownership is enforced server-side: this list is yours alone."
      >
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <a href="/api/decisions/export" download>Export CSV</a>
          </Button>
          <Button asChild>
            <Link href="/decisions/new">New verification</Link>
          </Button>
        </div>
      </PageHeader>

      <form className="mb-6 flex flex-wrap items-end gap-3" action="/decisions" method="get">
        <div className="min-w-48 flex-1">
          <label className="mb-1.5 block text-xs font-medium text-muted-foreground" htmlFor="q">Search</label>
          <input
            id="q"
            name="q"
            defaultValue={typeof sp.q === "string" ? sp.q : ""}
            placeholder="Search titles…"
            className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted-foreground" htmlFor="cat">Category</label>
          <select id="cat" name="category" defaultValue={typeof sp.category === "string" ? sp.category : ""} className="h-9 rounded-md border bg-transparent px-2 text-sm">
            <option value="">All</option>
            {DECISION_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted-foreground" htmlFor="imp">Impact</label>
          <select id="imp" name="impact" defaultValue={typeof sp.impact === "string" ? sp.impact : ""} className="h-9 rounded-md border bg-transparent px-2 text-sm">
            <option value="">All</option>
            {DECISION_IMPACTS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted-foreground" htmlFor="dec">Your decision</label>
          <select id="dec" name="decision" defaultValue={typeof sp.decision === "string" ? sp.decision : ""} className="h-9 rounded-md border bg-transparent px-2 text-sm">
            <option value="">All</option>
            {HUMAN_DECISIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <Button type="submit" variant="outline" size="sm">Apply</Button>
      </form>

      {rows.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia><ClipboardCheck aria-hidden /></EmptyMedia>
            <EmptyTitle>No decisions recorded yet</EmptyTitle>
            <EmptyDescription>
              Use the Decision Verification assistant the next time an AI recommendation matters.
            </EmptyDescription>
          </EmptyHeader>
          <Button asChild variant="outline" size="sm">
            <Link href="/decisions/new">Record your first decision</Link>
          </Button>
        </Empty>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Decision</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Impact</TableHead>
                <TableHead>Your decision</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead>Risk</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Link className="font-medium underline-offset-4 hover:underline" href={`/decisions/${r.id}`}>
                      {r.decisionTitle}
                    </Link>
                  </TableCell>
                  <TableCell>{r.decisionDate.toISOString().slice(0, 10)}</TableCell>
                  <TableCell className="capitalize">{r.decisionCategory}</TableCell>
                  <TableCell className="capitalize">{r.decisionImpact}</TableCell>
                  <TableCell className="capitalize">{r.humanDecision}</TableCell>
                  <TableCell><Badge variant="outline">{r.verificationStatus.replace(/_/g, " ")}</Badge></TableCell>
                  <TableCell><RiskBadge level={r.riskLevel} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {totalPages > 1 ? (
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>Page {page} of {totalPages} · {total} decisions</span>
          <div className="flex gap-2">
            {page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`/decisions?page=${page - 1}`}>Previous</Link>
              </Button>
            ) : null}
            {page < totalPages ? (
              <Button asChild variant="outline" size="sm">
                <Link href={`/decisions?page=${page + 1}`}>Next</Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
