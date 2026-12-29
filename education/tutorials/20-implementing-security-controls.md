# Part 20 — Implementing Security Controls

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Parts 1–19 built GREYMATTER HUMANGUARD AI feature by feature: the public site,
the PostgreSQL schema, authentication, the decision verification wizard, risk
indicators, the calibration lab, learning pathways, assessments, training games,
and organization dashboards. This part is the security review before deployment:
we walk through every control that already exists in the code, explain why it is
designed that way, and show you how to verify the behaviour yourself. Parts 21–26
then take the application to GitHub, Vercel, Clerk, and Neon.

## Learning objectives

By the end of this part you will be able to:

1. Explain what "fail-closed" means and show where the application enforces it.
2. Identify the three enforcement layers: route protection (`src/proxy.ts`),
   server-side guards (`src/lib/auth/guards.ts`), and error mapping
   (`src/lib/api/respond.ts`).
3. Explain why Clerk is the source of truth for organization membership and why
   the local database mirror is analytics-only.
4. Describe how input validation and server-side grading prevent
   client-controlled security values.
5. Verify the fail-closed behaviour locally with no external accounts at all.

## Prerequisites

- The earlier parts of this series, or a working clone of the repository.
- Node.js ≥ 20 and npm ≥ 10 (per the repository README).
- Dependencies installed (`npm install`).
- Read `.env.example` once so the variable names below look familiar.
- No Clerk or Neon accounts needed for this part — the fail-closed demo works
  precisely *because* nothing is configured.

## Concepts in plain English

**Authentication vs authorization.** Authentication answers "who are you?"
(Clerk's job). Authorization answers "what may this person touch?" — that is the
application's own job, done in server code.

**Fail-closed vs fail-open.** When a dependency is missing, a fail-open system
lets the request through (often with demo data). A fail-closed system refuses.
This application is fail-closed everywhere: with no Clerk keys, protected pages
render a configuration notice and every server-side data access throws *before*
touching the database. There is no demo bypass of user data.

**Defense in depth.** Three independent layers must all agree before data is
returned:

1. **Route protection** (`src/proxy.ts`) — redirects anonymous browsers away
   from protected paths before the page even renders.
2. **Server guards** (`src/lib/auth/guards.ts`) — every protected server path
   (pages, server actions, route handlers) calls these helpers. Hiding UI is
   never treated as access control.
3. **Conservative error mapping** (`src/lib/api/respond.ts`) — errors become
   responses that leak as little as possible.

**The trust boundary.** The browser is hostile territory. Everything a client
sends passes through Zod schemas (`src/lib/validation/schemas.ts`), and
trust-critical values — such as assessment scores — are never accepted from the
client at all. The client submits only the selected option ids; grading happens
server-side from the question banks.

**Data minimization.** Decision records are visible to their owner only;
organization dashboards are aggregate-only by design. A `ForbiddenError` returns
403 without saying whether the requested resource exists.

## Step-by-step instructions

### Step 1: Read the route-protection layer

Open `src/proxy.ts`. This file uses the Next.js 16 `proxy.ts` convention
(`middleware.ts` was renamed in Next 16). Key facts verified in the file:

- When `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` are both
  present, `clerkMiddleware()` runs and `auth.protect()` redirects unauthenticated
  requests on protected routes.
- Twelve protected path prefixes are declared with `createRouteMatcher`:
  `/dashboard`, `/learn`, `/case-files`, `/evidence`, `/calibration`,
  `/decisions`, `/assessments`, `/training`, `/analytics`, `/organization`,
  `/profile`, `/settings`.
- When Clerk is not configured, the proxy is a **pass-through**. Authentication
  is *absent*, not bypassed — the server guards still reject everything.

```ts
// src/proxy.ts (excerpt — verbatim)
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
```

### Step 2: Read the server guards

Open `src/lib/auth/guards.ts`. This is the authoritative layer. The four
functions you must know:

- `getOptionalSession()` — returns `SessionUser | null`. Returns `null` when
  Clerk is unconfigured or the visitor is anonymous.
- `requireSession()` — throws `AuthConfigError` when Clerk is unconfigured,
  redirects to `/sign-in` when there is no user.
- `assertOrganizationAccess(requestedClerkOrgId)` — requires a session, then
  throws `ForbiddenError` unless the *Clerk-verified* active organization from
  the session equals the requested organization.
- `recordAudit(entry)` — best-effort audit logging wrapped in `try/catch`; an
  audit failure never breaks the user's primary operation.

Inside `buildSessionUser` the application upserts the user row and, when an
organization is active, mirrors the membership into `organizationMembers` with
`onConflictDoNothing()` (role defaults to `"org:member"`). The comment in the
source says it plainly: this mirror is "for analytics queries only, never as the
authorization decision."

### Step 3: Read the error mapping

Open `src/lib/api/respond.ts`. Every route handler funnels errors through
`routeError(error)`:

| Thrown / condition                | Response status and body                        |
|-----------------------------------|-------------------------------------------------|
| `ZodError`                        | 400 `validation_failed` with per-field messages |
| `AuthConfigError`                 | 503 `auth_not_configured` + setup guidance      |
| `ForbiddenError`                  | 403 `forbidden` (no existence leak)             |
| `DATABASE_URL` not set            | 503 `database_not_configured`                   |
| Anything else                     | sanitized 500 `internal_error`; server logs it  |

### Step 4: Read the configuration flags

Open `src/lib/config-flags.ts` (marked `server-only`). `isClerkConfigured()` and
`isDatabaseConfigured()` are the single source of truth for "is the external
service present". `src/components/shared/config-notice.tsx` renders the
"Authentication is not configured yet" / "Database is not configured yet"
notices — a setup aid, never a bypass.

### Step 5: Read validation and server-side grading

Open `src/lib/validation/schemas.ts`: Zod schemas cover every externally
supplied input, including `decisionCreateSchema` (title, description, category,
impact, the 7-item verification checklist, human decision) and the assessment
submission shape.

Open `src/features/assessments/service.ts`. The header comment is the rule:
grading happens server-side from the question banks; the client submits only
selected option ids. `gradeAndSave()` looks each answer up in the bank
(`src/content/assessments`), compares against `q.options[q.correctIndex]`, and
computes `passed = score / total >= bank.passMark`.

### Step 6: Verify the fail-closed behaviour yourself (no accounts needed)

```bash
npm run dev
```

With no `.env.local` configured:

- Public pages (`/`, `/features`, `/how-it-works`, `/research`, `/case-studies`,
  `/pricing`) render normally.
- `http://localhost:3000/dashboard` shows the configuration notice
  "Authentication is not configured yet" — never data.
- `curl http://localhost:3000/api/me` returns `{"authenticated":false}`.

Then run the unit suite:

```bash
npm test
```

26 tests pass (6 for the checklist parser, 14 for Bayesian/Brier/ECE math,
6 for risk-indicator constraints and thresholds).

### Step 7: Check the database client boundary

Open `src/lib/db/index.ts`: marked `server-only`, created lazily on first use so
`next build` never opens a connection, uses `postgres(url, { prepare: false, max: 10 })`
(the `prepare: false` is required for Neon's pooled connection string), and all
queries go through Drizzle's parameterized query builder — no string-built SQL.

## Why key decisions were made

- **Fail-closed over demo mode.** A deployment mistake should never expose user
  data. Missing configuration produces explicit notices and 503s, not sample
  accounts.
- **Clerk as membership source of truth.** Clerk verifies the session and active
  organization cryptographically; the database mirror only accelerates
  analytics joins. The app never trusts a local table to decide "are you a
  member".
- **Audit logging that cannot block.** `recordAudit` swallows its own failures
  so a logging outage cannot break decision recording. Audit rows exist for
  decision create/update/export and assessment/training submissions.
- **403 without existence leaks.** A forbidden response says only "forbidden" —
  it does not confirm the resource exists.
- **Scores computed server-side.** Any score computed in the browser can be
  tampered with; only option ids travel over the wire.
- **Secrets stay server-side.** Only `NEXT_PUBLIC_`-prefixed variables reach the
  browser bundle; the DB client and guards are `server-only` modules.

## Expected result

You can point at every layer and predict its behaviour: anonymous request to a
protected path → redirect (Clerk configured) or configuration notice (not
configured); unconfigured API call → 503 with setup guidance; tampered input →
400 with field messages; foreign organization id → 403; unexpected server error
→ sanitized 500. `npm test` passes 26/26 and the dev server demonstrates
fail-closed behaviour without any external accounts.

## Common mistakes

- **Treating hidden UI as access control.** Removing a sidebar link does not
  protect the route; the proxy matcher and the guards do.
- **Adding a new protected page but forgetting the matcher.** New feature
  prefixes must be added to `createRouteMatcher` in `src/proxy.ts` *and* their
  server paths must call `requireSession()` / `assertOrganizationAccess()`.
- **Reading scores or roles from the client.** If a future feature accepts
  "score" from the browser, grading integrity is gone.
- **Putting secrets in `NEXT_PUBLIC_` variables.** Everything with that prefix
  is inlined into browser bundles.
- **Assuming the DB mirror grants membership.** `organizationMembers` exists for
  analytics; authorization always compares Clerk organization ids.
- **"Fixing" audit logging with a blocking retry.** The best-effort design is
  deliberate; an audit outage must not corrupt the primary operation.

## Troubleshooting

**`ECONNREFUSED 127.0.0.1:5432` or `::1:5432` when running against a local
PostgreSQL.** On many machines `localhost` resolves to IPv6 `::1`, where nothing
listens. In your connection string use `127.0.0.1` explicitly instead of
`localhost` when pointing at a local database. (Production Neon URLs are remote
hosts and unaffected.)

**JSONB arriving as a string.** Depending on driver/version, a JSONB column can
come back from the driver as a JSON *string* or an object; code that does
`row.verificationChecklist.independentlyReviewed` then crashes. The codebase
normalizes with `parseChecklist()` in `src/features/decisions/checklist.ts`,
which JSON-parses strings and passes objects through — reuse it for any new
JSONB column access, and see `src/features/decisions/checklist.test.ts`.

**Clerk v7 prop renames.** `@clerk/nextjs` is v7 (`^7.15.3`). Older examples use
`afterSignOutUrl` on `<ClerkProvider>` — that prop was removed in v7 — and
`<UserButton>` no longer takes a redirect prop. This app sets redirects with
`forceRedirectUrl="/dashboard"` on the `<SignIn>`/`<SignUp>` components in
`src/app/sign-in/[[...sign-in]]/page.tsx` and
`src/app/sign-up/[[...sign-up]]/page.tsx`. When copying Clerk snippets from the
web, check them against v7 documentation.

**503 `auth_not_configured` from an API route.** That is the designed response
when `CLERK_SECRET_KEY` / `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` are missing — fix
the environment, not the code.

**"Authentication is not configured yet" on `/dashboard`.** Expected with no
Clerk keys. It comes from `ConfigNotice`, not from an error.

## Hands-on exercise

Trace three requests on paper before running them, then verify:

1. `GET /api/me` while signed out (or unconfigured) — predict the exact JSON.
2. `GET /dashboard` (a) without Clerk keys, (b) with keys but signed out.
3. Read `decisionCreateSchema` in `src/lib/validation/schemas.ts` and list every
   field the client may send. Confirm there is no score field and that
   `humanDecision` only accepts `accepted | rejected | modified | escalated`.

Write down your predictions first; where reality differs, find the line of code
responsible.

## Knowledge check

1. Why is `organizationMembers` never used to make an authorization decision,
   and what is it used for instead?
2. What HTTP status does `routeError` return for a `ForbiddenError`, and why
   does the body not include the resource id?
3. Which two environment variables must both be present for the proxy to run
   `clerkMiddleware()`, and what happens when either is missing?

Answers: (1) Clerk's session is the verified source of truth; the mirror table
(`organizationMembers`, written in `buildSessionUser` with
`onConflictDoNothing`) serves analytics joins only. (2) 403 with body
`{"error":"forbidden"}` — confirming existence would help an attacker probe ids.
(3) `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`; the proxy passes
through and every server guard fails closed instead.

## Completion checklist

- [ ] I can name the three enforcement layers and their file paths.
- [ ] I can list the twelve protected route prefixes.
- [ ] I can explain the error-mapping table (400 / 403 / 500 / 503).
- [ ] I verified the fail-closed behaviour locally with no external accounts.
- [ ] I ran `npm test` and saw 26 passing tests.
- [ ] I understand why assessment scores are graded server-side only.

## Official documentation

- Clerk (v7): https://clerk.com/docs
- Next.js (App Router, proxy/middleware): https://nextjs.org/docs
- Zod: https://zod.dev
- Drizzle ORM (parameterized queries): https://orm.drizzle.team
- Neon PostgreSQL: https://neon.com/docs

## Next tutorial

**Part 21 — Preparing GitHub for deployment** moves the verified code to a
remote repository, safely, before anything touches Vercel.
