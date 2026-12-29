# Release Notes — GREYMATTER HUMANGUARD AI

Format: [Keep a Changelog](https://keepachangelog.com)-inspired. Versions in this
file are generated from actual implementation state — features listed below are
implemented and verified as described in the accompanying documentation.

---

## v0.1.0 — Initial implementation build

**Status:** Deployable application build (auth/database configuration required at deployment).
**Release date:** 2026-12-30 (implementation date — no production deployment has occurred yet).

### New features

- Public website: Home, About, Features, How It Works, Research & Evidence, Case
  Studies (detail pages), Pricing-ready, Contact (validated form; delivery
  integration point documented).
- Authentication via Clerk: sign-in/sign-up routes, protected route groups,
  server-side guards, organization membership mirroring, session-based user
  sync. **Fail-closed when unconfigured** — no demo bypass of user data.
- Decision Verification Assistant: 6-step wizard (decision → AI recommendation →
  7-point verification checklist → human decision → reasoning → save), server
  actions with Zod validation, derived verification status, searchable/filterable
  history, detail view, CSV export of owned records.
- Automation-bias risk indicators: 6 evidence-based indicators with transparent
  formulas, supporting observations, sample sizes and windows; 5-decision minimum
  sample; acceptance-rate-alone constraint; Low/Moderate/Elevated/High/insufficient-data
  levels. Implemented as pure functions with unit tests.
- Calibration Lab: Bayesian updating exercises with natural frequencies,
  likelihood ratios; confidence calibration with Brier score, expected calibration
  error and reliability bins. All math unit-tested (`src/lib/calibration/bayes.ts`).
- Learning pathway: 7 modules across Beginner/Intermediate/Advanced with progress
  persisted in PostgreSQL.
- Case Files: 4 documented real-world cases with references (aviation, clinical
  decision support, legal citations, UK Post Office Horizon).
- Evidence Library: 13 curated real research references with per-item relevance
  notes.
- Assessments: 3 question banks (server-side grading — answer keys never sent to
  the client), attempt history.
- Training games: 8 seeded scenarios, structured scoring (100/60/0), session
  history.
- Organization dashboard (Clerk orgs): aggregate process metrics, decisions-by-
  category chart, member list, CSV export, strict tenant isolation, aggregate-only
  privacy posture.
- API surface: `/api/me`, `/api/dashboard`, `/api/assessments(+/[id])`,
  `/api/progress`, `/api/decisions(+/[id],/export)`, `/api/scenarios(+/[slug])`,
  `/api/training/sessions`, `/api/training/history`,
  `/api/analytics/overview`, `/api/analytics/indicators`,
  `/api/organizations(+/[id]/members,/[id]/export)`.

### Security

- Clerk session verification server-side on every protected path (pages,
  actions, route handlers) via `src/lib/auth/guards.ts`.
- Next.js 16 `proxy.ts` route protection.
- Organization access assertions before any org-scoped query; membership source
  of truth is Clerk, DB mirror is analytics-only.
- Zod validation on all external input; assessment scores computed server-side only.
- Parameterized queries via Drizzle ORM; no string-built SQL.
- Secrets server-only (`server-only` imports); `.env.example` documents each
  variable's visibility.
- Audit logging on decision create/update/export and assessment/training submissions.
- No credentials stored in the application database (Clerk manages identity).

### Bug fixes (during implementation verification)

- JSONB checklist columns could be returned by postgres.js as a JSON *string*,
  making checklist property reads silently return undefined (UI would show all
  steps "not recorded"). Fixed by a parse-tolerant `parseChecklist()` helper
  used at every JSONB read site, with a regression test
  (src/features/decisions/checklist.test.ts).
- Added the missing `e2e` npm script (`playwright test`) referenced by the
  Playwright config; added the training scoring test referenced by the service
  (tests/training-scoring.test.ts + src/features/training/scoring.ts).

### Known limitations

- Billing/payments not implemented (Pricing page is pricing-ready by design).
- Contact form validates and confirms but does not send email (integration point
  documented).
- Departments table exists but department-level assignment/filtering is roadmap.
- Organization member list mirrors membership on first app use per member (a
  webhook for `organizationMembership.created` is a documented enhancement).
- Audit-log retention job is documented but not scheduled (Vercel Cron recommended).
- Theme toggle: follows system preference; in-app toggle is roadmap.

### Migration / deployment notes

- Fresh deployment: configure Clerk + Neon environment variables, run
  `npm run db:push` (or `db:migrate`) and `npm run db:seed`, then deploy. Full
  instructions: `docs/guides/Deployment-Guide.docx`.
- No prior versions exist; no migration steps required.

### Verification summary (this release)

- `vitest` suite: 26 tests passing across 3 files (Bayesian math, Brier/ECE,
  risk indicator constraints and thresholds, checklist JSONB parsing,
  verification-status derivation, training scoring matrix).
- Playwright E2E: 5 public/fail-closed specs passing, 1 authenticated-flow
  template gated on `E2E_CLERK_READY`.
- Production build (`next build`) passing on Next.js 16.5.3 / React 19.3.1.
- Database schema, migrations and seed verified against a live PostgreSQL 19
  instance in the development sandbox.
- End-to-end Clerk + Neon production verification requires platform accounts and
  is documented as a deployment checklist in the Deployment Guide.
