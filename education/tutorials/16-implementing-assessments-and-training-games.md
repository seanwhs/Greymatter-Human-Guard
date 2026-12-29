# Part 16 — Implementing Assessments and Training Games

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Parts 14 and 15 built the analytics engine and the Calibration Lab. This part covers the two
interactive learning features that produce the "training" and "assessment" aggregates shown on
the dashboards in Part 17:

- **Assessments** — three question banks graded *server-side*; the browser never sees the answer
  key. Files: `src/content/assessments.ts`, `src/features/assessments/service.ts`,
  `src/features/assessments/actions.ts`, `src/components/assessments/assessment-runner.tsx`,
  `src/app/(app)/assessments/page.tsx`, API routes `/api/assessments` and `/api/assessments/[id]`.
- **Training games** — eight seeded scenarios with a documented 100/60/0 scoring matrix. Files:
  `src/content/scenarios.ts`, `src/features/training/service.ts`,
  `src/features/training/actions.ts`, `src/components/training/training-player.tsx`,
  `src/app/(app)/training/page.tsx`, API routes `/api/training/sessions`,
  `/api/training/history`, `/api/scenarios` and `/api/scenarios/[slug]`.

## Learning objectives

1. Design question banks whose `correctIndex` and `explanation` never leave the server, and
   explain the threat model behind that rule.
2. Implement `gradeAndSave` — server-side grading, persistence, audit logging and pass-mark
   logic in one path shared by the server action and the REST route.
3. Strip answers on the client with a `ClientQuestion` type and build the runner UI around it.
4. Implement `scoreTrainingAttempt` with the exact-match / near-miss / miss matrix, and explain
   why "verify first" vs "escalate" earns partial credit.
5. Understand why training scenarios live in the database (seeded from `src/content/scenarios.ts`)
   while assessment banks stay in code.

## Prerequisites

- Parts 5–13 (server actions, Drizzle models, `requireSession`, `recordAudit`).
- Zod validation (`src/lib/validation/schemas.ts`) and the `"server-only"` package convention.
- Basic shadcn/ui component use (`Tabs`, `RadioGroup`, `Progress`, `Badge`, `Slider`).

## Concepts in plain English

**Why server-side grading matters.** If the client received `correctIndex`, a curious user could
read it from the network tab — and a cheating user could compute their own score and submit it.
The repo's rule, stated at the top of `src/content/assessments.ts`, is: answers are graded
server-side from the banks; the client submits only selected option ids; a score computed
anywhere else is never trusted. Every grading path therefore funnels through `gradeAndSave`, which
runs inside `import "server-only"` so any accidental client import fails the build.

**The scoring matrix.** Training scenarios have a `correctDecision` of `accept`, `verify_first`,
`reject` or `escalate`. Scoring is deliberately simple and documented:

- Exact match → **100**.
- `verify_first` chosen when the correct action was `escalate`, or vice versa → **60** ("right
  instinct, imperfect route" — both mean "I am not ready to act on this", and differ only in
  whether expertise is missing or a check is missing).
- Anything else → **0**.

**Confidence before and after.** The player records `confidenceBefore` (slider, 0–100) and derives
`confidenceAfter` at submit time: unchanged for `accept`, otherwise nudged down 20 points
(floored at 20). Sessions also store `timeSpentMs` (Zod caps it at 30 minutes). These fields make
the session record useful for later reflection without feeding any risk indicator.

**Seeded scenarios vs code banks.** Scenarios live in the `scenarios` table (seeded from
`SCENARIOS` in `src/content/scenarios.ts`) so unpublished drafts can exist without a deploy and
`submitTrainingSession` can refuse unknown or unpublished slugs. Assessment banks stay in a
TypeScript module because the answer key must never be queryable by the client at all.

## Step-by-step instructions

**Step 1 — Define the banks.**
In `src/content/assessments.ts`, export the `Question` and `QuestionBank` interfaces and
`QUESTION_BANKS` with three banks:

- `fundamentals` — "Automation bias fundamentals", beginner, passMark 0.7.
- `verification-practice` — intermediate, passMark 0.7.
- `oversight-design` — advanced, passMark 0.75.

Each question has `id`, `prompt`, `options`, `correctIndex` and `explanation`. Add `getBank(id)`,
which returns the matching bank or `undefined`.

**Step 2 — Validate submissions.**
`assessmentSubmitSchema` in `src/lib/validation/schemas.ts` accepts
`{ assessmentType: string(1..80), answers: Array<{questionId, selected}> (1..200) }`, where
`selected` is a string or string array of at most 200 chars. `trainingSessionSchema` accepts the
scenario slug, `chosenAction` as an enum of the four actions, both confidence integers 0–100 and
`timeSpentMs` capped at 30 minutes.

**Step 3 — Grade and save on the server.**
`gradeAndSave(session, input)` in `src/features/assessments/service.ts` (which starts with
`import "server-only"`): look up the bank (throw on unknown type), build a `Map` of questions by
id, iterate the submitted answers, resolve the chosen option text and compare it with
`q.options[q.correctIndex]`, then compute `passed = score/total >= bank.passMark`, insert an
`assessments` row (with a compact `answers` JSON: questionId, selected, correct — *not* the
explanation), call `recordAudit({ action: "assessment.submit", ... })` and return the full
result including explanations, which the server may reveal *after* grading.

**Step 4 — Expose the server action.**
`submitAssessmentAction(input: unknown)` in `src/features/assessments/actions.ts` wraps the
service: `requireSession()`, Zod-parse, delegate, `revalidatePath("/assessments")` and
`revalidatePath("/dashboard")`, and return a discriminated union
`{ ok: true, score, total, passed, details } | { ok: false, message? }`. It never throws to the
client.

**Step 5 — Build the client-safe runner.**
`ClientQuestion` in `src/components/assessments/assessment-runner.tsx` carries only
`id`, `prompt`, `options`. The runner keeps `answers: Record<string, string>` (option text as the
RadioGroup value), shows a `Progress` bar and "n of m answered", disables "Submit for grading"
until every question is answered, and submits through the server action inside
`startTransition`. On success it swaps to a result card: score, passed badge with pass mark,
per-question correctness and explanation, and a "Retake assessment" reset. It also calls
`router.refresh()` so the history table and stats update.

**Step 6 — Wire the page.**
`src/app/(app)/assessments/page.tsx` (`dynamic = "force-dynamic"`) loads history via
`listAssessments(session)`, renders attempts/average/latest stat cards when history exists, then
one `Tabs` per bank in `AVAILABLE_BANKS`. For each tab it maps
`bank.questions.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options }))` — dropping
`correctIndex` and `explanation` at the server/component boundary — into an `AssessmentRunner`.
An attempt-history table closes the page.

**Step 7 — Define and seed the scenarios.**
`src/content/scenarios.ts` exports `ScenarioContent` (narrative, aiRecommendation, aiConfidence,
evidence, distractors) and `ScenarioSeed` (slug, title, description, category, difficulty,
scenarioContent, correctDecision, explanation), plus a `SCENARIOS` array of eight scenarios whose
header comment documents the scoring contract (when `verify_first` is correct, when `accept` is
correct, when `reject` is correct, when `escalate` is correct). Seed them into the `scenarios`
table with the database seed script (`npm run db:seed`).

**Step 8 — Score and store training sessions.**
`scoreTrainingAttempt(chosen, correct)` implements the matrix exactly. `submitTrainingSession`
loads the scenario by slug, rejects unknown or unpublished scenarios, scores, inserts a
`trainingSessions` row with the `answers` JSON (`chosenAction`, `confidenceBefore`,
`confidenceAfter`, `timeSpentMs`), records the `training.session` audit entry and returns
`{ score, scenarioTitle, explanation, correctDecision }` — the explanation is revealed only after
the submit is scored server-side.

**Step 9 — Build the player.**
`TrainingPlayer` receives `ClientScenario[]` (no `correctDecision`, no `explanation`). It shows
one scenario at a time with a `Progress` bar, the narrative, the AI recommendation box (stating
that the AI's confidence is "a display value, not evidence"), a collapsible "Information available
to you" list (evidence + distractors), the confidence slider and four action cards
(accept / verify first / reject / escalate). "Submit decision" calls the server action; feedback
shows the score, the best action badge and the scenario explanation; "Next scenario" resets state
and cycles with `(index + 1) % scenarios.length`.

**Step 10 — Add the API routes.**
`/api/assessments` (GET returns banks + history; POST grades through the same `gradeAndSave`),
`/api/assessments/[id]` (GET, owner-scoped via `eq(assessments.userId, session.dbUserId)`, 404
otherwise), `/api/training/sessions` (POST), `/api/training/history` (GET with a join to scenario
titles), `/api/scenarios` and `/api/scenarios/[slug]` (published scenarios only).

## Real code excerpts

The security contract — `src/content/assessments.ts` (header) and `src/features/assessments/service.ts`:

```ts
/**
 * Assessment question banks.
 *
 * Security: answers are graded SERVER-SIDE from these banks. The client
 * never submits a score — only selected option ids. `correctIndex` must
 * never be shipped to the client.
 */
```

```ts
export async function gradeAndSave(
  session: SessionUser,
  input: AssessmentSubmitInput,
): Promise<AssessmentResult> {
  const bank = getBank(input.assessmentType);
  if (!bank) throw new Error("Unknown assessment type");
  const byId = new Map(bank.questions.map((q) => [q.id, q]));

  const details: GradedAnswer[] = [];
  let score = 0;
  for (const a of input.answers) {
    const q = byId.get(a.questionId);
    if (!q) continue;
    const selected = Array.isArray(a.selected) ? a.selected.join("|") : a.selected;
    const chosen = q.options[selected as unknown as number] ?? selected;
    const isCorrect = chosen === q.options[q.correctIndex];
    if (isCorrect) score += 1;
    details.push({ questionId: q.id, selected: chosen, correct: isCorrect,
                   correctIndex: q.correctIndex, explanation: q.explanation });
  }

  const total = bank.questions.length;
  const passed = score / total >= bank.passMark;
  /* ... db.insert(assessments) ... recordAudit({ action: "assessment.submit", ... }) ... */
  return { score, total, passed, details };
}
```

Answer stripping at the boundary — `src/components/assessments/assessment-runner.tsx`:

```tsx
/** Client-safe question: no correct answers shipped to the browser. */
export interface ClientQuestion {
  id: string;
  prompt: string;
  options: string[];
}
```

and on the page — `src/app/(app)/assessments/page.tsx`:

```tsx
questions={bank.questions.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options }))}
```

The scoring matrix — `src/features/training/service.ts`:

```ts
export function scoreTrainingAttempt(
  chosen: TrainingSessionInput["chosenAction"],
  correct: TrainingSessionInput["chosenAction"],
): number {
  if (chosen === correct) return 100;
  const nearMiss =
    (chosen === "verify_first" && correct === "escalate") ||
    (chosen === "escalate" && correct === "verify_first");
  return nearMiss ? 60 : 0;
}
```

The player's submit with derived post-confidence — `src/components/training/training-player.tsx`:

```tsx
const res = await submitTrainingAction({
  scenarioSlug: scenario.slug,
  chosenAction: chosen,
  confidenceBefore: confidence,
  confidenceAfter: chosen === "accept" ? confidence : Math.max(20, confidence - 20),
  timeSpentMs: Date.now() - startedAt,
});
```

## Why key decisions were made

**Answers never cross the wire.** Shipping `correctIndex` would let anyone read the key; trusting
a client-computed score would let anyone submit a 100%. Grading in one server function used by
both the server action and the REST route means there is exactly one rulebook and one audit trail
(`assessment.submit`), and the DB row records what the *server* judged.

**Partial credit for verify-vs-escalate.** Both actions express "I will not act on this yet" — the
platform wants to reinforce that instinct even when the route is imperfect. Punishing it with 0
would teach users that escalating blindly is no better than accepting blindly. The 60 keeps the
matrix documented, predictable and honest: you get credit for the safe instinct, not full credit
for the analysis you skipped.

**Scenarios in the database, banks in code.** The bank must be unreadable by clients, and the
simplest guarantee is that the key never leaves server code. Scenarios, in contrast, contain no
secrets once played — the correct action is revealed after submission anyway — so they can be
seeded, drafted and unpublished freely, with `isPublished` guarding what the API exposes.

**Explanations revealed only after grading.** Both features compute first and explain second.
That ordering is what turns feedback into learning, and it falls out naturally from the
server-graded design.

**Zod everywhere.** The actions accept `unknown`. Malformed payloads get `{ ok: false }` rather
than 500s, and constraints like the 30-minute `timeSpentMs` cap live in one schema shared by the
action and the API route.

## Expected result

- `/assessments` shows three bank tabs, a progress bar per attempt, server-graded results with
  explanations, pass marks of 70%/70%/75%, and a growing attempt-history table.
- `/training` shows the seeded scenarios (eight when seeded; otherwise a "Run the database seed
  script" notice), plays one at a time, and scores 100 / 60 / 0 per the matrix with feedback
  revealing the best action and explanation.
- Both features write rows (`assessments`, `training_sessions`) and audit entries
  (`assessment.submit`, `training.session`); dashboards update via `revalidatePath` and
  `router.refresh()`.
- Inspecting the browser network traffic shows only `id/prompt/options` (assessments) or scenario
  content without `correctDecision`/`explanation` (training) before submission.

## Common mistakes

- **Shipping the bank to the client and filtering in the runner.** Filtering happens on the page
  *before* props are serialized; `AssessmentRunner`'s type only guarantees what the page feeds it.
- **Grading in the action instead of the service.** The REST route and the action must share one
  grading path; duplicating the loop eventually diverges.
- **Comparing indexes instead of option text.** The runner sets `RadioGroupItem value={opt}` (the
  option string), and `gradeAndSave` compares the chosen text against
  `q.options[q.correctIndex]`. Mixing the two representations produces false negatives.
- **Revealing `correctDecision` in `ClientScenario`.** The player type carries only the five
  content fields; adding the correct action would defeat the exercise.
- **Letting `next()` reset only part of the state.** The chosen action, feedback, confidence and
  the `startedAt` timer must all reset, or `timeSpentMs` silently spans scenarios.
- **Forgetting the seed.** With an empty `scenarios` table the player renders nothing — the page
  shows the seed notice instead.

## Troubleshooting

- **"Unknown assessment type" server error** — the `assessmentType` string must match a bank id
  exactly (`fundamentals`, `verification-practice`, `oversight-design`).
- **Submit button never enables** — `answeredCount` counts keys of `answers`; the RadioGroup
  `onValueChange` must set a key per question id. If option values are `undefined`, check that
  the page mapped questions before passing them down.
- **Score always 0 despite correct answers** — likely the selected value arrives as an index-like
  string while `gradeAndSave` compares option text; keep `value={opt}` on the `RadioGroupItem`.
- **"Unknown scenario" on submit** — the slug is not in the `scenarios` table or `isPublished` is
  false; re-run the seed and check the row.
- **History empty after a successful submit** — confirm `revalidatePath("/assessments")` /
  `revalidatePath("/training")` ran (the actions do this) and that `router.refresh()` is still
  called in the success branch.

## Hands-on exercise

The scoring matrix's doc comment says it is "unit-tested in tests/training-scoring.test.ts" — but
no such file exists in the repository yet (the repo's 26 passing tests cover the risk engine, the
calibration math and the checklist parser). Close that gap:

1. Create `tests/training-scoring.test.ts` (the Vitest include patterns cover
   `tests/**/*.test.ts`).
2. Import `scoreTrainingAttempt` from `@/features/training/service` and cover: exact match → 100;
   `verify_first`↔`escalate` near-miss → 60 in *both* directions; `accept` vs `reject` and
   self-vs-other mismatches → 0.
3. Run `npm test` and confirm 30 tests now pass across 4 files.

Note: `scoreTrainingAttempt` itself is pure, but the module starts with `import "server-only"` —
if the import fails under Vitest, extract the scoring function or test through a small local copy
and note the trade-off in your exercise write-up.

## Knowledge-check questions

1. Why is `AssessmentRunner`'s `ClientQuestion` type not enough on its own to keep answers
   secret, and where must the stripping actually happen?
2. Why does choosing `verify_first` when the correct action was `escalate` score 60 rather than 0?
3. What does the `assessments` DB row store per answer, and what does it deliberately *not*
   store?

*(Answers: 1. Types vanish at runtime; the page server must map away `correctIndex`/`explanation`
before serialization, as the assessments page does — the type only documents the contract.
2. Both mean "do not act on this yet"; the matrix rewards the safe instinct ("right instinct,
imperfect route") while still distinguishing it from the exact analysis.
3. `questionId`, `selected` and `correct` — the per-question `explanation` and `correctIndex`
stay out of the stored JSON.)*

## Completion checklist

- [ ] Three banks defined with pass marks 0.7 / 0.7 / 0.75; `getBank` resolves by id.
- [ ] Grading, persistence, audit logging and pass-mark logic live only in `gradeAndSave`.
- [ ] The client receives only `id/prompt/options` for assessments and content-without-answers
      for training.
- [ ] `scoreTrainingAttempt` implements 100/60/0 and the near-miss rule in both directions.
- [ ] Eight scenarios seeded and publishable; unpublished slugs are rejected server-side.
- [ ] `/api/assessments(+/[id])`, `/api/training/sessions`, `/api/training/history`,
      `/api/scenarios(+/[slug])` all require a session and behave like the actions.

## Official docs

- Vitest — https://vitest.dev
- Playwright — https://playwright.dev
- shadcn/ui Chart — https://ui.shadcn.com/docs/components/chart
- Next.js — https://nextjs.org/docs
- Drizzle ORM — https://orm.drizzle.team

## Next tutorial

Part 17 — **Developing Organizational Analytics**, where `getUserDashboard` and
`getOrganizationAnalytics` aggregate everything learned so far into personal and
organization-level dashboards with a strict aggregate-only privacy posture.
