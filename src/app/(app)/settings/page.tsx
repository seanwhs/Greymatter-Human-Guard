import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { requireSession } from "@/lib/auth/guards";
import { isClerkConfigured } from "@/lib/config-flags";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await requireSession();

  return (
    <>
      <PageHeader
        title="Settings"
        description="Data portability and account controls. Deletion and export workflows are documented; email delivery and payment settings are roadmap items."
      />
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Your data</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Export every decision record you own as CSV (including verification status and
              reasoning). The export is generated from your own rows only.
            </p>
            <Button asChild variant="outline">
              <a href="/api/decisions/export" download>Export my decisions (CSV)</a>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Account deletion</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Delete your Clerk account via the account menu → Settings → Delete account. On
              deletion, this application&rsquo;s database rows that reference your user id are
              removed by cascade rules on the next access sync (or by running the documented
              retention job). Audit rows are retained in anonymized form for security review —
              see the Data Architecture document for retention windows.
            </p>
            <Separator />
            <p className="text-xs">
              Environment status: authentication{" "}
              {isClerkConfigured() ? "configured" : "not configured"}.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Preferences</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            <p>
              Theme and interface preferences are a roadmap item (see Release Notes). Current
              build follows your system light/dark preference automatically.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
