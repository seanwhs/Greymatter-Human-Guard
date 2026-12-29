import { requireSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";

/** Returns the caller's active organization context (Clerk-verified). */
export async function GET() {
  try {
    const session = await requireSession();
    return json({
      clerkOrganizationId: session.clerkOrganizationId,
      role: session.orgRole,
      hasActiveOrganization: Boolean(session.clerkOrganizationId),
    });
  } catch (error) {
    return routeError(error);
  }
}
