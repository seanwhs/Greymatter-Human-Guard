> ✅ Verified against the implementation (v0.1.0).

# Tutorial 01 — Project Overview and Development Roadmap

**Where we are in the series.** This is the first of seven foundation tutorials for
GREYMATTER HUMANGUARD AI, a real Next.js 16 application you will study, run, and
eventually extend. Before you write a single line of code, you need two things: an
accurate mental model of what the product does (and deliberately does not do), and a
roadmap of how the series gets you from a cold clone to a working development
environment. This tutorial gives you both. Everything described here was verified
against the actual repository — every file path, command, and behavior you see below
exists in the codebase.

## 1. Learning objectives

By the end of this tutorial you will be able to:

- Describe what GREYMATTER HUMANGUARD AI measures (documented verification activity)
  and what it explicitly does not claim (bias diagnosis, decision correctness).
- Name every layer of the technology stack and the role each piece plays.
- Run the application locally without any external accounts and observe its
  fail-closed behavior.
- Explain why the app "degrades to configuration notices" instead of offering a demo
  bypass of user data.
- Locate the authoritative documentation for the project (README, release notes,
  architecture docs).

## 2. Prerequisites

- Node.js 20 or newer and npm 10 or newer (run `node -v && npm -v` to check).
- Basic terminal familiarity (change directory, run commands).
- No prior Next.js, React, or PostgreSQL experience is required for this part.
- No Clerk or Neon accounts yet — Part 3 sets those up. Everything in this tutorial
  works without them.

## 3. Concepts in plain English

**The product.** GREYMATTER HUMANGUARD AI is a SaaS platform for *human oversight of
AI-assisted decisions*. It does not make decisions for people. It gives individuals
and organizations structured tools: a 6-step decision verification wizard, a learning
pathway, calibration training with verified math, evidence-based (strictly
non-diagnostic) risk indicators, and organization-level analytics with strict tenant
isolation.

**Measured vs. claimed.** The README (`README.md`, section "What the platform does —
and deliberately does not") draws a hard line the whole codebase respects: the
platform measures *documented verification activity* — completed checklists, recorded
reasoning, attached evidence, decision records. It never claims to diagnose
psychological bias, never guarantees a decision was correct, and never ranks
individuals. Two rules are enforced in code and by unit tests: acceptance rate alone
never raises a risk level, and fewer than five decisions in a window reports
"not enough data".

**The stack.** One line per piece:

| Piece | Role |
|---|---|
| Next.js 16.5.3 (App Router, Turbopack) | Web framework; pages, API routes, route protection |
| React 19.3.1 | UI runtime; Server Components by default |
| TypeScript (strict) | Types across the whole codebase |
| Tailwind CSS v4 | Styling, configured in CSS (no config file) |
| shadcn/ui (radix base) | UI components, copied into `src/components/ui/` |
| Clerk 7 | Identity provider (sign-in, organizations) |
| Drizzle ORM 0.45.4 + postgres.js | Typed SQL against PostgreSQL |
| Neon PostgreSQL | Managed database target |
| Zod | Validation of all external input |
| Vitest + Playwright | Unit tests (26 passing) and end-to-end specs |

**Fail-closed.** With no Clerk keys, the app still boots: public marketing pages
render, protected routes render a configuration notice instead of data, and API
routes return `503 auth_not_configured`. There is no demo mode that fakes a user.
This is a security property, not a limitation — you will see it live in Step 4.

**The series roadmap.** The `education/tutorials/` series is a 26-part track (see the
documentation map in `README.md`). Parts 01–07, which you are starting now, build the
foundation:

1. **01 — Project overview and roadmap** (this file)
2. **02 — Auditing the existing project** — audit methodology plus this repo's
   documented bootstrap provenance
3. **03 — Preparing the Next.js 16 development environment** — Clerk, Neon, env vars
4. **04 — Understanding React 19 and the App Router** — server/client split, layouts
5. **05 — Setting up Tailwind CSS and shadcn/ui** — styling pipeline
6. **06 — Searching and installing shadcn registry components** — the registry model
7. **07 — Designing the application architecture** — layers, guards, data model

## 4. Step-by-step instructions

Work from the repository root throughout.

**Step 1 — Verify your toolchain.**

```bash
node -v   # expect v20.x or newer
npm -v    # expect 10.x or newer
```

**Step 2 — Install dependencies.**

```bash
npm install
```

The `package.json` contains an `allowScripts` section that explicitly permits the
esbuild post-install scripts; other build scripts are blocked by default. That is
expected and safe.

**Step 3 — Look at the project shape.**

```bash
ls src
ls "src/app/(app)" "src/app/(marketing)"
ls src/features src/lib src/content
```

Compare what you see with the architecture map in `README.md`. The app is split into
a public marketing group, an authenticated app group, API route handlers, feature
services, and shared library primitives.

**Step 4 — Run the app with zero configuration.**

```bash
cp .env.example .env.local   # leave the values empty for now
npm run dev
```

Open `http://localhost:3000`. The marketing home page renders fully. Now navigate to
`http://localhost:3000/dashboard`. You will not see user data — you will see an
explicit configuration notice telling you which environment variables are missing
(`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`).

**Step 5 — Run the test suite.**

```bash
npm test
```

Verified output on this repository: **3 test files, 26 tests, all passing** — covering
Bayesian math and Brier/ECE scoring (`src/lib/calibration/bayes.test.ts`), risk
indicator constraints (`src/lib/risk/indicators.test.ts`), and checklist JSONB
parsing (`src/features/decisions/checklist.test.ts`).

**Step 6 — Run the static checks.**

```bash
npm run typecheck   # tsc --noEmit (strict mode)
npm run lint        # eslint .
```

Both are part of the normal development loop you will use in every later part.

## 5. Real code from this repo

The full script inventory, from `package.json`:

```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "eslint .",
  "typecheck": "tsc --noEmit",
  "test": "vitest run",
  "test:watch": "vitest",
  "db:push": "drizzle-kit push",
  "db:generate": "drizzle-kit generate",
  "db:migrate": "drizzle-kit migrate",
  "db:studio": "drizzle-kit studio",
  "db:seed": "tsx db/seed/seed.ts"
}
```

The fail-closed flag source of truth, from `src/lib/config-flags.ts`:

```ts
export function isClerkConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
  );
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
```

The root layout mounts Clerk only when keys exist, from `src/app/layout.tsx`:

```tsx
const clerkReady = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
);

const content = clerkReady ? <ClerkProvider>{children}</ClerkProvider> : <>{children}</>;
```

## 6. Why key decisions were made

**Conditional Clerk mounting.** `ClerkProvider` throws without publishable keys, so
mounting it conditionally lets the app boot for local exploration before you create a
Clerk account. The condition uses the same `isClerkConfigured` logic inline in the
root layout because layouts render on the server where the check is free.

**No demo bypass.** Faking a signed-in user with sample data would make every
authorization guard unreliable. Instead the app fails closed — the dashboard renders
`ConfigNotice` (from `src/components/shared/config-notice.tsx`) and API routes return
`503 auth_not_configured` via `src/lib/api/respond.ts`. When you do connect real
keys, the same guards that refused unconfigured access now enforce real access.

**Turbopack by default.** Next.js 16 uses Turbopack for `next dev`, and this repo's
`next.config.ts` wires the Tailwind loader through `turbopack.rules` with
`@tailwindcss/turbopack`. You get fast startup with no extra configuration.

## 7. Expected result

After this tutorial you have:

- Dependencies installed and the dev server running at `http://localhost:3000`.
- The marketing site rendering; `/dashboard` showing the Clerk configuration notice
  (because keys are intentionally absent).
- `npm test` green (26/26) and `npm run typecheck` / `npm run lint` clean.
- A mental map: marketing group vs. app group vs. API routes, features, lib, content.

## 8. Common mistakes

- **Editing `.env.example` instead of `.env.local`.** The example file is a template;
  Next.js loads `.env.local` for local development.
- **Committing `.env.local`.** It holds server-only secrets later. Keep it out of git.
- **Expecting user data without Clerk keys.** The configuration notice is correct
  behavior. If you see data while unconfigured, that would be a bug.
- **Using Node 18.** Next.js 16 requires a modern Node; `node -v` should show 20+.

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Port 3000 already in use | Another dev server is running: `npm run dev -- -p 3001`. |
| `npm install` blocks build scripts | Expected except allowlisted `esbuild`; listed in `package.json` → `allowScripts`. |
| `npm test` fails to start | Confirm Node ≥ 20; re-run `npm install`. |
| `/dashboard` shows raw error instead of notice | You set only one of the two Clerk variables; both are required (see `src/lib/config-flags.ts`). |

## 10. Hands-on exercise

1. List the twelve authenticated route directories under `src/app/(app)/` and match
   each to a feature area named in the release notes
   (`docs/releases/Release-Notes.md`). Two of them — `case-files` and `evidence` —
   are content areas; the rest map to feature services in `src/features/`.
2. Run `npm run db:studio` without a `DATABASE_URL` and observe how it fails. Write
   one sentence explaining which flag in `src/lib/config-flags.ts` corresponds to
   that failure.
3. Skim `README.md` end to end and note the two rules about risk indicators
   (acceptance rate alone never raises a level; fewer than five decisions reports
   "not enough data"). You will meet the enforcing unit tests in Part 7.

## 11. Knowledge-check questions

1. What does the application measure, and what does it refuse to claim?
2. Why does the root layout conditionally mount `ClerkProvider`, and what happens on
   protected routes when keys are absent?
3. Which command runs the unit tests, and how many currently pass?

*(Answers: 1. Documented verification activity — checklists, reasoning, evidence,
decision records; it never diagnoses bias, guarantees correctness, or ranks
individuals. 2. `ClerkProvider` requires publishable keys to exist; without them the
provider is skipped, protected routes render `ConfigNotice`, and server guards fail
closed. 3. `npm test` — 26 tests across 3 files, all passing.)*

## 12. Completion checklist

- [ ] Node ≥ 20 and npm ≥ 10 confirmed.
- [ ] `npm install` completed.
- [ ] Dev server boots and the marketing home page renders.
- [ ] `/dashboard` shows the configuration notice (no keys configured).
- [ ] `npm test` reports 26 passing tests.
- [ ] `npm run typecheck` and `npm run lint` run clean.
- [ ] You can name the seven parts of the foundation series and what each covers.

## 13. Links to official docs

- Next.js documentation: https://nextjs.org/docs
- React documentation: https://react.dev
- Clerk documentation: https://clerk.com/docs
- Neon documentation: https://neon.com/docs
- Drizzle ORM documentation: https://orm.drizzle.team
- Vercel documentation (deployment target): https://vercel.com/docs

## 14. Next tutorial

Continue with **Tutorial 02 — Auditing the Existing Project**
(`education/tutorials/02-auditing-the-existing-project.md`), where you learn a
repeatable audit methodology and review this codebase's documented provenance and
verification trail.
