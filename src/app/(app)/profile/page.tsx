import { currentUser } from "@clerk/nextjs/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { requireSession } from "@/lib/auth/guards";

export const metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireSession();
  const cu = await currentUser();

  return (
    <>
      <PageHeader
        title="Profile"
        description="Identity is managed by Clerk. Profile changes (name, photo, email) happen in Clerk's account portal."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Your identity</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-3 gap-2">
              <span className="text-muted-foreground">Name</span>
              <span className="col-span-2 font-medium">{cu?.fullName ?? "—"}</span>
              <span className="text-muted-foreground">Email</span>
              <span className="col-span-2">{cu?.primaryEmailAddress?.emailAddress ?? "—"}</span>
              <span className="text-muted-foreground">Member since</span>
              <span className="col-span-2">{cu ? new Date(cu.createdAt).toISOString().slice(0, 10) : "—"}</span>
            </div>
            {session.clerkOrganizationId ? (
              <p>
                Active organization: <Badge variant="outline">{session.orgRole ?? "member"}</Badge>
              </p>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Manage in Clerk</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Use the account menu (top-right) to update your profile, manage sessions, and
              switch organizations. All identity flows — email verification, password reset,
              two-factor — are handled by Clerk and never touch this application&rsquo;s database.
            </p>
            <p>
              The application stores only a reference to your Clerk user id plus display fields
              (name, email, avatar) used to attribute your own records.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
