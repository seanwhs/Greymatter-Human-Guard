# Part 17 — Developing Organizational Analytics

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Part 16 added assessments and training games; the underlying records now exist. This part builds
the two analytics surfaces that consume everything: the **personal dashboard data**
(`getUserDashboard`) and the **organization dashboard** (`getOrganizationAnalytics`), both in
`src/features/analytics/service.ts`, plus the pages and charts that render them:
`src/app/(app)/analytics/page.tsx` (indicator cards with formulas and a methodology accordion),
`src/app/(app)/organization/page.tsx` (org aggregates with a privacy-by-design alert) and
`src/components/dashboard/category-chart.tsx` (a recharts bar chart through the shadcn chart
wrapper). Supporting API routes: `/api/analytics/overview`, `/api/analytics/indicators`,
`/api/organizations`, `/api/organizations/[id]/members` and the CSV export covered in Part 18.

## Learning objectives

1. Implement `getUserDashboard` — totals, full-checklist rate, latest assessment, training
   aggregates, module progress and the Part-14 risk indicators over a 30-day window.
2. Implement `getOrganizationAnalytics` with a 90-day window, optional `from/to/category/riskLevel`
   filters, member-scope aggregates and a decisions-by-category breakdown.
3. Enforce the privacy posture: aggregates only, individual decision rows never exposed to other
   members, membership resolved from Clerk.
4. Render the analytics pages with `RiskBadge`, stat cards and the recharts-based
   `CategoryBarChart`.
5. Expose the analytics through REST routes that apply the same guards as the pages.

## Prerequisites

- Part 14 (the indicator engine and its `DecisionFact` shape) and Part 16 (assessment and
  training records).
- Drizzle aggregate helpers: `count`, `avg`, `inArray`, `gte`, `sql` fragments.
- The shadcn/ui chart primitive (`src/components/ui/chart`) and recharts basics.

## Concepts in plain English

**Two dashboards, one engine.** Both dashboards end at the same place: they turn rows into
`DecisionFact` objects and call `computeRiskIndicators`. The personal view uses a 30-day window of
the signed-in user's decisions; the organization view uses a 90-day window of *all* decisions
recorded with that organization active.

**Aggregate-only privacy.** The organization dashboard answers "how does our verification *process*
look?" — never "what did member X decide?". The service description says it plainly: it aggregates
*process* metrics only and never exposes another member's decision details. The page reinforces
this with a "Privacy by design" alert. Concretely, the org query selects only the columns needed
for aggregation (decision, impact, category, checklist, the reasoning/evidence columns read as
presence flags, date) — decision *titles* and AI recommendations are never selected for the org
path, and the reasoning/evidence text is consumed only as `Boolean(...)` values, never exposed.

**Clerk is the source of truth.** `getOrganizationAnalytics` refuses to run without an active
organization (`session.clerkOrganizationId` and `session.organizationId`), and membership counts
come from the `organization_members` mirror table — used for *joins and counts only*, never as an
authorization decision (that is `assertOrganizationAccess`'s job, see Part 18).

**Filters without injection.** The optional `from`, `to`, `category` and `riskLevel` filters are
applied as parameterized Drizzle conditions; malformed dates are ignored rather than trusted.

**The chart.** `CategoryBarChart` wraps a recharts `BarChart` in the shadcn `ChartContainer` with
a typed `ChartConfig` (`count: { label: "Decisions", color: "var(--chart-1)" }`) so the bar colour
follows the theme.

## Step-by-step instructions

**Step 1 — Build the personal dashboard service.**
`getUserDashboard(session)` runs four queries plus the indicator computation:

1. Total decision count for the user (`count()` on `decision_logs`).
2. `getRecentFacts(session, 30)` from the decisions service; count facts with every checklist key
   true to get `fullChecklistRate`.
3. The latest assessment row (`orderBy(desc(completedAt)).limit(1)`).
4. Training aggregate (`count()` + `avg(score)`) and `userProgress` rows filtered to
   `status === "completed"` for `modulesCompleted` (against `MODULES.length` from
   `src/content/modules.ts`).

Then call `computeRiskIndicators(recentFacts, 30)` and return the `UserDashboard` object with
`risk: { overall, indicators, windowDays: 30 }`.

**Step 2 — Normalize the org facts.**
The org path cannot assume the JSONB checklist is well-formed, so `normalizeChecklist(raw)` runs
`parseChecklist` and coerces every key to a definite boolean before building `DecisionFact`
objects.

**Step 3 — Implement the org aggregates.**
`getOrganizationAnalytics(session, filters)`:

1. Guard: throw `"No active organization"` when either org id is missing.
2. Window: default 90 days; `filters.from` (if parseable) replaces the start; `filters.to` (if
   parseable) becomes an end-of-day upper bound via a `sql` fragment.
3. Decision filters: `organizationId` equality plus `gte(decisionDate, since)`, optional category
   and riskLevel equality.
4. Select the aggregation-only columns, map rows to facts, derive `activeUsers` as the size of the
   distinct-`userId` set, count members from `organizationMembers`, and — when the member id list
   is non-empty — aggregate training sessions/average score and assessments taken/average score
   with `inArray(... , ids)`.
5. Build `decisionsByCategory` by counting rows per category in a `Map`.
6. Call `computeRiskIndicators(facts, windowDays)` and return the result object, ending with a
   fixed `note` string: *"These are process metrics over documented verification activity for this
   organization's decisions within the window. They describe workflow patterns — not individual
   people."*

**Step 4 — Render the analytics page.**
`src/app/(app)/analytics/page.tsx` (`dynamic = "force-dynamic"`) calls `requireSession()` then
`getUserDashboard(session)`. It renders:

- A "How to read these indicators" alert restating the reading rules (workflow property, not a
  diagnosis; acceptance rate alone never raises a level; below five decisions the result is "not
  enough data" by design).
- The overall level row with `RiskBadge level={data.risk.overall}` and the decision count in
  window.
- One card per indicator: title from `ind.type.replace(/_/g, " ")`, a `RiskBadge` per severity,
  the description, the supporting observations list (plus sample size and window rows), the
  formulas list rendered as `<code>` chips, and — only when severity is not `low` — the
  interventions list.
- A collapsible "Methodology notes" accordion pointing at `src/lib/risk/indicators.ts` and the
  tested acceptance-rate constraint.

**Step 5 — Build the chart component.**
`src/components/dashboard/category-chart.tsx` is a `"use client"` component: define `config`
with `satisfies ChartConfig`, wrap `BarChart` in `ChartContainer className="h-64 w-full"`, add
`CartesianGrid vertical={false}`, `XAxis dataKey="category"` (capitalized), `YAxis
allowDecimals={false}`, `ChartTooltip content={<ChartTooltipContent />}` and a `Bar dataKey="count"
fill="var(--color-count)" radius={6}`.

**Step 6 — Render the organization page.**
`src/app/(app)/organization/page.tsx` reads `searchParams` (a `Promise` in this Next.js version)
for the optional filters, and first checks `session.clerkOrganizationId`/`session.organizationId`.
Without an organization it returns a "No active organization" card explaining exactly how to
create one in the Clerk Dashboard, switch to it via the account menu, and noting that personal
analytics remain fully available and that decisions recorded *with* an organization active count
toward its aggregates while those recorded without one stay private. With one, it fetches
analytics + `listOrganizationMembers(session.clerkOrganizationId)` and renders:

- `PageHeader` (description = `analytics.note`) with an "Export CSV" button linking to
  `/api/organizations/{clerkOrganizationId}/export`.
- Four `StatCard`s: Members ("Clerk-verified membership"), Active users (window), Decisions
  recorded, Full checklists ("All seven verification steps").
- "Decisions by category" card with `CategoryBarChart` (or an empty-state message).
- "Aggregate risk level" card with `RiskBadge` and copy repeating that the same ethical
  constraints apply, plus training/assessment stat cards.
- The "Privacy by design" alert and the members table (name, email, role badge, join date), with
  an honest empty-state: membership mirrors when members use the app with the organization active.

**Step 7 — Expose the REST routes.**
`/api/analytics/overview` returns `getUserDashboard(session)`. `/api/analytics/indicators` takes a
`windowDays` query param clamped to 7–365 (default 30), calls `getRecentFacts` +
`computeRiskIndicators` directly, and returns `{ overall, windowDays, indicators }`.
`/api/organizations` returns the caller's active-org context. `/api/organizations/[id]/members`
verifies the requested id equals the session's active org and returns the member list. All use
`routeError` for error shaping.

## Real code excerpts

The privacy posture in the service header — `src/features/analytics/service.ts`:

```ts
/**
 * Analytics service — personal dashboard and organization dashboard.
 *
 * The organization dashboard aggregates *process* metrics only. It never
 * exposes another member's decision details; individual rows stay private to
 * their owner.
 */
```

The org guard and window — `src/features/analytics/service.ts`:

```ts
if (!session.clerkOrganizationId || !session.organizationId) {
  throw new Error("No active organization");
}
const windowDays = 90;
const since = new Date();
since.setDate(since.getDate() - windowDays);
if (filters.from && !Number.isNaN(Date.parse(filters.from))) {
  since.setTime(Date.parse(filters.from));
}
```

Facts from org rows — `src/features/analytics/service.ts` (abridged):

```ts
const facts: DecisionFact[] = rows.map((r) => ({
  humanDecision: r.humanDecision as DecisionFact["humanDecision"],
  impact: r.decisionImpact as DecisionFact["impact"],
  checklist: normalizeChecklist(r.verificationChecklist),
  hasHumanReasoning: Boolean(r.humanReasoning),
  hasSupportingEvidence: Boolean(r.supportingEvidence),
  date: r.decisionDate.toISOString().slice(0, 10),
}));
const activeUsers = new Set(rows.map((r) => r.userId)).size;
```

Member-scoped aggregates (abridged) — `src/features/analytics/service.ts`:

```ts
if (ids.length > 0) {
  const [tAgg] = await db
    .select({ sessions: count(), avgScore: avg(trainingSessions.score) })
    .from(trainingSessions)
    .where(inArray(trainingSessions.userId, ids));
  trainingSessionsCount = tAgg?.sessions ?? 0;
  avgTrainingScore = tAgg?.avgScore ? Number(tAgg.avgScore) : 0;
  /* ... same pattern for assessments ... */
}
```

The chart — `src/components/dashboard/category-chart.tsx`:

```tsx
const config = {
  count: { label: "Decisions", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function CategoryBarChart({ data }: { data: Array<{ category: string; count: number }> }) {
  return (
    <ChartContainer config={config} className="h-64 w-full">
      <BarChart data={data} margin={{ left: -20 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="category" tickLine={false} axisLine={false} tickMargin={8} className="capitalize" />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Bar dataKey="count" fill="var(--color-count)" radius={6} />
      </BarChart>
    </ChartContainer>
  );
}
```

The window-clamped indicators API — `src/app/api/analytics/indicators/route.ts`:

```ts
const windowDays = Math.min(Math.max(Number(url.searchParams.get("windowDays") ?? 30), 7), 365);
const facts = await getRecentFacts(session, windowDays);
const indicators = computeRiskIndicators(facts, windowDays);
return json({ overall: overallRiskLevel(indicators), windowDays, indicators });
```

## Why key decisions were made

**One indicator engine for both scopes.** Reusing `computeRiskIndicators` means the organization
inherits — unchanged and for free — every ethical constraint from Part 14: the sample-size guard,
the acceptance-rate rule and the transparent formulas. The organization page says this explicitly
in the aggregate-risk card. Two bespoke org heuristics would have meant two rulebooks to audit.

**90 days for orgs, 30 for individuals.** Organizations accumulate decisions more slowly than
active individuals produce them, and the five-decision minimum bites fast; the wider window keeps
org dashboards above the sample floor more often. Both windows are reported in the payload
(`windowDays`) and shown in the UI ("Last 90 days").

**Selecting only aggregation columns.** The org query omits `decisionTitle` and
`aiRecommendation` entirely; the `humanReasoning`/`supportingEvidence` columns are fetched but
consumed only as `Boolean(...)` presence flags for the indicator engine, never returned as text.
What is never fetched can never leak into a response — a stronger guarantee than remembering to
strip fields later.

**Counts and averages as the only member-scoped numbers.** Training and assessment aggregates use
`count()` and `avg()` over member ids — no per-member rows, no leaderboards. This is the
"aggregate metrics only" stance the export API (Part 18) also follows.

**The no-organization state teaches instead of blocking.** The empty state explains the Clerk
steps and, crucially, the data-sharing model (org-active decisions count in org aggregates;
private decisions stay private) so users can make an informed choice before their first org
decision.

**`RiskBadge` as a single source of styling.** `src/components/shared/risk-badge.tsx` maps all
five levels — including `insufficient_data` → "Not enough data" — to colour tokens, so every
surface (analytics cards, org card, dashboards) shows identical semantics for identical levels.

## Expected result

- `/analytics` shows the reading-guide alert, the overall level badge, six indicator cards (or the
  single `sample_size` card when under five decisions) with observations, sample size, window and
  formula chips, interventions only above `low`, and the methodology accordion.
- `/organization` without an active org shows the setup guidance card. With one, it shows the
  four stat cards, the category bar chart, the aggregate risk card and member table, plus the
  privacy alert; the header offers the CSV export.
- `/api/analytics/indicators?windowDays=100` returns indicators for a 100-day window;
  `?windowDays=999` is clamped to 365.
- `/api/organizations` returns `hasActiveOrganization: true/false` rather than leaking
  organization internals.
- No org-scoped response ever contains another member's decision title, recommendation or
  reasoning text.

## Common mistakes

- **Querying org decisions without the organization guard.** The service throws
  `"No active organization"`; catching it and rendering data anyway would break tenant isolation.
  Route the error to the no-org UI instead (the page checks the session before calling).
- **Scoping org aggregates to the *caller's* decisions.** The `decisionFilters` start from
  `eq(decisionLogs.organizationId, session.organizationId)` — organization-wide, not user-scoped.
  Adding `userId` here silently turns the org dashboard into a personal one.
- **Trusting `filters.from` blindly.** Unparseable dates are ignored by design; forcing
  `new Date(filters.from)` produces `Invalid Date` and a query that matches nothing.
- **Counting members from decision rows.** `members` comes from `organizationMembers`;
  `activeUsers` (distinct decision authors in the window) is a different number and both appear on
  the page side by side.
- **Rendering the chart on the server.** `CategoryBarChart` is `"use client"`; recharts needs the
  DOM. Import it from a server component — that works — but never mark the server page itself as
  a client component.
- **Forgetting `allowDecimals={false}`** — counts render as fractional ticks like 2.5.

## Troubleshooting

- **"No active organization" in the API but the page works** — the route runs the guard for every
  caller; that is correct behaviour for clients without an active Clerk organization.
- **Chart renders empty** — `decisionsByCategory` is `[]` when the window has no decisions; the
  page shows "No decisions in the window yet." instead of an empty axes box, so check that your
  copy keeps the conditional.
- **`avgScore` arrives as a string** — Drizzle's `avg()` returns a numeric string for some
  drivers; the service wraps it with `Number(...)` — keep that coercion.
- **Members table shows the empty-state** — membership mirrors lazily; members appear after they
  use the app with the organization active, exactly as the empty-state text says.
- **Indicator cards all show "Not enough data"** — fewer than five decisions in the window; log
  more decisions or widen `windowDays` (API) — the personal page always uses 30 days.

## Hands-on exercise

Add a `riskLevel` filter chip row to the organization page (UI exercise, no new backend):

1. Read `sp.riskLevel` from `searchParams` (already supported by the service filter).
2. Render four `Link` buttons (`low`, `moderate`, `elevated`, `high`) that navigate to
   `/organization?riskLevel=…`, preserving any existing `from`/`category` params, plus a "clear"
   link back to `/organization`.
3. Show the active filter as a `Badge` next to the page title.
4. Verify in the browser that a filtered view changes "Decisions recorded" and the category chart
   but leaves "Members" untouched — and explain in one sentence why member counts must not react
   to decision filters.

## Knowledge-check questions

1. Why does the org decision query omit `decisionTitle` and `aiRecommendation` from its select
   list, and why are the `humanReasoning`/`supportingEvidence` columns only read as booleans?
2. What is the difference between `members` and `activeUsers`, and where does each come from?
3. Which three ethical constraints from Part 14 does the organization dashboard inherit
   automatically, and why?

*(Answers: 1. Data never selected can never leak — the aggregate-only posture is auditable in the
query itself; the reasoning/evidence columns are needed for the indicators but only as presence
flags, so `Boolean(...)` keeps text out of the aggregation path. 2. `members` is the count of rows
in `organization_members` (Clerk-mirrored membership);
`activeUsers` is the number of distinct users with decisions in the window, derived from the
decision rows. 3. Behaviour-not-diagnosis wording, the acceptance-rate rule and the minimum-sample
`insufficient_data` guard — because both dashboards call the same `computeRiskIndicators` engine.)*

## Completion checklist

- [ ] `getUserDashboard` returns totals, latest assessment, training aggregate, module progress
      and 30-day indicators.
- [ ] `getOrganizationAnalytics` guards the active org, applies a 90-day window with optional
      filters, and returns aggregate-only metrics with the fixed `note` string.
- [ ] `/analytics` renders indicator cards with observations, sample size, window, formulas and
      conditional interventions, plus the methodology accordion.
- [ ] `/organization` handles the no-org state, shows the four stat cards, the category chart and
      the members table, and displays the privacy alert.
- [ ] `CategoryBarChart` uses the shadcn `ChartContainer` config pattern with theme tokens.
- [ ] `/api/analytics/overview`, `/api/analytics/indicators`, `/api/organizations`,
      `/api/organizations/[id]/members` all require a session and enforce org equality checks.

## Official docs

- Vitest — https://vitest.dev
- Playwright — https://playwright.dev
- shadcn/ui Chart — https://ui.shadcn.com/docs/components/chart
- Next.js — https://nextjs.org/docs
- Drizzle ORM — https://orm.drizzle.team

## Next tutorial

Part 18 — **Implementing Audit Logs and Data Exports**: the best-effort `recordAudit` pipeline
that has accompanied every feature so far, and the two CSV export routes — one owner-scoped, one
aggregate-only.
