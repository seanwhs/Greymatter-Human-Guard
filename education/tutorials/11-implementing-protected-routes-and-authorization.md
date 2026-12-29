> ✅ Verified against the implementation (v0.1.0).

# Tutorial 11 — Implementing Protected Routes and Authorization

## 1. Where we are in the series

Tutorial 10 made sign-in work: Clerk issues verified sessions and the guards
sync users into PostgreSQL. This part is about what those sessions *gate*. The
application has three defense layers — an edge proxy that redirects
unauthenticated traffic, a layout that renders configuration notices instead of
data, and per-request server guards that every page, server action and route
handler must call. We walk all three, then trace one request end to end.

Next part: [12-building-the-main-dashboard.md](./12-building-the-main-dashboard.md) —
the first protected page and its analytics service.

## 2. Learning objectives

By the end of this tutorial you will be able to:

1. Explain the Next.js 16 `proxy.ts` convention and how `clerkMiddleware` +
   `auth.protect()` redirect unauthenticated requests.
2. Name the twelve protected path prefixes and describe the proxy `matcher`
   config.
3. Use `getOptionalSession`, `requireSession` and `assertOrganizationAccess`
   from `src/lib/auth/guards.ts` in the right situation.
4. Describe the fail-closed contract: what each layer does when Clerk or the
   database is not configured.
5. Explain why ownership checks live in services (and why hiding UI is never
   access control).

## 3. Prerequisites

- Tutorial 10 completed and a signed-in account available.
- Files quoted below: `src/proxy.ts`, `src/app/(app)/layout.tsx`,
  `src/lib/auth/guards.ts`, `src/app/api/decisions/route.ts`,
  `src/features/decisions/service.ts`.

## 4. Concepts in plain English

**Three layers, one rule.** Each layer fails closed independently:

1. **The proxy** (`src/proxy.ts`) runs before routing. If Clerk is configured
   and the request hits a protected path without a session, the user is
   redirected to `/sign-in`. This is convenience — a fast, friendly bounce.
2. **The authenticated layout** (`src/app/(app)/layout.tsx`) re-checks on the
   server and renders configuration notices when services are unconfigured.
3. **The guards** (`src/lib/auth/guards.ts`) are the authority. Every server
   path calls `requireSession()` before touching the database, and services add
   ownership filters to their queries. The file's header says it plainly:
   *Hiding UI is never treated as access control.*

**Why layers at all?** The proxy can be bypassed by misconfigured matchers or
direct internal calls; a layout does not run for API routes; guards alone would
give unauthenticated users redirect errors instead of a sign-in page. Defense in
depth here is cheap and each layer has a distinct job.

**Fail closed, twice over.** Without Clerk keys the proxy is a pass-through —
authentication is *absent*, not bypassed — but `getOptionalSession` returns null
and `requireSession` throws `AuthConfigError` before any database access. Without
`DATABASE_URL`, `getDb()` throws the descriptive error from Tutorial 08. In both
cases the user sees a notice, never partial data.

**Organization authorization.** Clerk is the source of truth: the active
organization from the session must equal the requested one. The
`organization_members` mirror from Tutorial 10 is for analytics joins only.

## 5. Step-by-step instructions

### Step 1 — Read the proxy

`src/proxy.ts` is short; read it in full. The essential pieces:

```ts
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const clerkKeysPresent = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
);

const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/learn(.*)",
  "/case-files(.*)",
  "/evidence(.*)",
  "/calibration(.*)",
  "/decisions(.*)",
  "/assessments(.*)",
  "/training(.*)",
  "/analytics(.*)",
  "/organization(.*)",
  "/profile(.*)",
  "/settings(.*)",
]);

const clerkProxy = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});
```

and the two exports at the bottom of the file:

```ts
export default function proxy(request: NextRequest) {
  if (!clerkKeysPresent) {
    // Fail closed: without identity configuration the request proceeds but
    // every server-side guard rejects access to user data.
    return NextResponse.next();
  }
  return clerkProxy(request, {} as never);
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
```

Note the `matcher`: the first pattern excludes `_next` internals and every
static asset extension; the second includes `/api/*` so route handlers are
proxied too.

### Step 2 — Observe the redirect behaviour

With Clerk configured (Tutorial 10), sign out, then request a protected page:

```bash
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:3000/decisions
```

You get a redirect to the sign-in flow. The same URL *with* a valid session
cookie renders the page.

### Step 3 — Read the layout checks

`src/app/(app)/layout.tsx` runs for every page in the `(app)` route group:

```tsx
if (!isClerkConfigured()) {
  return <ConfigNotice service="clerk" />;
}
const { auth } = await import("@clerk/nextjs/server");
const { userId } = await auth();
if (!userId) redirect("/sign-in");

if (!isDatabaseConfigured()) {
  return <ConfigNotice service="database" />;
}
```

Order matters: Clerk first (identity is the precondition), then the database
(data is the payload). The comment in the file records the per-page rule:
*Per-page authorization (organization membership, ownership) is enforced by the
services and guards, not by this layout.*

### Step 4 — Call the guards everywhere else

The layout cannot protect server actions or API routes. Those call the guards
directly, as `src/app/api/decisions/route.ts` does:

```ts
export async function GET(request: Request) {
  try {
    const session = await requireSession();
    // ... parse query, call service ...
  } catch (error) {
    return routeError(error);
  }
}
```

The rule from the guards' header comment: *Every protected server path (pages,
server actions, route handlers) MUST go through these helpers.*

### Step 5 — Trace one request end to end

Request `GET /api/decisions` unauthenticated:

1. Proxy: protected prefix `/decisions` matches; no session → redirect to
   sign-in (the handler never runs).
2. If the proxy were absent or misconfigured: `requireSession()` sees no user →
   `redirect("/sign-in")` in a page context, or an error mapped by
   `routeError` in a route handler.
3. If Clerk were entirely unconfigured: `requireSession()` throws
   `AuthConfigError` with a message naming the two missing variables — *before
   any database access occurs*.

Three independent stops; the data layer is reached only by verified sessions.

## 6. Code from the repository

### The guard functions — `src/lib/auth/guards.ts`

```ts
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
```

The two error types give every caller a nameable failure:

```ts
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
```

### Organization-level authorization — `src/lib/auth/guards.ts`

```ts
export async function assertOrganizationAccess(requestedClerkOrgId: string): Promise<SessionUser> {
  const session = await requireSession();
  if (!session.clerkOrganizationId || session.clerkOrganizationId !== requestedClerkOrgId) {
    throw new ForbiddenError();
  }
  return session;
}
```

The comment above it is the design contract: *Clerk is the source of truth for
membership: the active organization from the session must equal the requested
organization. The local mirror table is used for analytics joins only, never as
the authorization decision.*

### Ownership enforced in the service — `src/features/decisions/service.ts`

```ts
export async function updateDecision(
  session: SessionUser,
  id: string,
  input: DecisionUpdateInput,
): Promise<void> {
  const db = getDb();
  const [existing] = await db
    .select({ userId: decisionLogs.userId, checklist: decisionLogs.verificationChecklist })
    .from(decisionLogs)
    .where(eq(decisionLogs.id, id))
    .limit(1);
  if (!existing || existing.userId !== session.dbUserId) {
    throw new Error("Not found");
  }
  // ... apply patch ...
}
```

A decision belonging to someone else is reported as *not found*, not *forbidden*
— the existence of the row is not leaked. Reads use the same pattern via
`getDecision()`, which filters `WHERE id = ? AND user_id = ?`.

### Best-effort audit trail — `src/lib/auth/guards.ts`

```ts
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
    await db.insert(auditLogs).values({ /* ... */ });
  } catch {
    // Audit logging must not break the primary operation.
  }
}
```

## 7. Why key decisions were made

- **`proxy.ts` instead of `middleware.ts`.** Next.js 16 renamed the convention;
  the file header states it: *Route protection for Next.js 16 (the `proxy.ts`
  convention, formerly `middleware.ts`)*. Using the current name keeps the
  project aligned with the framework's direction.
- **Pass-through proxy when unconfigured, not a hard block.** The proxy cannot
  be the only gate anyway; making it inert without keys keeps the whole
  unconfigured story consistent — notices on pages, failures in guards — rather
  than two different failure modes.
- **`createRouteMatcher` for path prefixes.** One list, used by `auth.protect()`,
  covers pages and nested routes (`(.*)` catches `/decisions/abc`). Adding a
  protected section later is a one-line change to a declarative list.
- **Guards throw typed errors.** `AuthConfigError` is handled by name in server
  actions (`userMessage()` in `src/features/decisions/actions.ts` returns its
  message verbatim), so misconfiguration surfaces as an actionable sentence, not
  a generic 500.
- **Ownership filtering inside service queries.** Authorization lives next to
  the SQL it constrains. Any future caller of `listDecisions` or `getDecision`
  gets ownership for free, instead of every page remembering to check.
- **`notFound()` for foreign rows.** Detail pages map a missing-or-foreign row to
  `notFound()`. Same principle as the "Not found" error above: don't leak
  existence.

## 8. Expected result

- Signed-out request to any of the twelve protected prefixes → sign-in redirect.
- Signed-in request → the page renders with your session's data.
- With Clerk unconfigured: protected pages show the clerk notice; direct API
  calls return an error response naming `AuthConfigError`; no database query
  runs.
- With the database unconfigured but Clerk configured: you pass the sign-in
  gate, then see the database notice from the layout.
- A request for another user's decision ID (`/decisions/<their-id>`) renders the
  app's 404, with nothing of theirs in the response.

## 9. Common mistakes

1. **Adding a protected page without adding its prefix.** The sidebar list in
   `src/components/dashboard/app-sidebar.tsx` and the matcher list in
   `src/proxy.ts` must be kept in step. A new route group member that misses the
   matcher still works (the layout and guards protect it), but unauthenticated
   users get bounced late — by `requireSession` — rather than redirected
   smoothly.
2. **Trusting the layout as the authorization boundary.** The layout redirects
   unauthenticated users, but it knows nothing about per-row ownership. That is
   the services' job via `session.dbUserId` filters.
3. **Checking auth in a client component and hiding a button.** Client-side
   checks are UX, not security. Anyone can call the API directly; only the
   server guard matters.
4. **Weakening the proxy matcher while debugging.** Editing the negative-lookahead
   regex to "see all requests" and then shipping it silently disables protection
   for static-looking paths. Revert debug matcher edits before committing.
5. **Confusing `getOptionalSession` and `requireSession`.** Use
   `getOptionalSession` where rendering should degrade politely (public pages
   with optional personalization); use `requireSession` where the page is
   meaningless without a session. Calling the optional one in a protected page
   and proceeding on a null session is exactly the bug the typed API prevents.
6. **Authorizing against the `organization_members` mirror.** Writes to the
   mirror are insert-once from Clerk-verified sessions; stale rows after a
   Clerk-side removal are expected. Decisions compare Clerk organization IDs
   via `assertOrganizationAccess`.

## 10. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Protected page renders for signed-out users but shows a notice | Clerk keys missing — proxy passes through by design | Set both keys (Tutorial 10); confirm with the notice text |
| Infinite redirect between `/dashboard` and `/sign-in` | Session cookie present but Clerk can't verify it (wrong instance keys, clock skew) | Clear cookies; confirm `pk_`/`sk_` come from the same Clerk instance |
| API route returns 404 for a row you know exists | Ownership filter — the row belongs to another user | Verify with the owner's session; this is the intended behaviour, not a bug |
| `AuthConfigError` in server action responses | Keys removed at runtime (restart needed after `.env.local` edits) | Restore keys, restart `next dev` |
| New page 404s unauthenticated users with a raw error instead of sign-in | Route prefix missing from `createRouteMatcher` | Add the prefix to the matcher list in `src/proxy.ts` |
| `redirect("/sign-in")` throws inside a route handler | `requireSession`'s redirect is a page-context mechanism; route handlers get the error via `routeError` | Handle the thrown error in `routeError`; don't call `redirect` yourself in handlers |

## 11. Hands-on exercise

1. Sign out and `curl` three URLs, comparing status codes:
   `/` (public, 200), `/decisions` (redirect to sign-in), and
   `/api/decisions` (proxied — observe the redirect there too).
2. Sign in and repeat. Note the API route now returns JSON
   (`{"rows":[],"total":0,...}`) rather than HTML — the session passed all three
   layers.
3. In `db:studio`, pick a decision ID that is not yours (or invent a UUID) and
   request `/decisions/<that-id>` while signed in. Confirm the 404 and explain,
   referencing `getDecision()`, why the response reveals nothing.
4. Temporarily add `"/api/healthz(.*)"` as a *non-existent* protected prefix in
   the matcher, restart, and confirm the proxy is engaged (a request to it
   bounces to sign-in). Remove it again.
5. Read `recordAudit` call sites in `src/features/decisions/service.ts`
   (`decision.create`, `decision.update`, `decision.export`) and predict the
   `audit_logs` rows after completing Tutorial 13's wizard once.

## 12. Knowledge-check questions

1. Name the three authorization layers, the file each lives in, and the one
   sentence describing each layer's distinct job.
2. What does `requireSession()` do in each of these situations: Clerk
   unconfigured; Clerk configured but signed out; Clerk configured and signed in?
3. Why does `updateDecision` throw `"Not found"` instead of `"Forbidden"` when
   the row belongs to another user?

## 13. Completion checklist

- [ ] You can recite the twelve protected prefixes and find them in
      `src/proxy.ts`.
- [ ] You have observed the signed-out redirect and the signed-in API response.
- [ ] You can state, from the code comments, the fail-closed contract for
      missing Clerk keys and missing `DATABASE_URL`.
- [ ] You know which guard to use where: `getOptionalSession` (optional), 
      `requireSession` (mandatory), `assertOrganizationAccess` (org-scoped).
- [ ] You can find the ownership filters in the decision service and the audit
      trail helper in the guards.
- [ ] You have traced one unauthenticated request through all three layers.

## 14. Official documentation

- Clerk docs: https://clerk.com/docs (`clerkMiddleware`, `createRouteMatcher`,
  `auth.protect`, organizations in sessions)
- Next.js docs: https://nextjs.org/docs (the `proxy.ts` convention, middleware
  matchers, server actions, route handlers)

## 15. Next tutorial

Protection is in place; now the first page inside it.
[12-building-the-main-dashboard.md](./12-building-the-main-dashboard.md) builds
`/dashboard` on `requireSession()` and the analytics service — stat cards,
automation-bias indicators, and learning progress.
