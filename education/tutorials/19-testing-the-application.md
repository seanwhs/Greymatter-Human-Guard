# Part 19 — Testing the Application

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Parts 14–18 built the risk engine, the Calibration Lab, assessments and training, the analytics
dashboards and the audit/export layer. This final part documents how the repository tests what it
claims: the **Vitest unit suite** for the pure logic (26 tests across three files, all passing as
of this writing) and the **Playwright end-to-end specs** for the rendered application — including
the public/fail-closed specs that deliberately run in an environment with no Clerk configuration.

Being precise about what is and is not tested is part of the test documentation itself, so this
part names the gaps honestly: there is no `e2e` script in `package.json`, and the training
scoring matrix references a unit-test file that does not yet exist.

## Learning objectives

1. Run and interpret the Vitest suite (`npm test`, `npm run test:watch`) and explain the
   configuration: jsdom environment, setup file, include patterns, `globals: false` and the `@`
   alias.
2. Describe what the 26 unit tests cover — the risk engine (6), the calibration math (14) and the
   checklist parser/derivation (6) — and why pure logic is the right unit-test target.
3. Run the Playwright suite against a production build, including the `E2E_BASE_URL` override.
4. Explain the fail-closed E2E strategy: specs that pass *without* Clerk credentials, skips that
   activate when credentials exist, and the authenticated-flow template.
5. Identify the known gaps (missing `e2e` npm script, missing `tests/training-scoring.test.ts`)
   and close them.

## Prerequisites

- All earlier parts, especially Part 14 (risk tests), Part 15 (calibration tests) and Part 16
  (the training scoring matrix).
- Node and npm available; dependencies installed (`npm install`).
- For E2E only: a production build running locally (`npm run build && npm start`) and, for the
  authenticated template, configured Clerk keys plus a database.

## Concepts in plain English

**The testing pyramid in this repo.** The heavy lifting is at the bottom: pure functions with
deterministic inputs get exhaustive, fast unit tests. The middle (services touching the database)
is exercised through the typed Drizzle queries rather than mocked integration suites. The top is
a thin Playwright layer that verifies the rendered application serves its documented messages and
fails closed when auth is unconfigured.

**Vitest with `globals: false`.** Test files import `describe`, `it` and `expect` explicitly from
`vitest`. That keeps every dependency visible and means a file cannot accidentally rely on global
pollution.

**jsdom plus jest-dom.** The environment is `jsdom` and `src/test-setup.ts` imports
`@testing-library/jest-dom/vitest`, so DOM matchers (`toBeInTheDocument`, `toContainText`, …)
are available should component tests be added. The current suite is logic-only, so nothing
renders yet — the setup anticipates that.

**Playwright without a web server config.** The Playwright config does not start a server and has
no `webServer` entry; it expects the app already running at `baseURL` —
`process.env.E2E_BASE_URL ?? "http://localhost:3000"`. The config's comment says "`npm run e2e`
expects the production server on localhost:3000 (`npm run build && npm start`)" — note, however,
that **`package.json` currently defines no `e2e` script at all**, so you run the suite with
`npx playwright test`. (Adding the script is the exercise.)

**Fail-closed as a testable behaviour.** With Clerk unconfigured, visiting `/dashboard` must show
the "Authentication is not configured yet" notice rather than an error or a demo bypass. That is a
real product guarantee, so it is a real test — skipped when a Clerk publishable key *is* present,
because then the route behaves differently.

## Step-by-step instructions

**Step 1 — Run the unit suite.**

```bash
npm test          # vitest run — one pass, exits
npm run test:watch  # vitest — watch mode during development
```

You should see: `Test Files 3 passed (3)`, `Tests 26 passed (26)`.

**Step 2 — Read the Vitest configuration.**
`vitest.config.ts` at the repo root wires four things: the React plugin (for future component
tests), `environment: "jsdom"`, `setupFiles: ["./src/test-setup.ts"]`, and the include patterns
`src/**/*.test.ts`, `src/**/*.test.tsx` and `tests/**/*.test.ts`, with `globals: false`. The
`resolve.alias` maps `@` to `src`, so tests import app code exactly as the app does.

**Step 3 — Study the three test files and what each pins down.**

- `src/lib/risk/indicators.test.ts` — 6 tests: the sample-size guard (below 5 decisions returns
  one `insufficient_data` indicator and nothing else), the ethical constraint (10/10 acceptance
  with complete verification stays `low` on every indicator), the acceptance-without-verification
  thresholds (`high` at 8/10, `elevated` at 5/10, `moderate` at 3/10), verification activity,
  contradictory evidence, and the high-impact sub-sample guard.
- `src/lib/calibration/bayes.test.ts` — 14 tests: the mammography anchor (posterior ≈ 0.0776 with
  per-10,000 frequencies), likelihood-ratio arithmetic, a near-perfect test with a positive prior,
  validation rejections, odds updating (LR 1 = no change), multiplied evidence (LR 3 × LR 2 → 0.4),
  Brier edge cases and the mixed 0.025 case, 10-point binning, and ECE of 0 (calibrated) and 0.4
  (overconfident).
- `src/features/decisions/checklist.test.ts` — 6 tests: `parseChecklist` accepting JSON strings
  (the Postgres JSONB round-trip), passing objects through, and neutralising null/undefined/
  garbage; `deriveVerificationStatusSafe` mapping 7 steps → `verified`, 1–6 →
  `partially_verified`, 0 → `unverified`.

Together these three files are the "verified math" guarantee repeated across the product's UI
copy.

**Step 4 — Write a new unit test in the established style.**
Use the existing factories as models (the risk tests' `fact()` helper builds a default
`DecisionFact` and spreads overrides). Prefer `toBeCloseTo` for floats; assert on observable
contracts, not implementation details; keep one behaviour per `it`.

**Step 5 — Build and start the production server for E2E.**

```bash
npm run build
npm start          # serves on http://localhost:3000
```

The config comment is explicit that the suite targets the production server, not `next dev`.

**Step 6 — Run the E2E specs.**
In a second terminal:

```bash
npx playwright test
```

Point it elsewhere with an env var if your server runs on another port:

```bash
E2E_BASE_URL=http://localhost:3100 npx playwright test
```

**Step 7 — Interpret the E2E results.**
`tests/e2e/public.spec.ts` contains two describe blocks plus a template:

- *public site* — 4 specs: the home page shows the "Think independently" h1 and the
  "Start learning free" CTA; the case-study flow navigates `/case-studies` → the Horizon detail
  page and finds "What the records establish"; the research page lists real citations
  (Parasuraman, Human Factors); the pricing page discloses that billing is not yet wired.
- *fail-closed protection* — 1 spec: `/dashboard` shows "Authentication is not configured yet"
  when Clerk is unconfigured. It `test.skip`s itself when
  `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is set, because the notice only appears in the unconfigured
  state.
- *authenticated flows* — a registration template that skips unless `E2E_CLERK_READY` is set and
  Clerk + Neon credentials are configured; its body is intentionally environment-specific.

So in a bare environment: 5 passing specs and 1 skipped template. With a Clerk key present, the
fail-closed spec joins the skip list by design.

**Step 8 — Inspect failures.**
`playwright.config.ts` sets `trace: "retain-on-failure"`; open the trace from the HTML report
(`npx playwright show-report`) to step through a failing run. `retries: 0` means a failure is a
real failure, not flake — fix the app or make the test deterministic. `timeout: 30_000` bounds
each test.

**Step 9 — Add the missing convenience script (exercise).**
Add to `package.json`:

```json
"e2e": "playwright test"
```

after which `npm run e2e` matches the config's comment. Until then, use `npx playwright test` —
and be aware the discrepancy is documented here precisely because it exists.

**Step 10 — Close the scoring-matrix gap (exercise).**
`src/features/training/service.ts`'s header says the scoring matrix is "unit-tested in
tests/training-scoring.test.ts", but that file does not exist in the repository (the 26 current
tests live in the three files listed above). Creating it — exact match → 100, the
`verify_first`↔`escalate` near-miss → 60 in both directions, everything else → 0 — is the Part 16
hands-on exercise; the Vitest include patterns already cover `tests/**/*.test.ts`.

## Real code excerpts

The unit-test configuration — `vitest.config.ts` (full file):

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "tests/**/*.test.ts"],
    globals: false,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
});
```

The setup file — `src/test-setup.ts` (full file):

```ts
import "@testing-library/jest-dom/vitest";
```

The E2E configuration — `playwright.config.ts` (full file):

```ts
import { defineConfig } from "@playwright/test";

/**
 * E2E configuration.
 *
 * `npm run e2e` expects the production server on localhost:3000
 * (`npm run build && npm start`). Specs tagged "public" run without Clerk
 * credentials; specs tagged "auth" require configured Clerk keys + a Neon
 * database and are skipped otherwise (see tests/e2e/*.spec.ts).
 */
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

The conditional skips — `tests/e2e/public.spec.ts` (abridged):

```ts
test("dashboard shows configuration notice when Clerk is unconfigured", async ({ page }) => {
  test.skip(Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY), "Runs only without Clerk keys");
  await page.goto("/dashboard");
  await expect(page.getByText("Authentication is not configured yet")).toBeVisible();
});

test.skip(
  !process.env.E2E_CLERK_READY,
  "Requires E2E_CLERK_READY=1 plus configured Clerk and database",
);
```

A representative unit test — `src/lib/risk/indicators.test.ts`:

```ts
describe("sample-size guard", () => {
  it("reports insufficient_data below 5 decisions and nothing else", () => {
    const facts = [fact({ humanDecision: "accepted" }), fact({ humanDecision: "accepted" })];
    const indicators = computeRiskIndicators(facts);
    expect(indicators).toHaveLength(1);
    expect(indicators[0].severity).toBe("insufficient_data");
    expect(overallRiskLevel(indicators)).toBe("insufficient_data");
  });
});
```

## Why key decisions were made

**Unit-test the math, not the wiring.** The product's credibility rests on two pure modules — the
risk engine and the calibration library — so that is where test effort concentrates. Pure
functions admit exhaustive edge cases (empty inputs, boundary thresholds, invalid probabilities)
cheaply and deterministically; mocking a database to test the same arithmetic would buy flakiness,
not confidence.

**Ethics constraints as executable tests.** The acceptance-rate rule from Part 14 is not a
comment: it is a failing build if violated. When a guarantee is central to the product, it belongs
in the suite, with a describe block named after the guarantee
("ethical constraint: acceptance rate alone never signals risk") so any future reader understands
what the test protects.

**E2E against the production build.** `next dev` masks issues (lazy compilation, different error
surfaces). Building and starting makes the E2E run against what ships, which is why the config
comments say `npm run build && npm start` rather than pointing at the dev server.

**Tests that pass with *no* infrastructure.** The public/fail-closed specs need no Clerk keys, no
database and no environment file — so a fresh clone can prove the site serves and the protected
routes fail closed within minutes of checkout. Credentials-dependent behaviour self-skips with an
explicit message instead of failing mysteriously.

**`globals: false`.** Explicit imports keep the dependency graph honest and play well with
tree-shaking and linting; the cost is one import line per test file.

**Honest gaps.** The missing `e2e` script and the referenced-but-absent
`tests/training-scoring.test.ts` are documented rather than papered over. A tutorial that pretends
`npm run e2e` works would cost its reader a broken command and its authors their credibility.

## Expected result

- `npm test` → `Test Files 3 passed (3)`, `Tests 26 passed (26)` in about two seconds.
- `npm run typecheck` and `npm run lint` pass on a clean tree (both are part of the repo's quality
  gates alongside tests).
- After `npm run build && npm start` and `npx playwright test` in a bare environment: 5 passing
  (4 public-site specs + the fail-closed dashboard spec) and 1 skipped (the authenticated
  template), on the chromium project.
- With `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` set, the fail-closed spec reports as skipped; with
  `E2E_CLERK_READY=1` and credentials, the authenticated template runs against your configured
  environment.

## Common mistakes

- **Running Playwright against `next dev`** — or against nothing at all. The config has no
  `webServer`; without a started server every spec fails with connection errors. Build and start
  first.
- **Assuming `npm run e2e` works.** It does not, today — `package.json` has no such script. Use
  `npx playwright test` (or add the script as in Step 9).
- **Writing global `describe/it`** — with `globals: false` you must import them from `vitest`;
  otherwise the file fails with `describe is not defined`.
- **Using `toBe` on floating-point results** — the calibration assertions rely on
  `toBeCloseTo(expected, digits)`; exact equality of computed floats is a flake factory.
- **Testing private thresholds by re-implementing them.** Assert on the function's output contract
  (severity, counts), not on copied formulas that will drift from the source.
- **Ignoring a skip's reason.** Skips here encode environment requirements; if you see unexpected
  skips, check which env vars (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `E2E_CLERK_READY`) are set in
  your shell, not only in `.env.local` (Playwright does not load `.env.local` into the test
  process for these checks).
- **Committing test artifacts** — `test-results/` and `playwright-report/` are local; keep them out
  of version control.

## Troubleshooting

- **Vitest "Cannot find module @/lib/…"** — the alias maps `@` → `src` via `resolve.alias`; this
  breaks if you move `vitest.config.ts` or run it outside the repo root.
- **Tests pass locally but the count differs in CI** — check that CI runs the same command
  (`npm test`, i.e. `vitest run`) and that no new `*.test.ts` files were added outside the include
  patterns.
- **E2E: "net::ERR_CONNECTION_REFUSED"** — the server is not running, or it is on a different
  port; start it (`npm run build && npm start`) or set `E2E_BASE_URL`.
- **The fail-closed spec is skipped unexpectedly** — a Clerk publishable key is present in the
  environment (e.g., exported in your shell). Unset it for that run; the test is correct to skip.
- **Playwright browsers not installed** — run `npx playwright install chromium` (the config's only
  project is chromium).
- **Flaky navigation assertions** — prefer role-based queries
  (`getByRole("heading", { level: 1 })`, `getByRole("link", { name: /…/ })`) as the suite does;
  avoid timing hacks, and remember `retries: 0` means real failures need real fixes.
- **A unit test importing `"server-only"` modules fails** — `import "server-only"` throws outside
  a server bundle; test the pure function directly (see the Part 16 exercise note) or restructure
  so the pure logic lives in an importable module.

## Hands-on exercise

Bring the repository's test story to its own documented standard:

1. Add `"e2e": "playwright test"` to `package.json` scripts, verify `npm run e2e` runs the suite
   against your production build, and remove the discrepancy this tutorial documents.
2. Create `tests/training-scoring.test.ts` (the Part 16 exercise) so the comment in
   `src/features/training/service.ts` becomes true; aim for the 100/60/0 matrix and both
   near-miss directions.
3. Add one E2E spec to the *public site* block for a route that currently has none — check
   `/research` or `/case-studies` for an untested documented claim, and assert it with role-based
   queries.
4. Run the full quality gate in order: `npm run lint && npm run typecheck && npm test && npm run
   build && npm start` then `npm run e2e`, and record the totals (unit tests and E2E pass/skip
   counts) in your notes.

## Knowledge-check questions

1. Why does the suite target the production build rather than `next dev`, and which config value
   controls where Playwright looks for the server?
2. What makes the ethical-constraint test from Part 14 more than documentation, and what would you
   expect to see if someone changed the acceptance-rate thresholds?
3. Which environment variables gate the two conditional skips in `tests/e2e/public.spec.ts`, and
   which way does each gate swing?

*(Answers: 1. Dev-mode behaviour can differ from what ships (lazy compilation, different error
surfaces); `baseURL` — `process.env.E2E_BASE_URL ?? "http://localhost:3000"` — controls it, with
no `webServer`, so you must start the server yourself. 2. It is executed by `npm test` and fails
the build if the constraint regresses; raising a level for a fully-verified acceptance set would
fail the test (and lowering thresholds would fail the 8/10, 5/10, 3/10 threshold test).
3. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` — when *set*, the fail-closed dashboard spec skips (the
notice only appears unconfigured); `E2E_CLERK_READY` — when *unset*, the authenticated template
skips.)*

## Completion checklist

- [ ] `npm test` passes 26 tests across 3 files, and you can name what each file pins down.
- [ ] You can explain the Vitest config: jsdom, setup file, include patterns, `globals: false`,
      `@` alias.
- [ ] The production build runs on port 3000 and `npx playwright test` reports 5 passing /
      1 skipped in a bare environment.
- [ ] You know the two honest gaps: no `e2e` script in `package.json`, no
      `tests/training-scoring.test.ts` — and how to close both.
- [ ] `npm run lint` and `npm run typecheck` pass on your tree.

## Official docs

- Vitest — https://vitest.dev
- Playwright — https://playwright.dev
- shadcn/ui Chart — https://ui.shadcn.com/docs/components/chart
- Next.js — https://nextjs.org/docs
- Drizzle ORM — https://orm.drizzle.team

## Next tutorial

Part 20 — **Implementing Security Controls**, which steps back from feature work and audits the
application as an attacker would: the fail-closed guards, Zod boundaries, server-only grading and
aggregate-only exports this series built, viewed as one coherent security posture. (If you want a
hands-on continuation of this part first, close the two testing gaps from the exercise above, then
add component tests for `RiskBadge` and the Calibration Lab using the jsdom + jest-dom setup that
is already wired and waiting.)
