# Part 18 — Implementing Audit Logs and Data Exports

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Parts 14–17 built the analytical surfaces. Along the way, nearly every feature quietly called one
small helper — `recordAudit` in `src/lib/auth/guards.ts` — and two routes hand users their data
back as CSV. This part documents both: the `audit_logs` table and its best-effort write path, plus
the two export routes with very different scopes:

- `/api/decisions/export` — the signed-in user's **own** decision records, filtered by the same
  query schema as the decision list (owner-scoped).
- `/api/organizations/[id]/export` — **aggregate** org metrics only, after verifying the caller
  belongs to that organization.

## Learning objectives

1. Implement the `audit_logs` table (Drizzle) and a `recordAudit` helper that can never break the
   operation it accompanies.
2. Enumerate the five audit actions currently written and where each is triggered.
3. Build a CSV export endpoint with correct escaping, a dated `content-disposition` header and an
   audit entry of its own.
4. Explain why the two export routes have different authorization models — and why the org export
   ships metrics, never member rows.
5. Query audit logs with SQL for compliance review (there is no audit UI in this build — being
   honest about that is part of the design).

## Prerequisites

- Parts 5–9 (guards, `requireSession`, Drizzle schema and queries).
- Part 17 (org analytics — the org export reuses `getOrganizationAnalytics`).
- The decision list query schema (`decisionListQuerySchema` in `src/lib/validation/schemas.ts`).

## Concepts in plain English

**Audit logs are a safety net, not a feature.** An audit entry answers "who did what, when" after
the fact — for incident review, compliance questions or debugging. The table stores: who
(`userId`), in which organization context (`organizationId`), what (`action`), on what kind of
thing (`resourceType`), optionally which one (`resourceId`), plus a JSONB `metadata` bag and a
timestamp.

**Best-effort by contract.** `recordAudit` wraps its insert in `try/catch` and swallows failures:
*"Audit logging must not break the primary operation."* If the audit insert fails — connection
glitch, schema drift — the user's decision still saves. Losing an audit line is acceptable;
losing the user's work to a logging bug is not. This is a deliberate trade-off: the log is not a
transactional guarantee, and anything needing guaranteed capture belongs in a different mechanism.

**Two exports, two trust boundaries.** Your own decisions are yours — the decision export returns
full rows (title, recommendation, reasoning) for `userId = session.dbUserId` only. An organization
export is different: many people, so it returns only aggregate metrics (counts, rates, averages,
per-category totals) — the same numbers the org dashboard shows — after `assertOrganizationAccess`
proves the caller's active Clerk organization matches the requested one.

**CSV correctness.** Fields containing commas, quotes or newlines must be quoted with embedded
quotes doubled. The decision export implements exactly that minimal escaping; both routes set
`content-type: text/csv; charset=utf-8` and an `attachment` disposition with today's date in the
filename.

## Step-by-step instructions

**Step 1 — Create the table.**
In `src/lib/db/schema.ts`, define `auditLogs` on the `audit_logs` table: UUID primary key with
`gen_random_uuid()` default, nullable `userId` and `organizationId` (both foreign keys with
`onDelete: "set null"` — audit rows must survive user/organization deletion), `action`
varchar(80), `resourceType` varchar(60), nullable `resourceId` UUID, nullable `metadata` JSONB,
and a timezone-aware `createdAt` defaulting to now. Add indexes on `userId` and `createdAt` — the
two lookup axes ("what did this user do", "what happened recently"). Push it with
`npm run db:push` (or generate + migrate).

**Step 2 — Write the helper once, in the guards module.**
`recordAudit` in `src/lib/auth/guards.ts` accepts a nullable session (some call sites log before a
session exists), the action, resource type, optional resource id and optional metadata. It inserts
with `userId: entry.session?.dbUserId ?? null` and `organizationId: entry.session?.organizationId ??
null`, and catches everything.

**Step 3 — Instrument the features.**
The repository currently writes five audit actions:

| action | where | resourceType |
|--------|-------|--------------|
| `decision.create` | decision creation (`src/features/decisions/service.ts`) | `decision_log` |
| `decision.update` | decision update (same file, with `resourceId`) | `decision_log` |
| `decision.export` | CSV export of decisions (`exportDecisionsCsv`) | `decision_log` |
| `assessment.submit` | `gradeAndSave` (Part 16) | `assessment` |
| `training.session` | `submitTrainingSession` (Part 16) | `training_session` |

Each call passes useful `metadata` — for example `{ assessmentType, score, total }` and
`{ scenarioSlug, score }` — so compliance review does not need joins for the common questions.

**Step 4 — Build the decision export route.**
`src/app/api/decisions/export/route.ts`: `requireSession()`, parse the query string with
`decisionListQuerySchema.safeParse` (falling back to `{ page: 1 }` when invalid — the export
filters are optional), delegate to `exportDecisionsCsv(session, query)` and return the CSV with
headers. The service function reuses the list filters (category, impact, decision, `from`, `to`
with an end-of-day upper bound), fetches **all** matching rows (not just a page), builds the
header `id,date,title,category,impact,ai_recommendation,human_decision,verification_status,
risk_level,human_reasoning`, escapes every field, records `decision.export` and returns the string.

**Step 5 — Build the org export route.**
`src/app/api/organizations/[id]/export/route.ts`: await the route `params` (a `Promise` in this
Next.js version), call `assertOrganizationAccess(id)` — which `requireSession()`s and throws
`ForbiddenError` unless the session's active Clerk organization equals the requested id — then
call `getOrganizationAnalytics(session, {})` and emit a two-section CSV: a `metric,value` section
(members, active_users, decisions, full_checklist_rate, training_sessions, avg_training_score,
assessments_taken, avg_assessment_score, overall_risk_level) followed by a `category,count`
section, one row per category. No individual decisions, no reasoning text, no per-member rows.

**Step 6 — Wire the UI buttons.**
The organization page header already links to the org export with `download`; the decisions
history page links to `/api/decisions/export` the same way. Plain anchors are enough because the
browser handles the attachment header.

**Step 7 — Review the logs.**
There is no audit UI in v0.1.0. Review logs directly with SQL, for example:

```sql
-- recent actions across the deployment
SELECT created_at, action, resource_type, metadata FROM audit_logs ORDER BY created_at DESC LIMIT 50;

-- one member's trail
SELECT created_at, action, metadata FROM audit_logs WHERE user_id = $1 ORDER BY created_at;
```

## Real code excerpts

The helper — `src/lib/auth/guards.ts`:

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
```

The table — `src/lib/db/schema.ts` (abridged):

```ts
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    action: varchar("action", { length: 80 }).notNull(),
    resourceType: varchar("resource_type", { length: 60 }).notNull(),
    resourceId: uuid("resource_id"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_user_idx").on(t.userId),
    index("audit_logs_created_idx").on(t.createdAt),
  ],
);
```

The owner-scoped export — `src/app/api/decisions/export/route.ts` (full file):

```ts
import { requireSession } from "@/lib/auth/guards";
import { routeError } from "@/lib/api/respond";
import { exportDecisionsCsv } from "@/features/decisions/service";
import { decisionListQuerySchema } from "@/lib/validation/schemas";

/** CSV export of the signed-in user's own decisions (never another member's). */
export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const parsed = decisionListQuerySchema.safeParse(Object.fromEntries(url.searchParams));
    const query = parsed.success ? parsed.data : { page: 1 };
    const csv = await exportDecisionsCsv(session, query);
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="greymatter-decisions-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return routeError(error);
  }
}
```

CSV escaping — `src/features/decisions/service.ts` (`exportDecisionsCsv`):

```ts
const escape = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
```

The org export's authorization and shape — `src/app/api/organizations/[id]/export/route.ts`
(abridged):

```ts
const { id } = await params;
await assertOrganizationAccess(id);
const session = await requireSession();
const analytics = await getOrganizationAnalytics(session, {});

const lines: string[] = [];
lines.push("metric,value");
lines.push(`members,${analytics.members}`);
/* ... full_checklist_rate, training/assessment aggregates, overall_risk_level ... */
lines.push("category,count");
for (const c of analytics.decisionsByCategory) {
  lines.push(`${c.category},${c.count}`);
}
```

## Why key decisions were made

**Best-effort logging.** The audit trail is an *additive* safety property. Making it transactional
with the primary write would couple two unrelated failure domains and let a logging outage take
down decision capture. The `try/catch` with a comment is the contract made visible.

**`onDelete: "set null"` on both foreign keys.** Deleting a user or organization must not cascade
into deleting history — the whole point of an audit trail is that it outlives the entities it
describes. Nullable actor columns plus the action/metadata payload keep those rows interpretable.

**Exports reuse existing authorization and query logic.** The decision export filters through
`decisionListQuerySchema` — the same schema the list page uses — and the org export reuses
`assertOrganizationAccess` + `getOrganizationAnalytics`. One rulebook per concern; no parallel
filter implementations to drift.

**The org export ships only what the dashboard shows.** Because `getOrganizationAnalytics`
returns aggregate metrics by construction, the export cannot leak member rows without someone
first weakening the service. Data-shape guarantees beat remember-to-strip checklists.

**Exports are audited too.** `decision.export` records who pulled a decision dataset and when —
the moment data leaves the system is precisely when an audit entry matters most.

**No audit UI (yet).** Building a log viewer before the log has consumers would be speculative
surface area; the table plus SQL access covers v0.1.0's compliance needs, and a UI can be added
without schema changes.

## Expected result

- Every decision create/update, assessment submit, training session and decision export writes an
  `audit_logs` row with the actor, organization context and metadata.
- `GET /api/decisions/export?category=medical` downloads
  `greymatter-decisions-YYYY-MM-DD.csv` containing only the caller's rows matching the filter;
  reasoning text containing commas or quotes round-trips intact.
- `GET /api/organizations/{clerkOrgId}/export` downloads
  `greymatter-org-YYYY-MM-DD.csv` with the `metric,value` and `category,count` sections.
- A request for another organization's id returns the `forbidden` shape from `routeError`.
- A deliberate failure of the audit insert (e.g., rename the table in a scratch DB) leaves the
  primary operation succeeding.

## Common mistakes

- **Making audit writes mandatory.** `await`-ing without the try/catch — or rethrowing "to be
  safe" — turns a logging hiccup into a lost user decision. The catch is the feature.
- **Cascading deletes on the audit table.** `onDelete: "cascade"` would destroy history when a
  user is removed; use `set null`.
- **Hand-building CSV rows without escaping.** A reasoning note like `Accepted, after review`
  silently shifts columns. Route every field through the `escape` helper.
- **Forgetting `await params`.** In this Next.js version route context params are a `Promise`;
  reading properties off it directly yields `undefined` and 403s everywhere.
- **Adding per-member rows to the org export "to make it more useful".** That breaks the
  aggregate-only privacy posture documented on the dashboard and in the service header.
- **Logging sensitive content in `metadata`.** Metadata holds ids, slugs and scores — not decision
  text. The audit table is read by more people than the feature tables.

## Troubleshooting

- **No audit rows appear** — the writes are best-effort by design, so failures are silent. Verify
  the table exists (`npm run db:push`), confirm you are calling `recordAudit` *after* the session
  is loaded, and check that the insert's table name matches.
- **Export downloads an HTML error page** — the route threw; inspect the response status (401
  unauthenticated, 403 org mismatch, 500 database). `routeError` maps the `ForbiddenError` from
  `assertOrganizationAccess`.
- **CSV rows misaligned in a spreadsheet** — one field contained a quote/comma/newline and was not
  escaped; ensure the export path went through `escape` for *every* column, including nullable
  ones.
- **Org export returns metrics but `decisions` is 0** — no decisions were recorded while that
  organization was active in the 90-day window; the window is the dashboard's 90 days, and
  decisions recorded without the org active do not count.
- **Timestamps look off** — `createdAt` is timezone-aware; compare in SQL with `now()` rather than
  naive string parsing.

## Hands-on exercise

Add an audit entry to a write path that lacks one (exercise in a branch):

1. Find a mutation that currently does not call `recordAudit` (for example a profile or settings
   update — inventory the call sites first with `grep -rn "recordAudit" src`).
2. Choose an action name that follows the existing `noun.verb` convention and a matching
   `resourceType`; pass metadata that helps a future reviewer without embedding sensitive text.
3. Confirm the call is inside the same server context as the mutation (not the client), and that
   it cannot throw.
4. Exercise the path in the running app, then verify the row with the SQL from Step 7.
5. Add the new action to the table in this tutorial's "five audit actions" list and note the date
   — keeping this inventory current is part of the exercise.

## Knowledge-check questions

1. Why is `recordAudit` best-effort rather than transactional, and what is deliberately sacrificed?
2. How do the two export routes differ in authorization *and* in payload shape?
3. Why do `audit_logs.userId` and `organizationId` use `onDelete: "set null"` instead of cascade?

*(Answers: 1. A logging failure must never block or roll back the user's primary operation; the
trade-off is that the audit trail is not a guaranteed record — an outage can drop audit lines.
2. The decision export requires only a session and returns the caller's own full decision rows
(title, recommendation, reasoning) with list filters; the org export additionally requires
`assertOrganizationAccess` and returns aggregate metrics and category counts only — never member
rows. 3. Audit history must outlive deleted users/organizations; nulling the actor keeps the
action record instead of destroying it.)*

## Completion checklist

- [ ] `audit_logs` table created with nullable actor foreign keys, metadata JSONB and user/created
      indexes.
- [ ] `recordAudit` catches every failure and is called with a session-or-null.
- [ ] All five actions (`decision.create`, `decision.update`, `decision.export`,
      `assessment.submit`, `training.session`) write rows with useful metadata.
- [ ] `/api/decisions/export` is owner-scoped, applies the shared query schema, escapes CSV fields
      and sets the attachment headers.
- [ ] `/api/organizations/[id]/export` passes `assertOrganizationAccess` and ships aggregate
      metrics only.
- [ ] You can review entries with SQL and know there is no audit UI in this build.

## Official docs

- Vitest — https://vitest.dev
- Playwright — https://playwright.dev
- shadcn/ui Chart — https://ui.shadcn.com/docs/components/chart
- Next.js — https://nextjs.org/docs
- Drizzle ORM — https://orm.drizzle.team

## Next tutorial

Part 19 — **Testing the Application**: the Vitest unit suite (26 tests across three files) and
the Playwright end-to-end specs, including how the public/fail-closed tests run without Clerk
credentials and what the authenticated template requires.
