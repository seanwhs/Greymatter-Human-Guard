/**
 * Server-side authentication and authorization guards.
 *
 * Every protected server path (pages, server actions, route handlers) MUST go
 * through these helpers. Hiding UI is never treated as access control.
 *
 * Behaviour when Clerk is not configured: functions fail closed.
 * - `getOptionalSession` returns null (pages render a configuration notice).
 * - `requireAuthContext` throws before any database access occurs.
 */
import "server-only";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { isClerkConfigured } from "@/lib/config-flags";
import { getDb } from "@/lib/db";
import {
  auditLogs,
  organizationMembers,
  organizations,
  users,
} from "@/lib/db/schema";

export class AuthConfigError extends Error {
  constructor() {
    super(
      "Authentication is not configured: set NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and " +
        "CLERK_SECRET_KEY. See docs/guides/Deployment-Guide.docx (Clerk).",
    );
    this.name = "AuthConfigError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have access to this resource.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export interface SessionUser {
  clerkUserId: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  dbUserId: string;
  organizationId: string | null; // DB uuid
  clerkOrganizationId: string | null;
  orgRole: string | null;
}

/** Returns the signed-in session info, or null when unauthenticated / unconfigured. */
export async function getOptionalSession(): Promise<SessionUser | null> {
  if (!isClerkConfigured()) return null;
  const { userId, orgId, orgRole } = await auth();
  if (!userId) return null;
  return buildSessionUser(userId, orgId ?? null, orgRole ?? null);
}

/** Same as getOptionalSession but redirects to sign-in when absent. */
export async function requireSession(): Promise<SessionUser> {
  if (!isClerkConfigured()) throw new AuthConfigError();
  const { userId, orgId, orgRole } = await auth();
  if (!userId) redirect("/sign-in");
  return buildSessionUser(userId, orgId ?? null, orgRole ?? null);
}

async function buildSessionUser(
  clerkUserId: string,
  clerkOrgId: string | null,
  orgRole: string | null,
): Promise<SessionUser> {
  const db = getDb();
  const cu = await currentUser();
  const email = cu?.primaryEmailAddress?.emailAddress ?? null;
  const displayName =
    cu?.fullName ?? cu?.username ?? cu?.primaryEmailAddress?.emailAddress ?? null;
  const avatarUrl = cu?.imageUrl ?? null;

  const [row] = await db
    .insert(users)
    .values({ clerkUserId, email, displayName, avatarUrl })
    .onConflictDoUpdate({
      target: users.clerkUserId,
      set: { email, displayName, avatarUrl, updatedAt: new Date() },
    })
    .returning({ id: users.id });

  let dbOrgId: string | null = null;
  if (clerkOrgId) {
    const [org] = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.clerkOrganizationId, clerkOrgId))
      .limit(1);
    dbOrgId = org?.id ?? null;
    if (dbOrgId) {
      // Mirror the Clerk-verified membership for analytics queries.
      const role = orgRole ?? "org:member";
      await db
        .insert(organizationMembers)
        .values({ organizationId: dbOrgId, userId: row.id, role })
        .onConflictDoNothing();
    }
  }

  return {
    clerkUserId,
    email,
    displayName,
    avatarUrl,
    dbUserId: row.id,
    organizationId: dbOrgId,
    clerkOrganizationId: clerkOrgId,
    orgRole: orgRole ?? null,
  };
}

/**
 * Organization-level authorization.
 *
 * Clerk is the source of truth for membership: the active organization from the
 * session must equal the requested organization. The local mirror table is used
 * for analytics joins only, never as the authorization decision.
 */
export async function assertOrganizationAccess(requestedClerkOrgId: string): Promise<SessionUser> {
  const session = await requireSession();
  if (!session.clerkOrganizationId || session.clerkOrganizationId !== requestedClerkOrgId) {
    throw new ForbiddenError();
  }
  return session;
}

/** Scoped audit logging — best effort, never blocks the user operation. */
export async function recordAudit(entry: {
  session: SessionUser | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const db = getDb();
    await db.insert(auditLogs).values({
      userId: entry.session?.dbUserId ?? null,
      organizationId: entry.session?.organizationId ?? null,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId ?? null,
      metadata: entry.metadata ?? null,
    });
  } catch {
    // Audit logging must not break the primary operation.
  }
}

/** Member list for an organization (Clerk-verified caller required). */
export async function listOrganizationMembers(clerkOrgId: string) {
  const db = getDb();
  return db
    .select({
      userId: users.id,
      displayName: users.displayName,
      email: users.email,
      avatarUrl: users.avatarUrl,
      role: organizationMembers.role,
      joinedAt: organizationMembers.joinedAt,
    })
    .from(organizationMembers)
    .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
    .innerJoin(users, eq(organizationMembers.userId, users.id))
    .where(and(eq(organizations.clerkOrganizationId, clerkOrgId)));
}
