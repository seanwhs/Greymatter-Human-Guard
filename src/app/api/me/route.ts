import { getOptionalSession } from "@/lib/auth/guards";
import { routeError, json } from "@/lib/api/respond";

export async function GET() {
  try {
    const session = await getOptionalSession();
    if (!session) return json({ authenticated: false }, 200);
    return json({
      authenticated: true,
      userId: session.dbUserId,
      displayName: session.displayName,
      email: session.email,
      organization: session.clerkOrganizationId ? { role: session.orgRole } : null,
    });
  } catch (error) {
    return routeError(error);
  }
}
