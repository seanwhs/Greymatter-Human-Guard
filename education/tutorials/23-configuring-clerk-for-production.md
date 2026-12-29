# Part 23 — Configuring Clerk for Production

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Part 22 produced a deployed Vercel application whose protected routes still show
configuration notices. Part 23 wires identity: you create a Clerk application,
configure its keys and paths, enable Organizations (used by the org dashboard),
and finish with real sign-in/sign-up flows that land on `/dashboard`. Part 24
then adds the database.

## Learning objectives

By the end of this part you will be able to:

1. Create a Clerk application and obtain its publishable and secret keys.
2. Configure sign-in/sign-up paths that match the code's routes exactly.
3. Enable and use Clerk Organizations, which power the organization dashboard.
4. Set the Clerk environment variables on Vercel and verify the redirect flow.
5. Recognize Clerk v7 component changes (`afterSignOutUrl` removal, `UserButton`
   without a redirect prop) when reading or editing auth UI code.

## Prerequisites

- Parts 21–22 complete: GitHub repository connected, Vercel deployment live.
- A Clerk account (https://clerk.com — free tier is sufficient to start).
- The two sign-in/sign-up pages exist in the repo and expect the publishable
  key: `src/app/sign-in/[[...sign-in]]/page.tsx` and
  `src/app/sign-up/[[...sign-up]]/page.tsx`.

## Concepts in plain English

**Publishable vs secret key.** The publishable key (`pk_...`) identifies your
Clerk application in the browser — it is designed to be public and is inlined
into the client bundle. The secret key (`sk_...`) authenticates server-to-Clerk
calls and must never leave the server. The app checks for both before treating
Clerk as configured (`src/lib/config-flags.ts`).

**Instance types.** Clerk separates development and production instances with
different keys. Verify the current instance/key model against the Clerk docs;
the essential rule is: production deployments use production-instance keys.

**Paths and redirects.** Clerk needs to know where your sign-in and sign-up
pages live so it can route users correctly. This application hard-codes its
choices in code, which keeps the contract versioned and reviewable:

- Sign-in page route: `/sign-in` — renders `<SignIn signUpUrl="/sign-up" forceRedirectUrl="/dashboard" />`
- Sign-up page route: `/sign-up` — renders `<SignUp signInUrl="/sign-in" forceRedirectUrl="/dashboard" />`

So after signing in or creating an account the user lands on `/dashboard`, and
the two pages cross-link to each other.

**Organizations.** Clerk Organizations let users belong to a team. The session
carries the *active organization* (`orgId`, `orgRole` from `auth()`), which is
what `assertOrganizationAccess()` compares against requested resources
(Part 20). The org dashboard at `/organization` and its API routes
(`/api/organizations`, `/api/organizations/[id]/members`,
`/api/organizations/[id]/export`) depend on this.

**Mirror-on-access membership.** When a member first uses the app,
`buildSessionUser` in `src/lib/auth/guards.ts` upserts the user row and inserts
the membership into the local `organizationMembers` table
(`onConflictDoNothing`, role default `"org:member"`). The member list therefore
appears as members actually use the application. A webhook that syncs
memberships proactively is a documented future enhancement (Part 26).

## Step-by-step instructions

> The Clerk dashboard changes often. **UI steps as of writing — verify against
> the current console** and https://clerk.com/docs.

### Step 1: Create the Clerk application

Sign up at clerk.com and create a new application. Choose the sign-in methods
you want (email/password plus a social provider or two is a common starting
point — choose what fits your organization). Name it after your project.

### Step 2: Copy the API keys

From the dashboard's API keys page, copy:

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (starts with `pk_`)
- `CLERK_SECRET_KEY` (starts with `sk_`)

The dashboard labels them with the exact environment-variable names used in
`.env.example` — the same names this app reads.

### Step 3: Configure paths and domains

In the Clerk console, set the sign-in and sign-up URLs to match the code:

- Sign-in path: `/sign-in`
- Sign-up path: `/sign-up`

Add your production domain (for example `https://<your-project>.vercel.app`)
to the application's allowed domains/origins so Clerk components will operate
there. Exact console labels vary by release — verify against the docs.

You do **not** need to configure a sign-out redirect in code: Clerk v7 removed
`afterSignOutUrl` from the provider, and this app does not rely on it. Redirects
after sign-in/up are enforced by the components via `forceRedirectUrl="/dashboard"`.

### Step 4: Enable Organizations

Turn on the Organizations feature for the application (Users & Organizations
section in the console). The app's organization pages assume organizations
exist; without the feature, org-scoped flows have nothing to bind to. Verify
the current toggle name and location in the Clerk docs.

### Step 5: Set the variables on Vercel

In your Vercel project (Settings → Environment Variables, or re-run the import
flow's variable editor):

- Add `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (Production + Preview).
- Add `CLERK_SECRET_KEY` (Production + Preview; mark it sensitive).

`CLERK_WEBHOOK_SECRET` stays unset for now — it is optional and only needed if
you later implement webhooks (Part 26). Then redeploy from `main` so the build
picks up the new publishable key.

### Step 6: Verify the production flow

On your deployment URL, in this order:

1. The marketing header now shows real Clerk widgets: "Sign in" opens a modal
   (`SignInButton mode="modal"` in `src/components/site/site-header.tsx`) and
   the app header shows `<UserButton />` when signed in — because
   `clerkReady` (the publishable key check) is now true.
2. Visit `/sign-in` — the Clerk `<SignIn>` component renders (no more
   configuration notice).
3. Create an account at `/sign-up` — you are redirected to `/dashboard`
   (`forceRedirectUrl`), and the authenticated shell renders with the sidebar.
4. Sign out via the `UserButton`, then visit `/dashboard` directly — the proxy
   (`src/proxy.ts`, `auth.protect()`) redirects you to `/sign-in`.
5. Check `https://<deployment>/api/me` while signed in — it now returns
   `authenticated: true` with your user id and display name.

### Step 7: Exercise Organizations

In the Clerk console, create an organization and invite a second account (or
yourself with a second email). In the app, activate the organization and open
`/organization`: the dashboard shows aggregate process metrics and the member
list. Note the mirror-on-access behaviour: a member appears in the local member
list once they have signed in and used the app, because that is when
`buildSessionUser` mirrors the Clerk-verified membership.

## Real code and configuration excerpts

`src/app/sign-in/[[...sign-in]]/page.tsx` (verbatim):

```tsx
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

The header gating in `src/components/site/site-header.tsx` (excerpt, verbatim):

```tsx
const clerkReady = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
// clerkReady ? <SignedOut><SignInButton mode="modal">…</SignedOut>
//             <SignedIn><UserButton /></SignedIn>
//          : static links to /sign-in and /sign-up
```

And the protection the flows depend on, `src/proxy.ts` (excerpt, verbatim):

```ts
const clerkProxy = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});
```

*(Snippets marked "conceptual" elsewhere are illustrative-only; the three above
are copied from repository files.)*

## Why key decisions were made

- **Auth routes as real pages.** `/sign-in` and `/sign-up` are ordinary routes
  rendering Clerk components, so the URLs work without accounts, degrade to a
  configuration notice without keys, and stay fully under your control.
- **Redirects in code.** `forceRedirectUrl="/dashboard"` lives in the repo,
  visible in review and identical in every environment — no reliance on
  dashboard-only settings that can drift between environments.
- **Clerk as the membership source of truth.** Authorization always compares
  the Clerk-verified active organization id from the session; the database
  mirror speeds up analytics only (Part 20).
- **Public/secret key separation.** The app's `isClerkConfigured()` check
  requires both keys, so a deployment with only the public key still fails
  closed rather than half-working.

## Expected result

Sign-in and sign-up render Clerk components on your deployment; new accounts
land on `/dashboard`; signed-out visits to protected paths redirect to
`/sign-in`; the `UserButton` appears in both the marketing header and the app
header; organization dashboards work against your Clerk organization. The
configuration notice is gone everywhere, and no user data is ever rendered
without a verified session.

## Common mistakes

- **Using a development-instance key on the production deployment** (or vice
  versa). Verify instance types against the current Clerk docs.
- **Deploying with only the publishable key.** `isClerkConfigured()` requires
  both keys; protected pages will keep showing the configuration notice.
- **Renaming `/sign-in` or `/sign-up` in code** without updating the Clerk
  console paths (or the other way around). The two must match; the proxy
  matcher and `forceRedirectUrl` also assume these routes.
- **Reintroducing removed v7 props** copied from old tutorials: `afterSignOutUrl`
  on `<ClerkProvider>` was removed in v7, and `<UserButton>` takes no redirect
  prop. Use the components as written in this repo.
- **Expecting the member list to be instant.** Membership mirrors on first app
  use per member; that is current behaviour by design (webhook sync is Part 26).
- **Treating the org dashboard as per-member data.** It is aggregate-only by
  design; individual decision details remain owner-only.

## Troubleshooting

**Sign-in page still shows the configuration notice.** The publishable key is
missing from that environment or the deployment predates the variable. Check
scope (Production vs Preview) and redeploy.

**Redirect loop between sign-in and the dashboard.** Usually a path mismatch:
the Clerk console paths must be exactly `/sign-in` and `/sign-up`, matching
`src/app/sign-in/[[...sign-in]]/page.tsx` and
`src/app/sign-up/[[...sign-up]]/page.tsx`. Also confirm your domain is added in
the Clerk console.

**Browser console reports a missing/invalid publishable key.** The value
inlined at build time is wrong or stale — fix the variable and redeploy
(`NEXT_PUBLIC_` is build-time).

**`ECONNREFUSED ::1:5432` during local development of auth-adjacent features.**
Your local PostgreSQL check is resolving `localhost` to IPv6. Point local
connections at `127.0.0.1` explicitly. This is unrelated to Clerk but appears
in the same local logs once sign-in works and the app starts hitting the
database.

**JSONB-as-string crashes in org/dashboard pages.** JSONB columns may arrive
from the driver as a string; the codebase normalizes via `parseChecklist()`
(`src/features/decisions/checklist.ts`). If you add new JSONB reads, reuse that
helper instead of raw property access.

**Clerk v7 compile/type errors after upgrades.** `afterSignOutUrl` is gone and
`<UserButton>` takes no redirect prop in v7. Compare any snippet against the
repo's working usage (`forceRedirectUrl` on `<SignIn>`/`<SignUp>`) and the v7
docs before editing.

## Hands-on exercise

1. Complete Steps 1–6 and record each verification outcome.
2. Create one Clerk organization, invite a second user, and have both sign in.
3. Observe mirror-on-access: check the member list before and after the invited
   user first opens the app.
4. As the second user, attempt to open the first user's decision record
   directly and confirm the owner-only restriction holds.

## Knowledge check

1. Which two environment variables must be present for `isClerkConfigured()`
   to return true, and what happens on protected pages when one is missing?
2. How does the app decide where to send a user after sign-up, and why is that
   done in code rather than only in the Clerk dashboard?
3. What does `buildSessionUser` do with organization membership, and what is
   that mirror allowed to be used for?

Answers: (1) `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`;
protected pages render the fail-closed configuration notice and server guards
throw `AuthConfigError` (mapped to 503). (2) `forceRedirectUrl="/dashboard"` on
the `<SignUp>` (and `<SignIn>`) components — in code so it is versioned,
reviewed, and identical across environments. (3) It upserts the user and
inserts the Clerk-verified membership into `organizationMembers` with
`onConflictDoNothing` (role defaults to `org:member`); the mirror is for
analytics joins only, never authorization.

## Completion checklist

- [ ] Clerk application created; publishable + secret keys copied.
- [ ] Sign-in/sign-up paths set to `/sign-in` and `/sign-up`.
- [ ] Production domain registered in the Clerk console.
- [ ] Organizations feature enabled.
- [ ] Both keys added to Vercel (Production + Preview) and redeployed.
- [ ] Verified: sign-up → `/dashboard`; signed-out protected access → `/sign-in`.
- [ ] Verified: `UserButton` in both headers; `/api/me` authenticated response.
- [ ] Organization created and org dashboard rendering aggregate metrics.

## Official documentation

- Clerk docs: https://clerk.com/docs
- Vercel docs (environment variables): https://vercel.com/docs
- GitHub docs: https://docs.github.com
- Neon docs (next part): https://neon.com/docs

## Next tutorial

**Part 24 — Configuring Neon PostgreSQL for production** adds the database:
pooled runtime connection, direct migrations, and the seed data.
