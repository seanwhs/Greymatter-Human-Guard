> ✅ Verified against the implementation (v0.1.0).

# Tutorial 07 — Designing the Application Architecture

**Where we are in the series.** Six tutorials in, you know the toolchain, the
framework, the styling, and the component workflow. This final foundation part puts
the whole system on one page: the layered architecture that decides where validation,
authorization, business logic, and persistence happen; the fail-closed request flow
that protects every user-data path; the multi-tenant data model behind organization
analytics; and the pure-function cores that make the risky math testable. After this
part you should be able to answer, for any feature in this app, "which layer owns
this concern?"

## 1. Learning objectives

- Name the layers — route groups, feature services, guards, lib primitives, data
  access, content — and the direction dependencies are allowed to flow.
- Trace a complete request from browser to Neon database and back, naming every
  checkpoint (proxy, layout guard, Zod validation, service, Drizzle, audit log).
- Explain the twelve-table schema's design rules: UUID keys, Clerk identity links,
  organization columns, cascade behavior.
- Describe why the risk engine and calibration math live as pure, unit-tested
  functions separated from the web layer.
- Read `src/lib/auth/guards.ts` fluently — it is the security backbone of the app.

## 2. Prerequisites

- Completed Tutorials 01–06 (signed-in environment, verified audit trail).
- Comfort with the App Router concepts from Tutorial 04.
- Access to the source files referenced below; this tutorial quotes them but reading
  them in context is part of the work.

## 3. Concepts in plain English

**Layers, strictly ordered.** Dependencies flow one way, from the edge inward:

```text
browser
  → proxy.ts (Next 16 route protection)
    → route groups (marketing | app) + layouts
      → pages (server components) / server actions / route handlers (src/app/api)
        → features/<name>/actions.ts  (Zod validation of external input)
          → features/<name>/service.ts  (business logic; server-only)
            → lib/auth/guards.ts (identity + authorization) 
            → lib/db (Drizzle client) → Neon PostgreSQL
```

Nothing at an inner layer ever imports outward. A service never reads the request
object; a page never writes SQL.

**Two identities, one truth.** Clerk owns identity: users, sessions, organization
membership. PostgreSQL mirrors just enough for analytics — `users.clerk_user_id`,
`organizations.clerk_organization_id`, and an `organization_members` mirror table.
The guards' comment states the rule: membership's "source of truth is Clerk, DB
mirror is analytics-only" and authorization decisions always re-verify against
Clerk.

**Fail-closed at every layer.** Tutorial 01 showed the user-visible half. The server
half: every guard either returns a session or throws (`AuthConfigError`, 
`ForbiddenError`); route handlers map those to `503`/`403` via
`src/lib/api/respond.ts`; pages render `ConfigNotice`. There is no path where missing
configuration yields data.

**Pure cores.** The math that must be right — Bayes updating, Brier scores, ECE, the
six risk indicators — lives in `src/lib/calibration/bayes.ts` and
`src/lib/risk/indicators.ts` as pure functions with no framework imports, covered by
the unit tests you ran in Part 01. Web concerns cannot corrupt the math, and the
math can be verified without booting the app.

**Content as code.** Educational material — 7 learning modules, 4 case files, 13
research references, 3 assessment banks, 8 training scenarios — is TypeScript data
in `src/content/`, versioned with the app rather than stored in the database.

## 4. Step-by-step instructions

**Step 1 — Map the schema to features.** Run `grep -n "pgTable" src/lib/db/schema.ts`
and arrange the twelve tables by purpose:

| Table | Purpose |
|---|---|
| `users` | Mirror of Clerk identity (unique `clerk_user_id`) |
| `organizations` | Mirror of Clerk orgs (unique `clerk_organization_id`, unique slug) |
| `organization_members` | Membership mirror with role, for analytics joins |
| `departments` | Org structure (assignment/filtering is documented roadmap) |
| `scenarios` | Seeded training-game scenarios |
| `assessments` | Question banks + recorded attempts |
| `user_progress` | Learning-pathway progress persistence |
| `decision_logs` | The 6-step verification records (JSONB checklist) |
| `training_sessions` | Training-game sessions with scores |
| `risk_indicators` | Persisted indicator snapshots |
| `audit_logs` | Security-relevant actions (create/update/export/submissions) |
| `invitations` | Organization invitations |

**Step 2 — Trace the guard chain.** Read `src/lib/auth/guards.ts` in order:
`getOptionalSession` (returns null when unconfigured/unauthenticated — used by pages
that must render a notice), `requireSession` (redirects or throws), then
`buildSessionUser`, which upserts the DB mirror on every session:

```ts
const [row] = await db
  .insert(users)
  .values({ clerkUserId, email, displayName, avatarUrl })
  .onConflictDoUpdate({
    target: users.clerkUserId,
    set: { email, displayName, avatarUrl, updatedAt: new Date() },
  })
  .returning({ id: users.id });
```

Then `assertOrganizationAccess(requestedClerkOrgId)`, which compares the *session's*
Clerk-verified org with the *requested* one and throws `ForbiddenError` on mismatch —
the single point every org-scoped query must pass first.

**Step 3 — Trace one write end to end.** Follow a decision submission: the wizard
posts to a server action in `src/features/decisions/actions.ts`; the action validates
input with a Zod schema from `src/lib/validation/`; it calls `requireSession()`; the
service in `src/features/decisions/service.ts` persists to `decision_logs` (the
checklist as JSONB); `recordAudit` logs the create. The dashboard then reads derived
status via `src/features/decisions/service-derive.ts` and the analytics service.

**Step 4 — Trace one read API.** A `GET` to `/api/decisions` enters
`src/app/api/decisions/route.ts`, runs the same guard, queries through Drizzle with
ownership filters, and wraps every exit in `routeError` from `src/lib/api/respond.ts`
— so validation failures are `400 validation_failed`, cross-tenant attempts are a
bare `403 forbidden`, and anything unexpected is a sanitized `500` with the real
cause only in server logs.

**Step 5 — Study the pure cores.** Open `src/lib/risk/indicators.ts` (294 lines,
six indicators, sample-size rules) and `src/lib/calibration/bayes.ts` (153 lines,
natural-frequency Bayesian updates, Brier/ECE). Neither imports a framework. Their
tests — `src/lib/risk/indicators.test.ts`, `src/lib/calibration/bayes.test.ts` —
encode the product rules from Tutorial 01: acceptance rate alone never raises a
level; fewer than five decisions means "not enough data".

**Step 6 — Study the JSONB normalization habit.** JSONB columns can come back from
the driver as a string or an object depending on driver/version. The single
normalizer in `src/features/decisions/checklist.ts`:

```ts
export function parseChecklist(raw: unknown): Record<string, unknown> {
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
}
```

Every consumer of `decision_logs.checklist` goes through it — no scattered
`JSON.parse` in UI code.

## 5. Real code from this repo

The schema's self-documenting header, from `src/lib/db/schema.ts`:

```ts
/**
 * Design notes:
 * - UUID primary keys (generated in PostgreSQL via gen_random_uuid()).
 * - Clerk is the identity provider: `users.clerkUserId` is the external identity link.
 *   No credentials are ever stored in this database.
 * - Organization isolation: every organization-scoped table carries `organizationId`
 *   so queries can filter server-side. Ownership (`userId`) is enforced in addition
 *   to organization membership.
 * - Timestamps: `createdAt` / `updatedAt` with timezone, defaulted in the database.
 * - Deletion behaviour: content tables cascade with their parent rows where the
 *   child has no meaning on its own (sessions, progress); audit logs restrict.
 */
```

Organization authorization, from `src/lib/auth/guards.ts`:

```ts
export async function assertOrganizationAccess(requestedClerkOrgId: string): Promise<SessionUser> {
  const session = await requireSession();
  if (!session.clerkOrganizationId || session.clerkOrganizationId !== requestedClerkOrgId) {
    throw new ForbiddenError();
  }
  return session;
}
```

The checklist as a typed single source of truth, from
`src/features/decisions/checklist.ts`:

```ts
export const CHECKLIST_ORDER = [
  "independentlyReviewed",
  "evidenceChecked",
  "alternativesConsidered",
  "missingInformationIdentified",
  "contradictoryEvidenceConsidered",
  "consequencesEvaluated",
  "expertiseConsulted",
] as const;
```

The wizard, the review screens, and the risk engine all read this one array — a
new checklist step cannot silently diverge between features.

The fail-closed page wiring, from `src/app/(app)/dashboard/page.tsx`:

```tsx
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  const data = await getUserDashboard(session);
```

And audit logging that never blocks the user, from `src/lib/auth/guards.ts`:

```ts
export async function recordAudit(entry: { /* ... */ }): Promise<void> {
  try {
    const db = getDb();
    await db.insert(auditLogs).values({ /* ... */ });
  } catch {
    // Audit logging must not break the primary operation.
  }
}
```

## 6. Why key decisions were made

**Guards as the only gate.** Centralizing identity and authorization in
`src/lib/auth/guards.ts` means an auditor reads one file to answer "who can touch
this data?" (Tutorial 02's A6 did exactly that). Hiding navigation is explicitly
*not* access control here.

**Clerk-verified org checks, not mirror-table checks.** The mirror enables SQL joins
for aggregates, but `assertOrganizationAccess` compares Clerk session values. If the
mirror were ever wrong, it could skew analytics — it could never widen access.

**Ownership *and* organization filters.** Personal data (`decision_logs`) filters on
`userId`; org data filters on `organizationId`; the schema note says both are
enforced "in addition" to each other. Two independent constraints for two independent
questions: *is it yours?* and *is it your org's?*

**Server-side grading.** Assessment answer keys never ship to the client; scores are
computed in services (`src/features/assessments/service.ts`). A client-side grader
would be trivially cheatable and would leak the answer key.

**UUIDs from the database, not the app.** `gen_random_uuid()` defaults keep ID
generation in one place, survive concurrent writers, and avoid the app generating
IDs it then fails to persist.

**Cascades matched to meaning.** Sessions and progress rows are meaningless without
their parent user, so they cascade; audit logs must survive deletion, so they
restrict. The header documents the rule so future tables inherit it consciously.

## 7. Expected result

- You can produce the layer diagram from memory and place any file in the repo on it.
- You can trace both the write path (wizard → action → service → Drizzle → audit)
  and the read path (route handler → guard → filtered query → `routeError`).
- You can explain each schema design rule and the failure it prevents.
- You know where the product's safety rules live as executable code (pure cores +
  their tests), not just as prose.

## 8. Common mistakes

- **Putting authorization only in the layout.** `AppLayout` guards page *rendering*;
  route handlers and server actions are separate entry points that must run the same
  guards. Never assume "the layout would have stopped them."
- **Trusting client-submitted scores or statuses.** Derived values (verification
  status, scores) are computed server-side from persisted facts.
- **Querying org tables without `assertOrganizationAccess`.** The org column existing
  is not a filter; the assertion is the filter.
- **`JSON.parse` on JSONB ad hoc.** Use `parseChecklist`; driver behavior varies and
  the normalizer encodes the safe fallbacks.
- **Importing services into client components.** Everything under `src/features/`
  and `src/lib/` that matters is `server-only`; the build will stop you, but design
  so you never try.

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `403 forbidden` from an API you expected to pass | `assertOrganizationAccess` mismatch — you are not acting inside the requested Clerk org. Check active organization. |
| `503 auth_not_configured` | Guard threw `AuthConfigError` (missing keys) — see Tutorial 03's troubleshooting table. |
| `DATABASE_URL is not configured` thrown mid-request | `getDb()` was reached without env config; this is the lazy client protecting `next build`, not a bug. |
| Checklist fields missing on a detail view | Raw JSONB reached the UI un-normalized; route it through `parseChecklist`. |
| Risk indicator shows "not enough data" | Correct behavior below the 5-decision minimum window — encoded in `src/lib/risk/indicators.ts` and its tests. |
| Circular import between a page and a service | You let an inner layer import outward; move the shared type or helper down a layer (`src/lib/`). |

## 10. Hands-on exercise

1. **Sequence the export path.** Draw the full flow for
   `GET /api/decisions/export` (route file: `src/app/api/decisions/export/route.ts`):
   proxy matcher → route handler → guard → service → CSV response → audit entry.
   Annotate which layer validates, which authorizes, which persists.
2. **Concern-ownership table.** For the four concerns below, write the owning file:
   external-input validation; page-level identity; organization authorization;
   checklist semantics. (Answers to verify against: `src/lib/validation/`,
   `src/lib/auth/guards.ts` + `(app)/layout.tsx`, `assertOrganizationAccess`,
   `src/features/decisions/checklist.ts`.)
3. **Schema reasoning.** Pick three of the twelve tables and explain, citing the
   schema header comments, why each has the keys, mirrors, and cascade behavior it
   has.
4. **Pure-core proof.** Run `npx vitest run` and read one test case in
   `src/lib/risk/indicators.test.ts`; confirm the test encodes one of the two product
   rules from Tutorial 01.

## 11. Knowledge-check questions

1. Why does `assertOrganizationAccess` compare Clerk session values instead of
   trusting `organization_members`?
2. A developer adds a new API route that queries `decision_logs` directly with only a
   `userId` filter. Which architectural rules does this violate, and where are they
   enforced?
3. What are the two independent constraints on personal data rows, and what distinct
   question does each answer?

*(Answers: 1. Clerk is the membership source of truth; the DB mirror is
analytics-only and could be stale — authorization must fail against the verified
session, never a cache. 2. It bypasses the service layer (bypassing Zod validation
and audit logging) and uses ownership-only filtering where org rules may also apply;
enforcement points are `src/lib/auth/guards.ts` for authz, `src/lib/validation/` for
input, `respond.ts` for error mapping — and code review of the layer rules. 3.
Ownership (`userId`) answers "is this the signed-in user's own record?"; organization
(`organizationId` + `assertOrganizationAccess`) answers "is this within the
Clerk-verified active organization?".)*

## 12. Completion checklist

- [ ] You can draw the layer diagram and state the dependency direction rule.
- [ ] You traced a write path and a read path including every checkpoint.
- [ ] You mapped all twelve tables to their feature purposes.
- [ ] You read `guards.ts` end to end and can describe each exported function's
      contract.
- [ ] You can name the two pure cores and the product rules their tests encode.
- [ ] You completed the export-path sequence exercise.

## 13. Links to official docs

- Next.js (route handlers, server actions, caching and `dynamic`): https://nextjs.org/docs
- React (Server Components data flow): https://react.dev
- Clerk (organizations, sessions, webhooks): https://clerk.com/docs
- Drizzle ORM (schema, relations, queries): https://orm.drizzle.team
- Neon (schema management, pooling): https://neon.com/docs
- Vercel (production deployment of this architecture): https://vercel.com/docs

## 14. Next tutorial

This closes the seven-part foundation. Continue with **Tutorial 08 — Creating the
Neon PostgreSQL Database**
(`education/tutorials/08-creating-the-neon-postgresql-database.md`), the first
implementation part of the 26-part series (see the documentation map in
`README.md`). Everything you learned in Parts 01–07 is the prerequisite vocabulary
for it.
