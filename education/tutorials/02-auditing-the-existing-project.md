> ✅ Verified against the implementation (v0.1.0).

# Tutorial 02 — Auditing the Existing Project

**Where we are in the series.** In Part 01 you ran the application and mapped its
shape. Before you build on any codebase — this one or one you inherit at work — you
need a disciplined audit: an evidence-based inventory of what exists, what is
assumed, and what is risky. This tutorial is in two explicit halves. **Half A** teaches
a reusable audit methodology for the situation where you *do* have an existing
project to take over. **Half B** documents the provenance of *this* codebase
honestly: no upstream repository was provided for this build, the codebase was
generated fresh from a master specification, and this tutorial records exactly what
was verified, what was assumed, and where those assumptions live.

## 1. Learning objectives

- Apply a seven-area audit checklist to an existing codebase: structure, features,
  storage, dependencies, tech debt, security, and migration risks.
- Produce a written audit report that separates *verified facts* from *assumptions*.
- Understand the verified provenance of this repository and where its assumptions are
  documented.
- Recognize documentation drift and record it as an audit finding.
- Avoid the classic audit failure: claiming more verification than you actually did.

## 2. Prerequisites

- Completed Tutorial 01 (repo cloned, dependencies installed, tests passing).
- Comfort running `npm` CLI commands and reading TypeScript files.
- No database or Clerk configuration needed for this part.

## 3. Concepts in plain English

**An audit is evidence, not opinion.** Every claim in an audit should trace to
something you ran or read: a command whose output you saw, a file whose content you
read, a test whose result you observed. Claims you cannot trace go in an explicit
"assumptions" section — that is what keeps an audit honest and reviewable.

**Provenance.** Where did this code come from? Projects you inherit can have a git
history, a handover document, or nothing at all. The audit must state which of these
is true. Inventing a history ("the previous team built...") when none exists is the
single most damaging thing an auditor can do, because downstream decisions get built
on a fiction.

**Documentation drift.** Documentation written alongside code goes stale. A README
that lists a script the `package.json` no longer defines, or release notes that cite
a test count that has since changed, are drift. Drift is not dishonesty — it is a
normal consequence of code moving faster than prose — but an audit must catch it,
because people trust the README.

## 4. Step-by-step instructions

### Half A — Audit methodology for an existing project

Use this half when you join a project that already exists. Work through the seven
areas in order; each builds on the previous one.

**A1. Map the directory structure.** Start with the shape, not the details. Answer:
where do routes, business logic, data access, and shared components live?

```bash
# Top two levels, directories only
find . -maxdepth 2 -type d -not -path "*/node_modules*" -not -path "*/.git*" -not -path "*/.next*"

# Where is routing defined? (Next.js App Router)
ls src/app

# Where is business logic?
ls src/features 2>/dev/null || ls src/lib
```

Record a one-line purpose for each top-level directory. If you cannot, that is your
first finding: the structure needs a README map (this repo has one — the
"Architecture at a glance" section of `README.md`).

**A2. Inventory the features.** In an App Router project, features are visible as
pages and route handlers:

```bash
ls "src/app/(app)" "src/app/(marketing)" src/app/api
```

For this repository that yields twelve authenticated areas (`analytics`,
`assessments`, `calibration`, `case-files`, `dashboard`, `decisions`, `evidence`,
`learn`, `organization`, `profile`, `settings`, `training`), a public marketing
group, and nine API route trees. Cross-check the inventory against whatever the
release notes claim exists — discrepancies go in your findings.

**A3. Audit the storage layer.** Find the schema and migrations, count tables, and
check how migrations are produced and applied:

```bash
grep -n "pgTable" src/lib/db/schema.ts   # one line per table
ls db/migrations
cat drizzle.config.ts
```

In this repo, `grep` lists twelve `pgTable` definitions and `db/migrations/` holds a
generated initial SQL migration plus its meta manifest. Note the tooling choices:
`drizzle.config.ts` declares `schema: "./src/lib/db/schema.ts"`, `out:
"./db/migrations"`, dialect `postgresql`, with `strict: true` and `verbose: true`.

**A4. Audit the dependencies.** Three commands, each answering a different question:

```bash
npm ls --depth=0        # what is installed (direct deps)
npm outdated            # what is behind the latest version
npm audit               # known vulnerabilities in the dependency tree
```

Do not treat every `npm audit` line as an emergency: check whether each advisory
touches a dependency path your code actually uses. Do note the major-version gaps
from `npm outdated` — those are migration work items, not quick bumps.

**A5. Scan for tech debt.** Tech debt hides in unfinished intentions. Sweep for
markers and incomplete tooling:

```bash
grep -rn "TODO\|FIXME\|HACK" src --include="*.ts" --include="*.tsx" | grep -v node_modules
```

Then compare documented tooling against defined tooling: does every script mentioned
in the README exist in `package.json`? (In this repo, that specific check finds one
drift item — see Half B.) Finally, run the verification loop and record the result:

```bash
npm run typecheck && npm run lint && npm test
```

**A6. Review security posture.** For a web application, audit at minimum:

1. **Authorization enforcement points.** Is access checked in one place (a guard
   module) or scattered through components? This repo routes all server-side
   authorization through `src/lib/auth/guards.ts`, whose header comment states the
   rule: "Hiding UI is never treated as access control."
2. **Secrets.** Grep for `process.env` usage and classify each variable as
   public (`NEXT_PUBLIC_*`) or server-only. The `.env.example` in this repo labels
   each variable explicitly.
3. **Input validation.** Look for a validation layer. All external input here passes
   through Zod schemas in `src/lib/validation/`.
4. **Query construction.** Confirm SQL is parameterized. This repo uses Drizzle ORM
   throughout; no string-built SQL.
5. **Error leakage.** Check how API errors are shaped for the client —
   `src/lib/api/respond.ts` returns sanitized errors (`403 forbidden`, `500
   internal_error`) while logging the real cause server-side.

**A7. Assess migration risks.** Finish by listing what would make a takeover or
migration dangerous:

- **Environment coupling:** which services does the app refuse to start without?
  (Here: Clerk keys and `DATABASE_URL`, enforced by `src/lib/config-flags.ts`.)
- **Data model risk:** destructive schema changes, missing migration history.
- **Hosting assumptions:** platform-specific config (`next.config.ts`,
  connection-string pooling choices — this repo uses `prepare: false` for Neon's
  pooled endpoint).
- **Knowledge risk:** undocumented build/deploy steps. Where a step lives only in a
  `.docx` guide (as the deployment steps do here), flag it.

### Half B — Bootstrap audit trail for THIS codebase

**B1. Provenance statement (read this carefully).**

**No upstream repository was provided for this build.** There is no pre-existing
"Automation-Bias-main" project, no prior git history, and no previous implementation
that this codebase was migrated from. The GREYMATTER HUMANGUARD AI codebase was
**generated fresh from a master specification** — the product requirements,
architecture and guide documents collected under `docs/` — and implemented as
version **v0.1.0**, the initial implementation build recorded in
`docs/releases/Release-Notes.md`.

Accordingly: **no upstream repo was audited, because none existed to audit.** Any
write-up you produce about this project must say exactly that. Do not retro-fit a
fictional history ("the original team's code was migrated...") — the release notes
say it plainly: "No prior versions exist; no migration steps required."

**B2. What was verified (evidence, not claims).** The following facts were verified
by direct inspection and execution against the repository, and you can reproduce
every one:

| # | Claim | How it was verified |
|---|---|---|
| 1 | 26 unit tests pass in 3 files | Ran `npx vitest run`: `Test Files 3 passed (3)`, `Tests 26 passed (26)` |
| 2 | Twelve database tables | `grep -n "pgTable" src/lib/db/schema.ts` |
| 3 | Twelve authenticated route areas | `ls "src/app/(app)"` |
| 4 | Nine API route trees | `ls src/app/api` |
| 5 | 41 shadcn/ui components vendored | `ls src/components/ui` |
| 6 | Strict TypeScript compiles | `npm run typecheck` (`tsc --noEmit`, `"strict": true` in `tsconfig.json`) |
| 7 | Fail-closed unconfigured behavior | Ran `npm run dev` without Clerk keys; `/dashboard` renders `ConfigNotice` |

**B3. What was assumed (and where it is documented).** Generated-from-spec
development makes assumptions explicit rather than hidden in history. The
assumptions, and their documentation anchors:

| Assumption | Documented in |
|---|---|
| Product scope: oversight tooling, not diagnosis; "measured vs. not claimed" boundary | `README.md`, section "What the platform does — and deliberately does not" |
| Identity and data providers: Clerk + Neon PostgreSQL, deployed via Vercel | `README.md` (technology stack, deployment) and `.env.example` |
| Feature set of v0.1.0, including known limitations (no billing, contact form does not send email, department filtering is roadmap) | `docs/releases/Release-Notes.md`, sections "New features" and "Known limitations" |
| Content accuracy: research citations in `src/content/evidence.ts` (13 references) and case files (4 real-world cases) | `docs/releases/Release-Notes.md`; in-app Evidence Library |

The release notes also state their own epistemic status: "Versions in this file are
generated from actual implementation state", and the v0.1.0 entry is dated as an
implementation date, noting that "no production deployment has occurred yet."

**B4. Audit findings — documentation drift.** Applying the Half A methodology to
this repo produced two concrete drift findings. They are recorded here because drift
found by an audit is exactly the kind of finding an audit exists to produce:

1. **`README.md` scripts table lists `npm run e2e`**, described as the Playwright
   end-to-end suite — but `package.json` defines no `e2e` script. The Playwright
   spec does exist (`tests/e2e/public.spec.ts`, 60 lines) and `@playwright/test` is a
   dev dependency; only the npm script entry is missing. Anyone following the README
   verbatim will hit `npm error Missing script: "e2e"`.
2. **`docs/releases/Release-Notes.md` (v0.1.0) states "20 tests passing"**, while the
   current suite executes **26 tests, all passing**. The count in the release notes
   is stale relative to the code it describes — most plausibly the suite grew after
   the notes were written.

Both findings teach the same lesson: documentation is a claim about the code, and the
code is the arbiter. When they disagree, trust the code, record the discrepancy, and
fix the doc.

**B5. The audit report format.** A complete audit ends in a short report with five
sections:

```text
# Project audit — <project>, <date>
1. Provenance      — where the code came from; what was and was not audited
2. Verified state  — table of claims with the commands that verified them
3. Assumptions     — what you take on trust, and where it is documented
4. Findings        — drift, tech debt, security observations, each with evidence
5. Migration risks — ranked list of what could break a takeover or deployment
```

## 5. Real code from this repo

The fail-closed guard contract, from the header of `src/lib/auth/guards.ts`:

```ts
/**
 * Server-side authentication and authorization guards.
 *
 * Every protected server path (pages, server actions, route handlers) MUST go
 * through these helpers. Hiding UI is never treated as access control.
 *
 * Behaviour when Clerk is not configured: functions fail closed.
 * - `getOptionalSession` returns null (pages render a configuration notice).
 * - `requireAuthContext` throws before any database access occurs.
 */
```

The guard itself — note the explicit config check before any Clerk call, from
`src/lib/auth/guards.ts`:

```ts
export async function requireSession(): Promise<SessionUser> {
  if (!isClerkConfigured()) throw new AuthConfigError();
  const { userId, orgId, orgRole } = await auth();
  if (!userId) redirect("/sign-in");
  return buildSessionUser(userId, orgId ?? null, orgRole ?? null);
}
```

The sanitized API error mapping, from `src/lib/api/respond.ts`:

```ts
export function routeError(error: unknown): Response {
  if (error instanceof ZodError) {
    return json({ error: "validation_failed", fields: formatZodIssues(error) }, 400);
  }
  if (error instanceof AuthConfigError) {
    return json({ error: "auth_not_configured", message: error.message }, 503);
  }
  if (error instanceof ForbiddenError) {
    return json({ error: "forbidden" }, 403);
  }
  if (!isDatabaseConfigured()) {
    return json(
      { error: "database_not_configured", message: "DATABASE_URL is not set." },
      503,
    );
  }
  console.error("[api]", error instanceof Error ? error.message : error);
  return json({ error: "internal_error" }, 500);
}
```

And the unit-test result that anchors audit claim 1 (from `npx vitest run`):

```text
 Test Files  3 passed (3)
      Tests  26 passed (26)
```

## 6. Why key decisions were made

**Why document the absence of an upstream repo so loudly?** Because tutorial readers
and future maintainers will otherwise fill the gap with plausible invention. Stating
"generated from a master spec, no prior versions exist" (as the release notes do)
converts an unknown history into a documented one.

**Why separate verified facts from assumptions?** Because the two have different
trust levels. A claim you reproduced with a command can be re-verified in seconds; an
assumption can only be traced to its documentation anchor. Mixing them makes the
whole audit worthless.

**Why keep the drift findings visible instead of silently fixing the docs?** For this
tutorial, the drift *is* the lesson. In a real project you would follow up by
correcting `README.md` and the release notes — and adding a doc-vs-code check to your
release process.

**Why centralize authorization in one guard module?** Audits become tractable when
the answer to "who can touch this data?" lives in one file. `src/lib/auth/guards.ts`
is that file here, and its error types (`AuthConfigError`, `ForbiddenError`) are the
same objects `respond.ts` maps to HTTP statuses — one contract end to end.

## 7. Expected result

You can now:

- Run a seven-area audit against any Next.js codebase and produce a structured report.
- State this repo's provenance precisely: no upstream repository, generated from a
  master spec, v0.1.0 initial implementation build.
- Recite what was verified (seven claims with commands), what was assumed (four
  items with documentation anchors), and what drift was found (two findings).

## 8. Common mistakes

- **Claiming an audit of something you never saw.** The most dangerous audit failure.
  If there is no upstream repo, say so.
- **Treating the README as ground truth.** The README is a claim; verify it against
  the code (Half B found two README/release-notes discrepancies by doing exactly
  that).
- **Panicking on every `npm audit` line.** Triage: does the vulnerable path get used?
- **Running only `npm test` and calling it an audit.** Tests cover what developers
  thought to test — the audit's job is everything around them.

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `npm error Missing script: "e2e"` | Expected — finding 1 in Half B4. Run Playwright directly (`npx playwright test`) against a running build if you need e2e. |
| `grep` finds too many TODO hits | Restrict to `src/` and exclude generated directories as shown in A5. |
| `npm outdated` lists huge major jumps | Normal for a fresh spec build; record them as migration items, do not bump everything at once. |
| `find` drowns in `node_modules` | Use the `-not -path` filters shown in A1. |

## 10. Hands-on exercise

1. **Reproduce the verification table.** Run each command from Half B2 yourself and
   confirm the numbers (26 tests / 3 files; 12 tables; 12 app route areas; 9 API
   trees; 41 UI components).
2. **Produce a report.** Using the Half B5 skeleton, write a five-section audit
   report for this repository in your own notes. Put the provenance statement from
   B1 verbatim at the top.
3. **Drift hunt.** Compare the `Scripts` table in `README.md` against `package.json`
   and list every mismatch you find (you should find at least the `e2e` entry). Then
   compare the test-count sentence in `docs/releases/Release-Notes.md` with your
   `npx vitest run` output.
4. **Stretch:** apply A6 to one API route of your choice (for example
   `src/app/api/decisions/route.ts`) and identify where validation, authorization,
   and audit logging happen in its call path.

## 11. Knowledge-check questions

1. What is the provenance of this codebase, and what must an honest write-up never
   claim about it?
2. Name the seven areas of the Half A audit checklist in order.
3. What are the two documentation-drift findings recorded for this repo, and how
   were they discovered?

*(Answers: 1. Generated fresh from a master spec, v0.1.0, no upstream repository and
no prior versions — a write-up must never claim an upstream repo was audited or
migrated. 2. Directory structure, feature inventory, storage, dependencies, tech
debt, security, migration risks. 3. README lists an `npm run e2e` script that
`package.json` does not define; release notes cite 20 tests while the suite runs 26 —
both found by comparing documentation against direct execution.)*

## 12. Completion checklist

- [ ] You can explain the difference between a verified fact and an assumption.
- [ ] You reproduced all seven verification claims from Half B2.
- [ ] You wrote a five-section audit report including the provenance statement.
- [ ] You found and recorded the two documentation-drift findings independently.
- [ ] You traced validation, authorization, and audit logging in at least one API route.

## 13. Links to official docs

- Next.js App Router structure and route handlers: https://nextjs.org/docs
- Drizzle ORM (schema and migrations): https://orm.drizzle.team
- Neon PostgreSQL (connection strings, pooling): https://neon.com/docs
- Clerk (sessions, organizations): https://clerk.com/docs
- Vercel (environment variables, deployment): https://vercel.com/docs

## 14. Next tutorial

Continue with **Tutorial 03 — Preparing the Next.js 16 Development Environment**
(`education/tutorials/03-preparing-the-nextjs-16-development-environment.md`), where
you configure Clerk, Neon, and the environment variables that turn the fail-closed
app you have been exploring into a fully working system.
