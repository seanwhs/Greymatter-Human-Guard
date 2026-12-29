> ✅ Verified against the implementation (v0.1.0).

# Tutorial 10 — Configuring Clerk Authentication

## 1. Where we are in the series

Parts 08–09 built the data layer: a Neon PostgreSQL database whose `users` and
`organizations` tables deliberately store *no credentials* — only
`clerk_user_id` / `clerk_organization_id` links. This part connects the identity
provider those links point at: Clerk. You will configure the keys, mount
`ClerkProvider`, add the sign-in/sign-up routes, and understand the session-sync
code that keeps the database in step with Clerk.

Next part: [11-implementing-protected-routes-and-authorization.md](./11-implementing-protected-routes-and-authorization.md) —
what happens after authentication: route protection and server-side guards.

## 2. Learning objectives

By the end of this tutorial you will be able to:

1. Create a Clerk application, enable organizations, and obtain the publishable
   and secret keys.
2. Configure the three Clerk environment variables from `.env.example` and
   explain which are browser-safe and which are server-only.
3. Trace how the app mounts `ClerkProvider` conditionally and what renders when
   keys are absent (a configuration notice, not a broken page).
4. Describe the sign-in/sign-up route convention
   (`/sign-in/[[...sign-in]]`) and what `forceRedirectUrl` does.
5. Explain how `buildSessionUser()` in `src/lib/auth/guards.ts` upserts the user
   into PostgreSQL and mirrors organization membership on first request.

## 3. Prerequisites

- Parts 01–09 completed, with a working `DATABASE_URL`.
- A free account at [clerk.com](https://clerk.com) (the free tier is sufficient).
- Files quoted below: `.env.example`, `src/app/layout.tsx`,
  `src/app/sign-in/[[...sign-in]]/page.tsx`,
  `src/app/sign-up/[[...sign-up]]/page.tsx`, `src/lib/config-flags.ts`,
  `src/lib/auth/guards.ts`.
- Dependency: `@clerk/nextjs@^7.15.3` (already in `package.json`).

## 4. Concepts in plain English

**Authentication vs authorization.** Clerk answers "who are you?" and, with
organizations, "which team are you acting for?". This application answers "what
may you see?" on its own servers. Tutorial 11 covers that side; this part only
needs Clerk to establish and verify identity.

**Publishable vs secret keys.** `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (starts with
`pk_`) is embedded in the browser bundle — that is safe and intended.
`CLERK_SECRET_KEY` (starts with `sk_`) verifies sessions on the server and must
never leave the server. The `NEXT_PUBLIC_` prefix in Next.js is what makes a
variable browser-visible, so the secret has none.

**Organizations.** Clerk organizations are the source of truth for team
membership. The session carries an active organization ID and role. This app
mirrors that membership into `organization_members` for analytics joins only —
never for authorization decisions.

**Fail-closed configuration.** The application runs — public pages included —
with or without Clerk. Without keys, protected routes render an explicit
configuration notice and every server guard rejects access. There is no demo
mode, no default user, no bypass. The design comment in `src/lib/config-flags.ts`
states the rule: *the application degrades gracefully and never falls back to an
insecure bypass*.

**Just-in-time sync.** There is no webhook required to have users in the
database. The first request after sign-in upserts the user row (and org
membership) from the verified session. A `CLERK_WEBHOOK_SECRET` remains an
optional server-only variable for retention workflows such as `user.deleted`.

## 5. Step-by-step instructions

### Step 1 — Create the Clerk application

1. Sign in at dashboard.clerk.com and choose **Create application**.
2. Pick the sign-in options you want (email is the simplest); the components in
   this repo render whatever you configure.
3. After creation, open **API keys** and copy:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (`pk_...`)
   - `CLERK_SECRET_KEY` (`sk_...`)
4. In **Configure → Organizations**, enable organizations. The app reads
   `orgId`/`orgRole` from the session (`guards.ts`) and displays organization
   analytics; without organizations enabled those stay null and the
   organization feature is simply unavailable.

### Step 2 — Configure the environment

```bash
cp .env.example .env.local
```

Fill the Clerk section of `.env.local`:

```dotenv
# Public (browser-safe). From Clerk Dashboard → API keys.
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...

# SERVER-ONLY. Never expose to the browser or commit to git.
CLERK_SECRET_KEY=sk_test_...

# Optional SERVER-ONLY. Required only if you configure Clerk webhooks
# (e.g. user.deleted for retention workflows).
CLERK_WEBHOOK_SECRET=
```

Restart the dev server — environment variables are read at process start:

```bash
npm run dev
```

### Step 3 — Verify the pieces

- Visit `http://localhost:3000`. Public pages work exactly as before.
- Visit `http://localhost:3000/sign-in` — the Clerk `<SignIn />` component
  renders (full-page, centered) instead of the configuration notice.
- Create an account. You are redirected to `/dashboard`
  (`forceRedirectUrl="/dashboard"`).
- Check the database: `npm run db:studio` should now show a `users` row with
  your `clerk_user_id`, email and display name — created on your first
  authenticated request, with no extra code from you.

## 6. Code from the repository

### Conditional provider — `src/app/layout.tsx` (excerpt)

```tsx
// Clerk is mounted only when keys are present. Without them the app still
// serves public pages; protected areas render configuration notices and
// all server guards fail closed.
const clerkReady = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
);

const content = clerkReady ? <ClerkProvider>{children}</ClerkProvider> : <>{children}</>;
```

Both keys must be present. A publishable key alone would render Clerk UI that
cannot verify sessions server-side — worse than rendering the notice.

### The sign-in route — `src/app/sign-in/[[...sign-in]]/page.tsx`

```tsx
import { SignIn } from "@clerk/nextjs";
import { ConfigNotice } from "@/components/shared/config-notice";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return <ConfigNotice service="clerk" />;
  }
  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <SignIn signUpUrl="/sign-up" forceRedirectUrl="/dashboard" />
    </div>
  );
}
```

The catch-all segment `[[...sign-in]]` handles every Clerk sub-route
(factor-one verification, SSO callbacks, profile completion) under one page.
`signUpUrl` cross-links the two components; `forceRedirectUrl` sends
successfully authenticated users to `/dashboard`. The sign-up page at
`src/app/sign-up/[[...sign-up]]/page.tsx` is the mirror image with
`<SignUp signInUrl="/sign-in" ... />`.

### The feature flag — `src/lib/config-flags.ts` (excerpt)

```ts
import "server-only";

export function isClerkConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
  );
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
```

Every server-side guard asks this helper rather than reading `process.env`
directly, so the definition of "configured" exists in exactly one place.

### Session-to-database sync — `src/lib/auth/guards.ts` (excerpt)

```ts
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
  // ... returns a SessionUser with dbUserId, organizationId, orgRole ...
}
```

Two upserts: the user (refreshing profile fields each session) and the
membership (insert-once). The organization row itself is created elsewhere in
the app when an organization context is first stored; until then `organizationId`
is null and organization-scoped features show aggregate-empty state.

## 7. Why key decisions were made

- **No credentials in PostgreSQL.** The database stores an external identity
  link. Password resets, MFA, sessions and breach response live in Clerk; the
  app's attack surface shrinks accordingly.
- **Just-in-time sync instead of webhooks.** Webhooks can miss events; a session
  derived from a verified JWT cannot create a user that does not exist. The
  upsert on every guarded request keeps profile data fresh with zero
  infrastructure. The `organization_members` mirror uses
  `onConflictDoNothing` because Clerk is the authority — re-adding membership
  would paper over real revocations.
- **Conditional `ClerkProvider`, not hardcoded.** This keeps the repository
  runnable by contributors without Clerk accounts (public pages, tutorials,
  static analysis) while making the unconfigured state *visible* (a notice) and
  *safe* (guards reject).
- **Full-page centered `<SignIn />` at fixed routes.** Clerk's proxy/protection
  layer needs canonical sign-in URLs to redirect unauthenticated users to; the
  catch-all route is the documented, conventional layout.
- **`forceRedirectUrl="/dashboard"`** gives every new user the same first
  destination, where Tutorial 12's dashboard renders.

## 8. Expected result

- With keys set: `/sign-in` and `/sign-up` render Clerk components; signing up
  redirects to `/dashboard`; a `users` row appears in Neon matching your Clerk
  account; signing in again updates `updated_at` on that row.
- Without keys: `/sign-in` shows the clerk configuration notice; `/dashboard`
  shows the notice (the layout checks `isClerkConfigured()` first); no Clerk
  scripts load on public pages.
- Nothing in `.env.local` ever appears in a client bundle except the
  `NEXT_PUBLIC_`-prefixed publishable key.

## 9. Common mistakes

1. **Setting only one of the two keys.** The publishable key renders UI, but
   `isClerkConfigured()` requires both, so the app still shows the notice and
   guards still throw. Check both variables when "Clerk isn't working".
2. **Committing the secret key.** `.env.local` is ignored; `.env.example` is the
   template. A leaked `sk_` key must be rotated in the Clerk dashboard
   immediately.
3. **Forgetting to restart `next dev`.** Environment variables are read at
   startup. Adding keys while the server runs changes nothing until restart.
4. **Assuming the `users` row exists before first sign-in.** There is no
   registration hook that writes to Neon. The row appears on the first
   authenticated request through the guards; a row queried before that simply
   does not exist.
5. **Treating the `organization_members` mirror as authorization.** It is written
   from Clerk-verified sessions but never consulted for access decisions —
   `assertOrganizationAccess` compares Clerk organization IDs (Tutorial 11).
   Writing to the mirror to *grant* access is a security bug.
6. **Using a production (`pk_live_`/`sk_live_`) instance for local development
   and vice versa.** Keys are instance-bound; a `pk_test_` publishable key with
   a `sk_live_` secret fails configuration checks or requests outright.

## 10. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Configuration notice on `/sign-in` despite keys set | `next dev` not restarted after editing `.env.local`, or keys in the wrong file | Restart the server; confirm keys are in `.env.local` at the repo root |
| `Clerk: ... publishableKey ...` error at runtime | Publishable key set but secret missing (or vice versa) | Both `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` must be set |
| Redirect after sign-in goes nowhere | Active organization/component config in Clerk, or a stale session cookie | Clear the dev cookie; check `forceRedirectUrl="/dashboard"` is intact |
| `users` table empty after sign-in | `DATABASE_URL` missing — the layout shows the database notice instead of reaching sync code | Complete Tutorial 08 first; both flags are checked in order (Clerk, then database) |
| Organization features show null org | Organizations disabled in the Clerk application, or none selected as active | Enable organizations in Clerk; select the organization in the user menu |
| Webhook events not arriving | `CLERK_WEBHOOK_SECRET` unset or handler not deployed | The app works fully without webhooks; set the secret only when you add a handler |

## 11. Hands-on exercise

1. Complete the configuration and sign up through `/sign-up`.
2. In `npm run db:studio`, open the `users` table and find your row. Note that
   `clerk_user_id` starts with `user_` — that is the external link.
3. Create an organization inside Clerk (via the user menu's organization
   switcher or the Clerk dashboard), then reload `/dashboard`.
4. Sign out via the `UserButton` in the app header, sign back in, and confirm in
   `organization_members` that your membership row appeared with role
   `org:admin` (the creator's default).
5. Finally, comment out `CLERK_SECRET_KEY` in `.env.local`, restart, and walk the
   fail-closed path: `/sign-in` shows the notice and `/dashboard` refuses —
   nothing leaks. Restore the key afterwards.

## 12. Knowledge-check questions

1. Which of the three Clerk environment variables are safe for the browser, and
   what Next.js mechanism makes the difference?
2. What exactly does `buildSessionUser()` write to the database, and under what
   two conflict behaviours (`onConflictDoUpdate` vs `onConflictDoNothing`)?
3. Why is the database `users` table created lazily on first request instead of
   at sign-up time, and what does that imply for rows you query manually?

## 13. Completion checklist

- [ ] Clerk application created; organizations enabled.
- [ ] `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` set in
      `.env.local`; `CLERK_WEBHOOK_SECRET` understood as optional.
- [ ] `/sign-in` and `/sign-up` render Clerk components and redirect to
      `/dashboard`.
- [ ] A `users` row exists in Neon linked to your Clerk account; a
      `organization_members` row appears after creating an organization.
- [ ] You have observed the fail-closed behaviour with keys deliberately removed.
- [ ] You can explain why `ClerkProvider` is conditional and where that decision
      lives in `src/app/layout.tsx`.

## 14. Official documentation

- Clerk docs: https://clerk.com/docs (Next.js setup, organizations, `SignIn`/
  `SignUp` components, webhooks)
- Next.js docs: https://nextjs.org/docs (environment variables, `NEXT_PUBLIC_`
  semantics, optional catch-all routes)

## 15. Next tutorial

Authentication is only half of access control. Next we make unauthenticated
requests bounce and server-side guards authoritative:
[11-implementing-protected-routes-and-authorization.md](./11-implementing-protected-routes-and-authorization.md)
covers `src/proxy.ts`, the Next.js 16 proxy convention, and the guard layer in
`src/lib/auth/guards.ts`.
