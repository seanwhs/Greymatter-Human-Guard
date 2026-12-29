import { requireSession, assertOrganizationAccess, listOrganizationMembers } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";

/** Member list for a Clerk organization. Caller membership verified server-side. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await requireSession();
    if (!session.clerkOrganizationId || session.clerkOrganizationId !== id) {
      return json({ error: "forbidden" }, 403);
    }
    await assertOrganizationAccess(id);
    return json({ members: await listOrganizationMembers(id) });
  } catch (error) {
    return routeError(error);
  }
}
