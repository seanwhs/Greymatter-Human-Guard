> ✅ Verified against the implementation (v0.1.0).

# Tutorial 13 — Implementing Decision Verification

## 1. Where we are in the series

The dashboard (Tutorial 12) reads records; this part builds the feature that
*writes* them. Decision Verification is the application's core loop: a user
facing an AI recommendation records what the AI said, what they verified, what
they decided, and why. You will build the wizard UI, the server actions behind
it, the derived verification status, the searchable history, the detail view,
and the JSON API — plus one real production bug this codebase hit and fixed:
JSONB columns coming back as strings.

Next: Tutorial 14 continues with the automation-bias risk-indicator engine in
`src/lib/risk/indicators.ts`, which consumes the decision facts this feature
produces.

## 2. Learning objectives

By the end of this tutorial you will be able to:

1. Map the six-step specification onto the wizard's five `STEPS` and explain
   where the merge happens.
2. Write a server action with the `ActionResult` contract: session guard → Zod
   parse → service call → `revalidatePath`.
3. Explain how `verificationStatus` is derived from the checklist and how
   `riskLevel` maps from impact (`IMPACT_TO_RISK`).
4. Describe the seven checklist keys in `CHECKLIST_ORDER` and why the status is
   computed server-side, never sent by the client.
5. Diagnose the JSONB-as-string bug and apply the `parseChecklist()` pattern
   with its regression test.

## 3. Prerequisites

- Tutorials 08–12 completed; you can sign in and see the dashboard.
- Files quoted below: `src/components/decisions/decision-wizard.tsx`,
  `src/features/decisions/actions.ts`, `src/features/decisions/service.ts`,
  `src/features/decisions/checklist.ts`, `src/features/decisions/service-derive.ts`,
  `src/features/decisions/checklist.test.ts`, `src/lib/validation/schemas.ts`,
  `src/app/api/decisions/route.ts`, `src/app/api/decisions/[id]/route.ts`,
  `src/app/api/decisions/export/route.ts`,
  `src/app/(app)/decisions/page.tsx`, `src/app/(app)/decisions/[id]/page.tsx`.

## 4. Concepts in plain English

**The feature in one sentence.** Capture an AI-assisted decision as a
structured, reviewable record: decision context, the AI's recommendation,
which verification steps you actually performed, and your final call with
reasoning.

**Six steps, five screens.** The release notes describe a *6-step wizard*
(decision → AI recommendation → 7-point verification checklist → human decision
→ reasoning → save). The implementation renders five `STEPS`: "Human decision"
and "reasoning" share one step — the radio group and reasoning textarea appear
together — and "save" is the review step with its summary and Save button.

**Verification status is derived, never claimed.** The client sends only the
seven booleans. The service counts the `true` values and maps them: 7 →
`verified`, 1–6 → `partially_verified`, 0 → `unverified` (`service-derive.ts`).
The client cannot assert "verified" — there is no such input.

**Server actions over fetch calls.** The wizard calls `createDecisionAction`
directly — a `"use server"` function. The action re-runs the Zod schema
(`decisionCreateSchema`), because client validation is UX, not trust, then
calls `revalidatePath` so cached reads reflect the new row.

**Ownership everywhere.** History, detail, update and export all filter on
`session.dbUserId` (Tutorial 11's rule applied to real data).

## 5. Step-by-step instructions

### Step 1 — Walk the wizard

```bash
npm run dev
```

Sign in, open `/decisions/new`. Step through:

1. **Decision** — title, category, description, impact, optional AI system
   name, date (validated on "Continue" via `validateStep(0)`).
2. **AI recommendation** — the recommendation text (required), explanation,
   confidence slider, sources, supporting evidence.
3. **Verification checklist** — seven checkboxes from `CHECKLIST_ORDER`/
   `CHECKLIST_LABELS`, plus optional notes.
4. **Human decision** — accepted / rejected / modified / escalated, plus
   reasoning.
5. **Review & save** — a summary, then **Save decision**, which submits and
   redirects to `/decisions/<id>`.

### Step 2 — Record the write path

`save()` in the wizard calls the server action, normalizing empty optional
fields (`aiSystemName`, `aiConfidence`) to `undefined` on the way. The action
(`src/features/decisions/actions.ts`) does four things in order — read it and
keep the list; every action in this app follows it:

1. `requireSession()` — auth before anything.
2. `decisionCreateSchema.safeParse(input)` — validation returns field errors.
3. `createDecision(session, parsed.data)` — the service write.
4. `revalidatePath("/decisions")` and `revalidatePath("/dashboard")`.

### Step 3 — Read the service write

`createDecision` (`src/features/decisions/service.ts`) derives two columns the
client never sends:

```ts
const verificationStatus = deriveVerificationStatus(input.verificationChecklist);
// ... insert ... verificationStatus,
riskLevel: IMPACT_TO_RISK[input.decisionImpact] ?? "low",
```

then writes an audit entry via `recordAudit` (Tutorial 11).

### Step 4 — Verify in history and detail

Open `/decisions`: your row appears with date, category, impact, your decision,
a verification badge, and a risk badge. Use the filter form (search, category,
impact, your decision) and the pager (20 per page). Open the detail page:
the checklist renders each of the seven steps as done (`✓`) or
"Not recorded" (`○`), with your notes and reasoning alongside.

### Step 5 — Run the tests

```bash
npm run test
```

Vitest runs `src/features/decisions/checklist.test.ts`, which covers
`parseChecklist` (JSON strings, objects, garbage) and
`deriveVerificationStatusSafe` (the 7 / 1–6 / 0 thresholds). Green here means
the JSONB normalization is intact.

## 6. Code from the repository

### The wizard contract — `src/components/decisions/decision-wizard.tsx`

```tsx
const STEPS = ["Decision", "AI recommendation", "Verification checklist", "Human decision", "Review & save"];
```

The wizard imports `CHECKLIST_LABELS`/`CHECKLIST_ORDER` from
`src/features/decisions/checklist.ts` for its checkboxes and
`DECISION_CATEGORIES`/`DECISION_IMPACTS`/`HUMAN_DECISIONS` from
`src/lib/validation/schemas.ts` for its selects and radios — one vocabulary,
shared by UI and validator. The submit handler re-validates steps 0, 1 and 3
before submitting, then routes on success:

```tsx
async function save() {
  if (!validateStep(0) || !validateStep(1) || !validateStep(3)) {
    setStep(0);
    return;
  }
  setSaving(true);
  const result = await createDecisionAction({ /* ...form... */ });
  setSaving(false);
  if (result.ok) {
    toast.success("Decision saved");
    router.push(`/decisions/${result.data!.id}`);
  } else {
    setFieldErrors(result.errors ?? {});
    toast.error(result.message ?? "Could not save the decision");
  }
}
```

### The server action — `src/features/decisions/actions.ts`

```ts
export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; errors?: Record<string, string>; message?: string };

export async function createDecisionAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireSession();
    const parsed = decisionCreateSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, errors: formatZodIssues(parsed.error) };
    }
    const { id } = await createDecision(session, parsed.data);
    revalidatePath("/decisions");
    revalidatePath("/dashboard");
    return { ok: true, data: { id } };
  } catch (error) {
    return { ok: false, message: userMessage(error) };
  }
}
```

`input: unknown` is deliberate — the boundary between untrusted and trusted data
is the Zod parse, not the TypeScript type.

### Validation — `src/lib/validation/schemas.ts` (excerpt)

```ts
export const DECISION_CATEGORIES = [
  "medical", "financial", "legal", "operations", "security", "research", "personnel", "other",
] as const;
export const DECISION_IMPACTS = ["critical", "high", "medium", "low"] as const;
export const HUMAN_DECISIONS = ["accepted", "rejected", "modified", "escalated"] as const;

export const decisionCreateSchema = z.object({
  decisionTitle: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  decisionDescription: z.string().trim().min(10, "Describe the decision (10–10,000 characters)").max(10000),
  decisionCategory: z.enum(DECISION_CATEGORIES),
  decisionImpact: z.enum(DECISION_IMPACTS),
  aiSystemName: z.string().trim().max(160).optional().or(z.literal("")),
  decisionDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Valid date required"),
  aiRecommendation: z.string().trim().min(1, "Record the AI recommendation").max(10000),
  verificationChecklist: verificationChecklistSchema,
  humanDecision: z.enum(HUMAN_DECISIONS),
  humanReasoning: z.string().trim().max(10000).optional().or(z.literal("")),
  // ... remaining optional fields ...
});

export const decisionUpdateSchema = decisionCreateSchema.partial().extend({
  humanDecision: z.enum(HUMAN_DECISIONS).optional(),
});
```

### The checklist module — `src/features/decisions/checklist.ts`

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

/**
 * JSONB columns may come back from the driver as a JSON string or an object
 * (depending on driver/version). Normalize before property access.
 */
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

`CHECKLIST_LABELS` in the same file holds the human wording and help text for
each key ("Form your own view before reading the AI's output in detail.", and
so on) — single source of truth for wizard, detail page and analytics.

### Status derivation — `src/features/decisions/service-derive.ts` + service

```ts
export function deriveVerificationStatusFromCounts(stepsCompleted: number): string {
  if (stepsCompleted >= CHECKLIST_ORDER.length) return "verified";
  if (stepsCompleted > 0) return "partially_verified";
  return "unverified";
}

const IMPACT_TO_RISK: Record<string, string> = {
  critical: "high",
  high: "elevated",
  medium: "moderate",
  low: "low",
};
```

### The API routes — `src/app/api/decisions/route.ts`

```ts
export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const parsed = decisionCreateSchema.safeParse(body);
    if (!parsed.success) return routeError(parsed.error);
    return json(await createDecision(session, parsed.data), 201);
  } catch (error) {
    return routeError(error);
  }
}
```

`src/app/api/decisions/[id]/route.ts` exposes GET and PATCH for a single record
(404 as `{"error":"not_found"}` for foreign or missing IDs), and
`src/app/api/decisions/export/route.ts` streams the signed-in user's own CSV as
`text/csv` with a `content-disposition: attachment` header and a date-stamped
`greymatter-decisions-YYYY-MM-DD.csv` filename.

### The history page — `src/app/(app)/decisions/page.tsx` (excerpt)

```ts
const parsed = decisionListQuerySchema.safeParse({
  q: typeof sp.q === "string" ? sp.q : undefined,
  category: typeof sp.category === "string" ? sp.category : undefined,
  impact: typeof sp.impact === "string" ? sp.impact : undefined,
  decision: typeof sp.decision === "string" ? sp.decision : undefined,
  page: sp.page ?? 1,
});
const query = parsed.success ? parsed.data : { page: 1 };
const { rows, total, page, pageSize } = await listDecisions(session, query);
```

`listDecisions` builds `WHERE` clauses from the validated filters, orders by
`decisionDate` descending, and pages with `limit(20)`/`offset(...)`. The detail
page at `src/app/(app)/decisions/[id]/page.tsx` normalizes the stored JSONB
before rendering:

```ts
const checklist = parseChecklist(decision.verificationChecklist);
const completed = CHECKLIST_ORDER.filter((k) => checklist[k] === true).length;
```

## 7. Why key decisions were made

- **The checklist is metadata, not markup.** `CHECKLIST_ORDER` + `CHECKLIST_LABELS`
  drive the wizard's checkboxes, the detail page's step list, and the analytics
  fact conversion. Adding an eighth verification step is one array entry — no
  component edits.
- **Server-side derivation.** `verificationStatus` and `riskLevel` are computed
  columns derived at write time. This makes them cheap to filter and aggregate
  (the dashboard and indicators read them directly) and impossible for a client
  to forge.
- **`emptyToNull` at the boundary.** Empty strings from the form become NULL in
  the database, so "not provided" and "provided but blank" cannot diverge.
- **`updateDecision` re-derives from the merged checklist.** On PATCH, the
  service loads the stored checklist, parses it (`parseChecklist`), merges the
  patch, and recomputes status — a partial update can never leave a stale
  status.
- **Text over `text[]` or CHECK constraints.** Enum-like columns are `varchar`
  with Zod enums as the enforcement layer. This keeps one vocabulary in
  TypeScript where the UI, the validator and the analytics all live.
- **A pure, testable derive module.** `service-derive.ts` exists solely so the
  status thresholds can be unit-tested without `server-only` imports (its own
  header says so).

## 8. Expected result

- Completing the wizard lands you on `/decisions/<id>` showing all recorded
  fields, the checklist with an accurate "N of 7 steps" badge, and the derived
  status (`verified` only when all seven boxes are checked).
- `/decisions` lists the record with working filters and a toast confirmed the
  save.
- `decision_logs` in `db:studio` shows `verification_status`, `risk_level`
  (`critical` impact → `high`), and the JSONB checklist; `audit_logs` shows a
  `decision.create` entry.
- `GET /api/decisions` returns JSON with the same rows; `/api/decisions/export`
  downloads a CSV whose header is `id,date,title,...,human_reasoning`.
- `npm run test` passes the checklist and derivation tests.

## 9. Common mistakes

1. **Reading JSONB properties without normalizing — the bug this codebase hit.**
   postgres.js returned the `verification_checklist` JSONB column as a JSON
   *string*. `checklist.independentlyReviewed` then read `undefined` on every
   row, silently: counts of completed steps came out as zero, statuses and
   indicator inputs were wrong, and nothing crashed. The fix is
   `parseChecklist()` in `src/features/decisions/checklist.ts`, applied wherever
   the column is read (service, analytics, detail page), with a regression test
   in `src/features/decisions/checklist.test.ts`. Rule: never property-access a
   JSONB column before it goes through the parser.
2. **Trusting the wizard's validation.** The client-side `validateStep` exists
   for UX. The server action re-parses everything with Zod; anyone POSTing to
   `/api/decisions` skips the wizard entirely.
3. **Sending a verification status from the client.** There is no such field in
   `decisionCreateSchema` — adding one client-side is ignored; deriving it
   client-side duplicates logic that must stay in the service.
4. **Forgetting `revalidatePath`.** Without it, cached reads of `/decisions` and
   `/dashboard` lag behind the write. Every write action revalidates both.
5. **Filtering history by `createdAt` instead of `decisionDate`.** The list and
   export order and window on the *decision* date the user entered, not the
   record's insertion time — they differ for backfilled records.
6. **Expecting PATCH to be full-replace.** `decisionUpdateSchema` is
   `.partial()`; unset fields keep their stored values, and the checklist merge
   is explicit in the service.
7. *(Local databases)* Using `localhost` in a test connection string and hitting
   `ECONNREFUSED ::1` — the IPv4/IPv6 gotcha from Tutorial 08; use `127.0.0.1`.

## 10. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| All checklists show "N of 7" as 0, or indicators read every step as unrecorded | JSONB round-trip read as a string — property access skipped the parser | Route every read through `parseChecklist()`; run `npm run test` |
| `Could not save the decision` toast with no field errors | Server-side failure (auth config, database down, constraint) | Check the dev-server console for the underlying error; verify `DATABASE_URL` |
| Save succeeds but history is stale | Missing `revalidatePath` on a custom action | Revalidate `/decisions` and `/dashboard` after the service call |
| `{"error":"not_found"}` from `/api/decisions/<id>` you just created | You created it while signed in as a different user (test vs main account) | Confirm `decision_logs.user_id` matches your session's `dbUserId` |
| Validation rejects a date the form produced | `decisionDate` must parse via `Date.parse`; browser date inputs send `YYYY-MM-DD` — custom formats may not | Send ISO date strings |
| CSV opens with broken rows around commas/quotes | Exporting with unescaped text — already handled by the `escape()` helper in the service | Keep using `exportDecisionsCsv`; do not hand-build CSV strings |
| Wizard jumps to step 1 on save | Pre-save validation failed on an earlier step (deliberate) | Fix the highlighted field; the code returns to `setStep(0)` |

## 11. Hands-on exercise

1. Record one decision with **all seven** checklist steps and impact
   `critical`. Verify the detail page shows "7 of 7 steps · verified" and risk
   badge `high`.
2. Record a second decision with only two steps and impact `low`. Verify
   `partially_verified` and `low`.
3. Edit the second record via `PATCH /api/decisions/<id>` with
   `{"verificationChecklist": {... all true ...}}` (use the session cookie from
   your browser). Confirm status flips to `verified` without the client ever
   sending a status field.
4. Export the CSV from the history page and find both rows.
5. In `src/features/decisions/checklist.ts`, temporarily remove the
   `typeof raw === "string"` branch, run `npm run test`, and read the failing
   test. Restore it. You have just re-created the original incident, safely.

## 12. Knowledge-check questions

1. Which specification steps map to which wizard `STEPS` entries, and where do
   "human decision" and "reasoning" merge?
2. Why is `createDecisionAction`'s parameter typed `unknown`, and what exactly
   stands between `unknown` and the database?
3. Walk through the JSONB bug: what did postgres.js return, which property
   access silently misbehaved, and which function plus test now guard it?

## 13. Completion checklist

- [ ] Two decisions recorded via the wizard with correct derived statuses.
- [ ] History filters (search, category, impact, decision) and pagination work.
- [ ] A PATCH through the API changes the checklist and re-derives the status.
- [ ] The CSV export downloads and parses cleanly.
- [ ] `npm run test` passes `checklist.test.ts`.
- [ ] You can locate `IMPACT_TO_RISK` and recite the three status thresholds.
- [ ] You have seen the JSONB regression fail (exercise step 5) and can explain
      `parseChecklist()`.

## 14. Official documentation

- Next.js docs: https://nextjs.org/docs (server actions, `revalidatePath`, route
  handlers, dynamic route params)
- Drizzle ORM docs: https://orm.drizzle.team/docs (insert/returning, update
  building, JSONB columns)
- Neon docs: https://neon.com/docs (the PostgreSQL storing the JSONB)

## 15. Next tutorial

Every decision this feature records becomes a fact for the risk engine. The
next tutorial covers that engine and its analytics surface —
`src/lib/risk/indicators.ts`, the six evidence-based indicators, the
minimum-sample rule, and why acceptance rate alone never raises a level.
