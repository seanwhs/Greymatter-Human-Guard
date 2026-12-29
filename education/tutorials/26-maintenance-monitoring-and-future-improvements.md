# Part 26 — Maintenance, Monitoring, and Future Improvements

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

This is the final part. Parts 20–25 secured the code and took it through
GitHub, Vercel, Clerk, and Neon to a verified deployment. Part 26 covers life
after launch: the routine maintenance that keeps the deployment healthy, where
to look when something breaks, and the roadmap — the features the application
deliberately ships *without* in v0.1.0, each anchored to the code that will
grow into it. The part ends with a summary of the entire 26-part learning path.

## Learning objectives

By the end of this part you will be able to:

1. Run a periodic maintenance cycle: dependencies, schema changes, content
   updates, and release notes.
2. Locate the right signal when something breaks: Vercel logs, the error-mapping
   contract, Neon metrics, Clerk logs.
3. Describe each v0.1.0 known limitation and where its fix would live.
4. Distinguish "computed on demand" from "persisted by a scheduled job" using
   the risk-indicator example.
5. Summarize the full series from setup to operations.

## Prerequisites

- Parts 20–25 complete, with your deployment verified against the Part 25
  checklist.
- Write access to the GitHub repository and the Vercel/Neon/Clerk consoles.

## Concepts in plain English

**Maintenance vs monitoring.** *Monitoring* is watching a running system
(logs, metrics, uptime). *Maintenance* is the scheduled work that keeps the
system changeable: updating dependencies, applying schema migrations, keeping
content and documentation truthful.

**The error contract as your monitoring vocabulary.** Because every API route
maps errors through `routeError` (`src/lib/api/respond.ts`), the status codes
are a vocabulary: 400 validation, 403 forbidden, 500 unexpected (logged with a
`[api]` prefix server-side), 503 auth/database not configured. Alerts and log
filters should be written against this vocabulary, not against ad-hoc strings.

**Known limitations are roadmap items.** The release notes
(`docs/releases/Release-Notes.md`) list what v0.1.0 does not do. None of these
are hidden: the pricing page discloses that billing is not wired, and the
member list documents mirror-on-access. Honest limitation surfaces are a
maintenance tool — they prevent users from assuming features that do not exist.

**Computed on demand vs persisted.** Risk indicators are pure functions
(`src/lib/risk/indicators.ts`) computed when you request them. The
`riskIndicators` table exists in the schema but nothing writes to it yet — no
scheduled job runs. Part 26 shows exactly where that future job would attach.

## Step-by-step instructions

### Step 1: Establish a maintenance rhythm

A reasonable cadence for a project of this size (adjust to your team):

- **Weekly:** review Vercel runtime logs for `[api]` 500s; review Neon
  connection/activity metrics; check Clerk console for sign-in anomalies.
- **Monthly:** dependency updates (Step 2); `npm audit` review.
- **Per change:** branch → PR → preview deployment → merge (Part 21–22 flow).
- **Quarterly:** re-run the full Part 25 verification suite as a regression
  audit; update `docs/releases/Release-Notes.md`.

### Step 2: Update dependencies safely

```bash
npm outdated          # see what is behind
npm audit             # known vulnerability report
npm install           # patch/minor updates via your package manager of choice
```

Update in stages — patch/minor first, majors deliberately — and after each
stage run the gate from Part 25:

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

Version-sensitive areas to re-verify after upgrades:

- **Clerk v7** (`@clerk/nextjs ^7.15.3`): `afterSignOutUrl` was removed in v7
  and `<UserButton>` takes no redirect prop; redirects live on
  `<SignIn>`/`<SignUp>` via `forceRedirectUrl="/dashboard"`.
- **Next.js 16**: the project uses the `proxy.ts` convention (formerly
  `middleware.ts`) in `src/proxy.ts`. Upgrade guides belong to the installed
  Next version — this repository keeps generated agent docs under
  `node_modules/next/dist/docs/` when Next writes them.
- **Drizzle** (`drizzle-orm ^0.45.4` / `drizzle-kit ^0.31.11`): regenerate
  migrations after upgrades if the generator output changes.

### Step 3: Change the schema the safe way

For any future schema change:

1. Edit `src/lib/db/schema.ts`.
2. `npm run db:generate` — creates a new file in `db/migrations/`.
3. Review the generated SQL (it is committed in Part 21).
4. Apply to production with the **direct** Neon string:
   `npm run db:migrate` (Part 24). Use `db:push` only for scratch databases.
5. Re-run `npm run db:seed` only if seed content changed (it is idempotent).

Two tables exist today for features that are not yet built — `departments` and
`riskIndicators` — so step 3 above will one day touch their semantics.

### Step 4: Monitor the running deployment

- **Vercel logs:** filter runtime logs for `[api]` — that prefix is emitted by
  `routeError` before returning a sanitized 500, and the log line contains the
  real server-side cause. 503s mean configuration drift (re-check environment
  variables); 403 bursts may indicate probing (the responses leak nothing);
  400s are usually client bugs.
- **Lightweight liveness check:** `GET /api/me` returns
  `{"authenticated":false}` with 200 for anonymous visitors. It is a cheap
  "is the app up" endpoint — note it cannot distinguish "Clerk unconfigured"
  from "anonymous user", since both return the same body.
- **Neon console:** compute activity, storage, and connection counts. The
  runtime uses the pooled string with `prepare: false` (Part 24), so prepared
  statement errors should never appear from the app itself.
- **Clerk console:** user/organization events and sign-in history.

Platform console layouts change often — **verify current console details
against https://vercel.com/docs, https://neon.com/docs, and
https://clerk.com/docs** rather than screenshots in this tutorial.

### Step 5: Keep content and documentation truthful

- Educational content lives in `src/content/` (assessments, scenarios,
  evidence, case files). Changes ship through the normal PR flow; the E2E
  public specs assert some of this content, so update both together.
- The documentation map is in `README.md`; release state in
  `docs/releases/Release-Notes.md`. When you deploy your first production
  release, record what you verified in the release notes — that is the same
  honesty discipline this series follows.

## The roadmap: where each known limitation lives

Each item below is verified against the code; sketch snippets are marked
**conceptual**.

**1. Billing and payments.** The pricing page is pricing-ready only; the E2E
suite even asserts the disclosure ("Billing is not yet wired" —
`tests/e2e/public.spec.ts`). No payment provider exists in the code and no
related environment variables exist in `.env.example` — adding payments means
choosing a provider, adding its integration, and extending this series' env
contract deliberately.

**2. Contact-form email delivery.** The contact form validates and confirms
but sends no email (an integration point is documented in the release notes).
The delivery integration would attach where the form is processed server-side.

**3. Departments assignment/filtering.** The `departments` table exists
(`src/lib/db/schema.ts`); department-level assignment and filtering of people
or decisions is roadmap. The safe path: extend the relevant services and Zod
schemas, then UI — the existing org-isolation pattern
(`assertOrganizationAccess`) applies unchanged.

**4. Clerk webhook for membership sync.** Today membership mirrors on first
app use per member (`buildSessionUser` in `src/lib/auth/guards.ts`), so a
member appears in the org member list only after they first sign in. A webhook
handler for membership-creation events would sync proactively. The optional
`CLERK_WEBHOOK_SECRET` variable already exists in `.env.example` for exactly
this purpose. A handler would be a new route that validates the Clerk signing
secret and upserts into `organizationMembers`:

```ts
// CONCEPTUAL — not present in the v0.1.0 codebase.
// Shape only: verify signature using CLERK_WEBHOOK_SECRET, then mirror
// organizationMembership.created events into organizationMembers.
```

Verify the current webhook API and verification helpers against
https://clerk.com/docs before implementing.

**5. Audit-log retention job.** `auditLogs` grows unbounded; no scheduled
retention job exists. The release notes recommend a scheduled function (e.g.,
Vercel Cron) that prunes old rows. There is no cron configuration in v0.1.0 —
adding one is a deliberate change to the deployment, verified against current
platform docs (https://vercel.com/docs).

**6. In-app theme toggle.** The app tracks system preference via `next-themes`
(a dependency in `package.json`); an explicit in-app toggle is roadmap. The
hook-in point is the shared headers (`src/components/site/site-header.tsx`,
`src/app/(app)/layout.tsx`).

**7. Assessment certificates.** Attempts and scores are stored server-side
(`assessments` table, `gradeAndSave` in
`src/features/assessments/service.ts`); certificates are not implemented. Any
future certificate must be generated from server-side grades only — the
client-submitted data contains no scores by design.

**8. Risk-indicator trend persistence.** The `riskIndicators` table exists but
no scheduled job writes it; indicators are computed on demand by pure,
unit-tested functions (`src/lib/risk/indicators.ts`). A future scheduled job
would compute and store snapshots per organization, and a retention policy
(like item 5) would manage their growth.

## Why key decisions were made

- **Fail-closed + honest limitation surfaces.** Missing features are disclosed
  in the product (pricing page) rather than faked; missing configuration is
  met with notices, not demo data. Maintenance inherits this honesty: you can
  always trust what the UI tells you.
- **Roadmap tables ship before roadmap features.** `departments` and
  `riskIndicators` exist in the schema so future features do not require
  risky early migrations of core tables.
- **Pure functions for the risk engine.** Because indicators are pure and
  unit-tested (26-test suite includes their constraints — e.g., acceptance
  rate alone never raises a risk level; fewer than five decisions report
  "not enough data"), a future persistence job can reuse exactly the same
  math.
- **The series documents what exists.** Every claim above is anchored to a
  file; anything hypothetical is marked conceptual. That discipline is itself
  the maintenance standard for this project's documentation.

## Expected result

You have a repeatable maintenance rhythm, a monitoring vocabulary built on the
error contract, and a precise map of the eight roadmap items with the files
each one will touch. Nothing in this part required code changes — it is the
operating manual for what Parts 1–25 built.

## Common mistakes

- **Major upgrades in bulk.** Update Clerk/Next/Drizzle one major at a time,
  with the full gate (`typecheck` → `lint` → `test` → `build`) between steps.
- **Alerting on the wrong signal.** A 403 or 400 is the contract working; only
  500s (with `[api]` log lines) and repeated 503s indicate operational trouble.
- **Writing a retention/cron job against the pooled string with prepared
  statements.** Custom jobs must set `prepare: false` like the app client and
  the seed script do (Part 24).
- **Assuming roadmap tables are live features.** `departments` and
  `riskIndicators` exist in the schema but are not wired to features yet.
- **Editing content without updating the specs that assert it.** The public
  E2E suite pins some content; keep both in the same PR.
- **Letting documentation drift.** If your team deploys and verifies, update
  `docs/releases/Release-Notes.md` — that file is the project's honesty ledger.

## Troubleshooting

**Dependency upgrade breaks the build.** Bisect by package group (Next →
Clerk → Drizzle → UI libraries), running the gate after each. Clerk v7
prop changes (`afterSignOutUrl` removal; `UserButton` without a redirect prop)
and Next 16's `proxy.ts` convention are the two most likely culprits; verify
both against current official docs.

**`ECONNREFUSED ::1:5432` in maintenance scripts.** Any one-off script that
connects to a *local* PostgreSQL may hit `localhost` → IPv6 resolution — use
`127.0.0.1` explicitly. For Neon, this error means a wrong or stale string;
re-copy the pooled/direct URL (Part 24).

**JSONB-as-string regressions in new features.** JSONB can return as a string
depending on driver/version. Normalize with `parseChecklist()`
(`src/features/decisions/checklist.ts`) — or the same pattern — before property
access; the checklist parser has unit tests covering both shapes.

**503 spikes after an environment change.** `auth_not_configured` /
`database_not_configured` mean variables are missing, misspelled, or scoped to
the wrong environment. Fix in Vercel and redeploy (Part 22).

**Member list looks incomplete.** Mirror-on-access is current behaviour:
members appear after first app use. The webhook upgrade (roadmap item 4)
changes this — do not "fix" it by trusting the DB mirror as an authorization
source; that would violate the Part 20 design.

**Suspicious log volume of 400s.** Check whether a client is sending stale or
hand-crafted payloads; `formatZodIssues` responses name the failing fields, so
the log plus response body usually identifies the offender quickly.

## Hands-on exercise

1. Draft a one-page maintenance calendar for your deployment (weekly/monthly/
   quarterly items from Step 1) and schedule the first cycle.
2. Run `npm audit` and `npm outdated`; classify each finding as
   act-now, plan, or ignore-with-reason.
3. Pick one roadmap item (recommended: the Clerk membership webhook, item 4)
   and write a design note: files touched, env vars used (only existing ones —
   `CLERK_WEBHOOK_SECRET`), test plan, and how the Part 20 security rules
   still hold.
4. Exercise the error contract in production: deliberately trigger one 400,
   one 403, and one 503 on a preview deployment, then find each in the Vercel
   logs and classify them per Step 4.

## Knowledge check

1. Why is `GET /api/me` suitable as a liveness check but not as a
   "Clerk is configured" check?
2. Which roadmap items already have schema or environment support in v0.1.0,
   and what exactly exists for each?
3. Where must a future risk-indicator persistence job write, and what
   constraint from the unit-tested engine must it preserve?

Answers: (1) It returns the same `{"authenticated":false}` body whether the
visitor is anonymous or Clerk is unconfigured, so it proves the app is up but
not that identity is configured. (2) The webhook has the optional
`CLERK_WEBHOOK_SECRET` in `.env.example`; departments and risk-indicator
trends have their tables (`departments`, `riskIndicators`) in the schema but no
features or jobs yet. (3) Into `riskIndicators`, reusing the pure functions in
`src/lib/risk/indicators.ts`; it must preserve the constraints the tests
enforce — acceptance rate alone never raises a risk level, and windows with
fewer than five decisions report insufficient data.

## Completion checklist

- [ ] Maintenance calendar drafted and scheduled.
- [ ] Dependency gate (`typecheck` → `lint` → `test` → `build`) understood as
      the post-update ritual.
- [ ] Schema-change workflow (edit → `db:generate` → review → `db:migrate`
      with the direct string) memorized.
- [ ] Monitoring vocabulary (400/403/500/503, `[api]` logs) applied in your
      log filters.
- [ ] All eight roadmap items located in the code and understood.
- [ ] Design note written for one roadmap item.

## Series summary — the whole learning path

Twenty-six parts took GREYMATTER HUMANGUARD AI from an empty editor to an
operated deployment:

- **Parts 1–19 (implementation):** project setup and the technology stack
  (Next.js 16 App Router, React 19, TypeScript, Tailwind v4, shadcn/ui, Drizzle,
  Zod); the PostgreSQL schema (12 tables) and migrations; the public marketing
  site; Clerk integration and the fail-closed auth layer; the Decision
  Verification Assistant with its 6-step wizard and 7-point checklist;
  automation-bias risk indicators as pure, unit-tested functions; the
  Calibration Lab (Bayes, Brier, ECE); the learning pathway; Case Files and
  the Evidence Library; assessments with server-side grading; training games;
  organization dashboards with strict tenant isolation; the API layer and
  shared response helpers; input validation; UI composition; content
  pipelines; and the testing setup.
- **Part 20 (security):** the three enforcement layers — `src/proxy.ts` route
  protection, `src/lib/auth/guards.ts` fail-closed guards with Clerk as the
  membership source of truth, and the conservative error mapping in
  `src/lib/api/respond.ts` — plus server-only secrets, Zod validation, and
  server-side grading.
- **Part 21 (GitHub):** a pushed repository, a proven secret audit, and the
  branch workflow that powers previews.
- **Part 22 (Vercel):** the deployment, the five environment variables, and
  the insight that fail-closed design makes partial configuration safe.
- **Part 23 (Clerk):** production keys, matching sign-in/sign-up paths,
  Organizations, and verified redirects to `/dashboard`.
- **Part 24 (Neon):** pooled runtime vs direct migrations, `prepare: false`,
  applied migrations, and idempotent seeding.
- **Part 25 (testing):** what was verified before release (26 unit tests, the
  production build, live-Postgres migrations/seed, public E2E specs) and the
  ten-item checklist for your first deployment.
- **Part 26 (operations):** this part — rhythm, signals, and a roadmap that is
  honest about what does not exist yet.

The series' through-line is the application's own philosophy: independent
human judgment, verified rather than delegated — and a codebase that says what
it does and does what it says.

## Official documentation

- Vercel docs: https://vercel.com/docs
- Clerk docs: https://clerk.com/docs
- Neon docs: https://neon.com/docs
- GitHub docs: https://docs.github.com
- Next.js docs: https://nextjs.org/docs
- Drizzle ORM: https://orm.drizzle.team

## Next tutorial

**There is no Part 27 — this is the end of the series.** Re-run Part 25's
checklist after each significant change, keep the release notes truthful, and
when you implement a roadmap item, document it with the same rules this series
followed: verify against the code, mark concepts as conceptual, and never
claim more than was tested.
