> ✅ Verified against the implementation (v0.1.0).

# Tutorial 12 — Building the Main Dashboard

## 1. Where we are in the series

Tutorials 08–11 built the data layer and the access-control stack. This part
builds the first protected page: `/dashboard`, the screen every user lands on
after sign-in (Tutorial 10's `forceRedirectUrl="/dashboard"`). It is a server
component that calls `requireSession()` and one analytics service,
`getUserDashboard()`, and renders four stat cards plus two analysis cards —
automation-bias indicators and learning progress.

Next part: [13-implementing-decision-verification.md](./13-implementing-decision-verification.md) —
the feature whose records feed this dashboard's numbers.

## 2. Learning objectives

By the end of this tutorial you will be able to:

1. Explain why the dashboard is a server component marked
   `export const dynamic = "force-dynamic"`.
2. Describe what `getUserDashboard()` queries: totals, full-checklist rate,
   latest assessment, training aggregate, module progress, and risk indicators.
3. Trace how the 30-day window flows from `getRecentFacts()` into both the
   "last 30 days" stat hints and the risk-indicator engine.
4. Compose the page from the shared primitives: `PageHeader`, `StatCard`,
   `RiskBadge`, `Card`, and `Progress`.
5. State the privacy posture of dashboard analytics: personal by default,
   aggregate-only for organizations.

## 3. Prerequisites

- Tutorials 08–11 completed: database seeded, Clerk configured, you can sign in.
- Files quoted below: `src/app/(app)/dashboard/page.tsx`,
  `src/features/analytics/service.ts` (first section),
  `src/lib/risk/indicators.ts` (types only),
  `src/components/dashboard/app-sidebar.tsx` (nav entry).

## 4. Concepts in plain English

**Server-rendered, per request.** The page is an `async` React component that
runs on the server, queries PostgreSQL through Drizzle, and streams HTML. No
client data-fetching library, no loading spinners for the initial payload.
`dynamic = "force-dynamic"` tells Next.js not to attempt static prerendering —
the content depends on the *caller's session*, so caching it would be wrong.

**One service, one job.** All queries live in
`src/features/analytics/service.ts`. The page asks for a `UserDashboard` object
and renders it. This keeps the component free of SQL and the service free of
JSX, and lets the API route `/api/dashboard` reuse the exact same numbers.

**Facts, not judgments.** The risk card is deliberately framed as *process
feedback*: indicators are computed from your own recorded verification
behaviour over the last 30 days. The page copy says so, and one constraint is
enforced in the indicator engine: acceptance rate alone never raises a level.

**Personal first.** Everything on this page is scoped to `session.dbUserId`.
The organization dashboard (a separate feature) consumes aggregates only — the
service module's opening comment states: *It never exposes another member's
decision details; individual rows stay private to their owner.*

## 5. Step-by-step instructions

### Step 1 — Locate the route

The page lives at `src/app/(app)/dashboard/page.tsx`. The `(app)` route group
supplies the authenticated shell — `SidebarProvider`, `AppSidebar`, the header
with `UserButton` — from `src/app/(app)/layout.tsx` (Tutorial 11). The sidebar
nav entry comes from the `ITEMS` array in `src/components/dashboard/app-sidebar.tsx`:

```ts
{ href: "/dashboard", label: "Dashboard", icon: Gauge },
```

### Step 2 — Read the page skeleton

```tsx
export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  const data = await getUserDashboard(session);
  const firstName = session.displayName?.split(" ")[0] ?? "there";
  // ... render ...
}
```

Two awaits, then render. `requireSession()` (Tutorial 11) returns the
`SessionUser` — including `dbUserId`, the database UUID all queries filter on —
or redirects to `/sign-in`.

### Step 3 — Read the analytics service

`src/features/analytics/service.ts` runs six small queries per request:

1. Total decisions recorded (`count()` on `decision_logs` for this user).
2. Recent decision *facts* for a 30-day window via `getRecentFacts()` — from
   which both `decisionsLast30` and `fullChecklistRate` are derived:

   ```ts
   const recentFacts = await getRecentFacts(session, 30);
   const fullChecklist = recentFacts.filter((f) =>
     Object.values(f.checklist).every(Boolean),
   ).length;
   const fullChecklistRate = recentFacts.length > 0 ? fullChecklist / recentFacts.length : 0;
   ```

3. Latest assessment (most recent row in `assessments` by `completedAt`).
4. Training aggregate (`count()` plus `avg(score)` over `training_sessions`).
5. Module progress (rows in `user_progress`, counting `status === "completed"`).
6. The risk indicators themselves:

   ```ts
   const indicators = computeRiskIndicators(recentFacts, 30);
   ```

and returns the `UserDashboard` shape:

```ts
export interface UserDashboard {
  totals: {
    decisions: number;
    decisionsLast30: number;
    fullChecklistRate: number;
    modulesCompleted: number;
    modulesTotal: number;
  };
  latestAssessment: { type: string; score: number; total: number; completedAt: Date } | null;
  training: { sessions: number; avgScore: number };
  risk: { overall: string; indicators: Indicator[]; windowDays: number };
}
```

### Step 4 — Run it

```bash
npm run dev
```

Sign in and open `http://localhost:3000/dashboard`. With a fresh database you
should see zeros everywhere, "No assessment taken yet", "Try a scenario", and
risk indicators with `insufficient_data` severity (the indicator engine requires
a minimum sample — five decisions — before it will judge anything).

### Step 5 — Feed it real data

The dashboard consumes what the rest of the app produces:

- Record a decision in Decision Verification (Tutorial 13's wizard) →
  "Decisions recorded" and "Full checklists (30d)" move.
- Take an assessment → the "Latest assessment" card shows `score/total`.
- Play a training game → "Training sessions" and the average score appear.
- Open a learning module under `/learn` → "Modules completed" progress bar moves.

## 6. Code from the repository

### The page — `src/app/(app)/dashboard/page.tsx`

Header with the primary call to action:

```tsx
<PageHeader
  title={`Welcome, ${firstName}`}
  description="Your oversight practice at a glance. Indicators describe documented verification activity in the last 30 days — they are process feedback, not judgments about you."
>
  <Button asChild>
    <Link href="/decisions/new">
      <ClipboardCheck aria-hidden /> New verification
    </Link>
  </Button>
</PageHeader>
```

The four stat cards — plain values with contextual hints:

```tsx
<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
  <StatCard title="Decisions recorded" value={data.totals.decisions} hint={`${data.totals.decisionsLast30} in the last 30 days`} />
  <StatCard title="Full checklists (30d)" value={`${Math.round(data.totals.fullChecklistRate * 100)}%`} hint="All seven verification steps completed" />
  <StatCard
    title="Latest assessment"
    value={
      data.latestAssessment
        ? `${data.latestAssessment.score}/${data.latestAssessment.total}`
        : "—"
    }
    hint={data.latestAssessment ? data.latestAssessment.type : "No assessment taken yet"}
  />
  <StatCard
    title="Training sessions"
    value={data.training.sessions}
    hint={data.training.sessions > 0 ? `Average score ${Math.round(data.training.avgScore)}` : "Try a scenario"}
  />
</div>
```

Empty states are explicit (`"—"`, "No assessment taken yet") rather than blank.

### The indicator card

```tsx
<Card>
  <CardHeader className="flex-row items-center justify-between">
    <CardTitle>Automation-bias indicators (30 days)</CardTitle>
    <RiskBadge level={data.risk.overall} />
  </CardHeader>
  <CardContent className="space-y-4">
    {data.risk.indicators.map((ind) => (
      <div key={ind.type} className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium capitalize">
            {ind.type.replace(/_/g, " ")}
          </span>
          <RiskBadge level={ind.severity} />
        </div>
        <p className="text-xs text-muted-foreground">{ind.description}</p>
        {ind.interventions[0] && ind.severity !== "low" ? (
          <p className="text-xs text-primary">Suggested: {ind.interventions[0]}</p>
        ) : null}
      </div>
    ))}
    <p className="pt-2 text-xs text-muted-foreground">
      Computed from your own recorded decisions. Acceptance rate alone never raises a
      level; see the indicator explanations under Analytics.
    </p>
    <Button asChild variant="outline" size="sm">
      <Link href="/analytics">Full analytics <ArrowRight className="ml-2 size-3.5" /></Link>
    </Button>
  </CardContent>
</Card>
```

Each indicator row shows type, severity badge, description, and — when severity
is above `low` — the first suggested intervention. The engine behind it
(`src/lib/risk/indicators.ts`) exports the shared vocabulary:

```ts
export type RiskLevel = "low" | "moderate" | "elevated" | "high" | "insufficient_data";

export interface Indicator {
  // type, severity, description, interventions, supportingData, sampleSize, windowDays
}

export function computeRiskIndicators(facts: DecisionFact[], windowDays = 30): Indicator[] { /* ... */ }
export function overallRiskLevel(indicators: Indicator[]): RiskLevel { /* ... */ }
```

### The learning progress card

```tsx
<Card>
  <CardHeader>
    <CardTitle>Learning progress</CardTitle>
  </CardHeader>
  <CardContent className="space-y-4">
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">Modules completed</span>
      <span className="font-medium">
        {data.totals.modulesCompleted} / {data.totals.modulesTotal}
      </span>
    </div>
    <Progress
      value={
        data.totals.modulesTotal > 0
          ? (data.totals.modulesCompleted / data.totals.modulesTotal) * 100
          : 0
      }
    />
    <div className="flex flex-wrap gap-2 pt-2">
      <Button asChild size="sm" variant="outline">
        <Link href="/learn">Continue learning</Link>
      </Button>
      <Button asChild size="sm" variant="outline">
        <Link href="/calibration">Calibration Lab</Link>
      </Button>
      <Button asChild size="sm" variant="outline">
        <Link href="/training">Training games</Link>
      </Button>
    </div>
  </CardContent>
</Card>
```

`modulesTotal` comes from `MODULES.length` (`src/content/modules`) — content
lives in code, progress lives in PostgreSQL (the `user_progress` table from
Tutorial 09, with its `user_progress_user_module_uq` unique index).

## 7. Why key decisions were made

- **`force-dynamic` per page.** The dashboard is personal. Static prerendering
  would cache one user's numbers for everyone; forcing dynamic rendering makes
  the correctness rule mechanical rather than dependent on every developer
  remembering `noStore()`.
- **Aggregation in SQL, presentation in React.** `count()`/`avg()` run in
  Postgres; the service does only the arithmetic SQL cannot express cleanly
  (the checklist-rate ratio). Fewer rows over the wire, one round trip per stat.
- **A single 30-day facts window.** `getRecentFacts()` fetches one list of
  recent decisions and feeds three consumers: the `decisionsLast30` count, the
  full-checklist rate, and the indicator engine. Consistent windows by
  construction.
- **`insufficient_data` as a first-class level.** Judging someone's oversight
  practice from two decisions would be noise. The engine requires a sample
  before computing, and the dashboard honestly shows that state.
- **Aggregate-only organization analytics.** The service header comment draws
  the line: org dashboards consume aggregates, never member rows. This page
  inherits that posture by only ever reading the caller's own aggregates.
- **Hints instead of bare numbers.** Every `StatCard` pairs a value with its
  interpretation ("3 in the last 30 days", "All seven verification steps
  completed") — the difference between a dashboard and a spreadsheet.

## 8. Expected result

With a fresh account: welcome header with your first name, four stat cards at
zero (or "—"), the risk card showing indicators at `insufficient_data` with the
"process feedback" caption, learning progress `0 / 7` (the seven modules), and
no errors in the server console. After recording one decision with a complete
checklist: "Decisions recorded: 1", "Full checklists (30d): 100%", and the
indicator card still refuses to judge (sample below the minimum).

## 9. Common mistakes

1. **Reading `session.displayName` and assuming it is always set.** It is null
   until Clerk profile data syncs (Tutorial 10's `buildSessionUser` fills it);
   the page guards with `?? "there"`. Copy that pattern.
2. **Adding a new stat and forgetting the index.** Queries on `decision_logs`
   lean on `decision_logs_user_idx` and `decision_logs_created_idx` (Tutorial
   09). A new filter shape (e.g. by `riskLevel`) needs its index added in the
   schema first.
3. **Comparing `avgScore` without casting.** `avg()` returns a numeric that
   arrives as a string in the driver; the service normalizes with
   `Number(trainingAgg.avgScore)`. Reuse the returned field instead of re-reading
   raw aggregates in the page.
4. **Rendering the page as a client component "to use hooks".** The data is
   session-scoped server data. Interactive children (the wizard, later) can be
   client components; the dashboard itself stays on the server.
5. **Confusing `fullChecklistRate` with a quality score.** It is the share of
   recent decisions where all seven checklist steps were recorded — a *process*
   measure. The dashboard copy exists because this number invites
   misreading as "accuracy".
6. **Hardcoding `modulesTotal = 7`.** It is `MODULES.length` so content changes
   flow through automatically.

## 10. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Redirect loop or constant bounce to `/sign-in` | Stale/invalid Clerk cookie | Clear cookies, sign in again (Tutorial 10 troubleshooting) |
| `DATABASE_URL is not configured...` on `/dashboard` | Database env missing in this environment | Tutorial 08 Step 2; restart dev server after editing `.env.local` |
| All stats zero after recording decisions | Decisions recorded under a different account, or before the 30-day window (`decisionDate` in the past) | Check `decision_logs.user_id` matches `session.dbUserId`; check the decision date |
| `avgScore` renders e.g. `83.33333333333333` | Displaying the raw aggregate | Use `Math.round(...)` as the page does, or cast in the service |
| Progress bar stuck at 0 despite completed modules | `user_progress.completionStatus` not set to `"completed"` | Verify the module-progress update path; the dashboard counts only `"completed"` |
| Indicators all say `insufficient_data` | Fewer than the engine's minimum sample of decisions in the window | Record more decisions — by design, not a bug |

## 11. Hands-on exercise

1. Sign in and open `/dashboard`. Record the empty-state values you see.
2. Run `npm run db:studio` alongside; find the `user_progress` and
   `decision_logs` rows as you generate activity through the app.
3. Complete one learning module under `/learn` and confirm the progress card
   shows `1 / 7`.
4. In `src/features/analytics/service.ts`, change the
   `getRecentFacts(session, 30)` window to `getRecentFacts(session, 7)` in a
   scratch branch, restart, and observe which numbers move and which do not
   (hint: total decisions is independent of the window; the checklist rate and
   indicators are not). Revert.
5. Predict, then verify: with exactly one decision recorded, what severity does
   the overall risk badge show, and why?

## 12. Knowledge-check questions

1. Why is `export const dynamic = "force-dynamic"` load-bearing on this page,
   and what would break without it?
2. Name the three consumers of `getRecentFacts()`'s result inside
   `getUserDashboard()`.
3. What is the privacy rule for organization analytics, and where in the
   service file is it stated?

## 13. Completion checklist

- [ ] `/dashboard` renders for a signed-in user with empty-state zeros.
- [ ] You can list the six queries `getUserDashboard()` performs.
- [ ] Recording activity (a module, an assessment, a training session) moves the
      corresponding card.
- [ ] You can explain `insufficient_data` and the minimum-sample rule.
- [ ] You know why aggregates — not rows — are the unit of organization
      analytics.
- [ ] The page is composed from `PageHeader`, `StatCard`, `RiskBadge`, `Card`
      and `Progress` without bespoke styling for the shell.

## 14. Official documentation

- Next.js docs: https://nextjs.org/docs (server components, route segments
  config, `dynamic`)
- Clerk docs: https://clerk.com/docs (session data consumed via the guards)
- Neon docs: https://neon.com/docs (the PostgreSQL the aggregates run on)

## 15. Next tutorial

The dashboard's numbers are only as good as the records beneath them. Next we
build the feature that creates those records:
[13-implementing-decision-verification.md](./13-implementing-decision-verification.md) —
the five-step wizard, server actions, the seven-point checklist, and the JSONB
bug worth remembering.
