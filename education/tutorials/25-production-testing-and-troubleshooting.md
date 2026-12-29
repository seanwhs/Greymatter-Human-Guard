# Part 25 — Production Testing and Troubleshooting

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Parts 21–24 took the application to GitHub, Vercel, Clerk, and Neon. Part 25 is
the quality gate: the local verification suite you run before and during
deployment, and the checklist to execute after *your* first deployment. An
important honesty note frames this whole part: **the application has not yet
been deployed to production by its original developers.** v0.1.0 is a verified,
deployable build. What *was* verified during development is listed explicitly
below; everything else in this part is the checklist you execute on your own
deployment.

## Learning objectives

By the end of this part you will be able to:

1. Recite exactly what was verified before release — and what was not.
2. Run the local verification suite: typecheck, lint, unit tests, production
   build, and the Playwright public specs.
3. Execute the post-first-deployment checklist on a live Vercel + Clerk + Neon
   environment.
4. Understand the E2E test gates (`E2E_CLERK_READY`, and the fail-closed test
   that runs only *without* Clerk keys).
5. Triage failures using Vercel logs, the error-mapping contract, Neon metrics,
   and Clerk logs.

## Prerequisites

- Parts 20–24 complete; your deployment is live and configured.
- Playwright browsers installed locally if you will run E2E
  (`npx playwright install chromium` — see https://playwright.dev for current
  instructions).
- The repository checked out locally with `.env.local` configured.

## Concepts in plain English

**The verification pyramid in this repo.**

1. **Unit tests (Vitest)** — pure logic: checklist parsing, Bayesian updating,
   Brier/ECE calibration math, risk-indicator constraints. Fast, no network.
2. **Production build** — `next build` compiles and type-checks; the lazy DB
   client means no database is needed to build.
3. **E2E public specs (Playwright)** — smoke tests that run in *any*
   environment without Clerk credentials.
4. **E2E authenticated specs** — templates for flows that require configured
   Clerk + Neon; they are skipped unless explicitly enabled.

**Fail-closed makes testing safe.** Because missing configuration produces
notices and 503s rather than insecure fallbacks, every intermediate state of
your deployment is testable: you always know what "correct" looks like.

**What was actually verified before release (v0.1.0).** From the release notes
(`docs/releases/Release-Notes.md`) and the code:

- The Vitest suite passes: **26 tests** — 6 for `parseChecklist`, 14 for
  Bayesian/Brier/ECE math (`src/lib/calibration/bayes.test.ts`), 6 for risk
  indicators (`src/lib/risk/indicators.test.ts`).
- The production build (`next build`) passes on Next.js 16.5.3 / React 19.3.1.
- Database schema, migrations, and seed were verified against a **live
  PostgreSQL 19 instance** in the development sandbox.
- The Playwright **public specs** pass against a production build.

What was *not* verified: a real production deployment with production Clerk and
Neon resources. That is exactly what the checklist below covers.

## Step-by-step instructions

### Step 1: Run the local verification suite

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm test            # vitest run — expect 26 passing tests
npm run build       # next build
npm start           # serve the production build on localhost:3000
```

### Step 2: Run the Playwright public specs

With the production server running:

```bash
npx playwright test
```

`playwright.config.ts` (verbatim core):

```ts
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
```

What runs, precisely (`tests/e2e/public.spec.ts`):

- Four public-site tests: home page message and CTA; a case-study detail page
  (`/case-studies/horizon`); the research page citations (Parasuraman,
  Human Factors); and the pricing page's disclosure that **billing is not yet
  wired**.
- One fail-closed test: `/dashboard` shows "Authentication is not configured
  yet" — it **skips itself** when `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is set,
  because the notice only appears without Clerk keys.
- The authenticated spec group skips entirely unless `E2E_CLERK_READY` is set.
  It is a template: Clerk test-mode registration is environment-specific, and
  teams running authenticated E2E must supply their own setup.

A naming note for honesty: comments in `playwright.config.ts` and the README
refer to `npm run e2e`, but **`package.json` does not define an `e2e` script**.
The command that works is `npx playwright test` (after `npm run build &&
npm start`). If you prefer a script, adding `"e2e": "playwright test"` to your
own fork is a reasonable change.

### Step 3: Confirm no secrets reached the client bundle

After `npm run build`, search the build output:

```bash
grep -rl "CLERK_SECRET_KEY" .next/static/ || echo "clean"
grep -rl "DATABASE_URL" .next/static/ || echo "clean"
```

Only `NEXT_PUBLIC_` variables are inlined into browser bundles; the
`server-only` imports in `src/lib/db/index.ts` and the guards guarantee the
secrets cannot be bundled.

### Step 4: Execute the post-first-deployment checklist

Run these against **your** deployed URL, in order. Each item states the
expected result and the code that guarantees it.

1. **Public pages render** — `/`, `/features`, `/how-it-works`, `/research`,
   `/case-studies`, `/case-studies/horizon`, `/pricing`, `/about`.
2. **Anonymous identity check** — `curl https://<deployment>/api/me` returns
   `{"authenticated":false}` with status 200 (`src/app/api/me/route.ts`).
3. **Signed-out protection** — visiting `/dashboard` redirects to `/sign-in`
   (`auth.protect()` in `src/proxy.ts`).
4. **Sign-up lands on the dashboard** — `forceRedirectUrl="/dashboard"` on the
   `<SignUp>` component (Part 23).
5. **Decision verification end-to-end** — complete the 6-step wizard; the
   record appears in history; the detail page renders the parsed checklist.
6. **Server-side grading proof** — submit an assessment with the browser dev
   tools open: the request body contains only question ids and selected option
   ids, never a score (`src/features/assessments/service.ts` grades
   server-side).
7. **CSV export** — the decisions export downloads owned records only; an
   audit row is written (export is audited per the release notes).
8. **Organization isolation** — as a member of org A, attempting to access org
   B's endpoints returns 403 (`assertOrganizationAccess` in
   `src/lib/auth/guards.ts`); the org dashboard shows aggregate metrics only.
9. **Persistence across sessions** — sign out, sign back in; decisions and
   progress survive (PostgreSQL is the store).
10. **Audit trail spot-check** — decision create/update/export and
    assessment/training submissions have rows in `auditLogs` (check via
    `npm run db:studio` or the Neon SQL editor).

### Step 5: Know where to look when something fails

- **Vercel runtime logs** — server errors print with a `[api]` prefix from
  `routeError` (`src/lib/api/respond.ts` logs the real cause server-side and
  returns a sanitized 500).
- **The error-mapping contract** — 400 `validation_failed`, 403 `forbidden`,
  500 `internal_error`, 503 `auth_not_configured` / `database_not_configured`.
  The status code usually names the failing subsystem for you.
- **Neon console** — connection counts, compute activity, suspension status.
- **Clerk console** — sign-in attempts, user and organization events.

## Real code and configuration excerpts

The anonymous contract of the identity endpoint — `src/app/api/me/route.ts`
(verbatim):

```ts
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
```

The E2E gate — `tests/e2e/public.spec.ts` (verbatim excerpt):

```ts
test.describe("authenticated flows", () => {
  test.skip(
    !process.env.E2E_CLERK_READY,
    "Requires E2E_CLERK_READY=1 plus configured Clerk and database",
  );
```

*(Snippets marked "conceptual" elsewhere are illustrative-only; the two above
are copied from repository files.)*

## Why key decisions were made

- **Public specs run anywhere.** A smoke suite that needs no credentials can
  run in every environment — including a fresh clone with zero configuration —
  so it actually gets run.
- **The fail-closed test self-skips when keys are present.** The behaviour it
  asserts (the configuration notice) only exists without Clerk keys; skipping
  prevents false failures.
- **Authenticated E2E is gated, not faked.** Rather than shipping brittle
  test-mode scripts, the suite carries an explicit gate (`E2E_CLERK_READY`)
  and a documented template.
- **Retries are zero.** A flaky pass is still a failure signal; trace
  retention on failure (`trace: "retain-on-failure"`) gives you the evidence
  to fix the flake instead.

## Expected result

Locally: typecheck, lint, 26 unit tests, and the production build all pass;
five Playwright tests run (the dashboard notice test and the authenticated
group skip when appropriate). On your deployment: all ten checklist items
above pass, and the failure modes you can provoke deliberately (signed-out
access, foreign org id, invalid input) map to the documented status codes.

## Common mistakes

- **Running E2E against `npm run dev`.** The suite expects the *production*
  server (`npm run build && npm start`) — dev behaves differently.
- **Counting skipped tests as passing.** The authenticated group and the
  dashboard-notice test skip by design; "26 unit tests + 4 public E2E" is the
  real baseline, not more.
- **Setting `E2E_CLERK_READY` without configured Clerk/Neon** — the gate exists
  to prevent exactly that.
- **Verifying env changes without redeploying** (Part 22's most common
  mistake, resurfacing at test time).
- **Screenshotting secret values into bug reports.** Redact keys and
  connection strings first.
- **Assuming a 500 means the app is broken.** Read the Vercel log line with the
  `[api]` prefix — the server logs the real cause; the response is deliberately
  vague.

## Troubleshooting

**`ECONNREFUSED ::1:5432` (or `127.0.0.1:5432`) when running E2E with a local
database.** `localhost` can resolve to IPv6 `::1` where nothing listens — use
`127.0.0.1` explicitly in local connection strings. Against Neon this specific
error does not occur; connection problems there point to the pooled/direct
string choice (Part 24) or a suspended compute (verify against current Neon
docs).

**JSONB-as-string crashes in decision detail or dashboard pages.** JSONB
columns may arrive from the driver as a JSON string instead of an object; the
codebase normalizes via `parseChecklist()` in
`src/features/decisions/checklist.ts` (unit-tested in `checklist.test.ts`). If
you see `Cannot read properties of ...` on a checklist field, that helper — or
the same pattern for new JSONB columns — is the fix.

**Clerk v7 prop errors while testing auth flows.** v7 removed
`afterSignOutUrl` and removed the redirect prop from `<UserButton>`; this app
uses `forceRedirectUrl="/dashboard"` on `<SignIn>`/`<SignUp>`. Do not restore
removed props from old tutorials; verify against https://clerk.com/docs.

**Playwright cannot find a browser.** Install the browser binary for your
project (`npx playwright install chromium`) — see https://playwright.dev for
the current command set.

**Port 3000 already in use for `npm start`.** Stop the other process, or point
the suite elsewhere with `E2E_BASE_URL=http://localhost:3001` after starting on
that port.

**503 `auth_not_configured` / `database_not_configured` after configuration.**
The deployment predates the variables or they are scoped to the wrong
environment. Verify in Vercel, redeploy from `main`, and re-run the checklist
from item 2.

**A public E2E test fails on your deployment but passed locally.** Check
deployment freshness (is it building the latest `main`?), and compare the
failing assertion with the content files it tests (`src/content/...`) — the
specs assert documented content, so a content edit without updating the spec
will show up here.

## Hands-on exercise

1. Run the full local suite (Step 1–2) and record the numbers: 26 unit tests,
   how many E2E ran/skipped in your setup.
2. Execute all ten post-deployment checklist items against your URL and record
   the evidence for each (screenshot or response body).
3. Provoke — then explain — three failures: an invalid decision payload
   (expect 400), a foreign-organization request (expect 403), and a temporarily
   removed `DATABASE_URL` on a preview deployment (expect the config notice /
   503). Restore the variable afterwards.
4. Search the client bundle for secrets (Step 3) and confirm "clean".

## Knowledge check

1. Which E2E test self-skips when `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is set,
   and why is skipping correct there?
2. What does `GET /api/me` return for an anonymous visitor, and what does
   `routeError` return when Clerk is unconfigured?
3. What was verified for v0.1.0 before release, and what was deliberately left
   as a deployment-time checklist?

Answers: (1) The `/dashboard` fail-closed test — the configuration notice it
asserts only exists without Clerk keys. (2) `{"authenticated":false}` with 200;
`{"error":"auth_not_configured", ...}` with 503. (3) Verified: 26 unit tests,
the production build on Next 16.5.3/React 19.3.1, migrations/seed against a
live PostgreSQL 19 sandbox instance, and the public E2E specs. Not verified:
an actual production deployment — covered by the ten-item checklist.

## Completion checklist

- [ ] Local suite green: typecheck, lint, 26 unit tests, production build.
- [ ] `npx playwright test` run against `npm start`; skip pattern understood.
- [ ] Client bundle verified free of server secrets.
- [ ] All ten post-deployment checklist items executed with evidence.
- [ ] Three provoked failures matched the documented status codes.
- [ ] Logs triage understood: Vercel `[api]` lines, Neon console, Clerk console.

## Official documentation

- Playwright: https://playwright.dev
- Vitest: https://vitest.dev
- Vercel docs (logs/monitoring): https://vercel.com/docs
- Neon docs: https://neon.com/docs
- Clerk docs: https://clerk.com/docs
- GitHub docs: https://docs.github.com

## Next tutorial

**Part 26 — Maintenance, monitoring, and future improvements** closes the
series: keeping the deployment healthy over time, the roadmap items, and a
summary of the entire learning path.
