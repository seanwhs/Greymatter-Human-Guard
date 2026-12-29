# GREYMATTER HUMANGUARD AI

**AI decision safety, human oversight, automation-bias awareness and decision verification.**

> Think independently. Verify AI. Make better decisions.

GREYMATTER HUMANGUARD AI is a modular SaaS platform that helps individuals and
organizations maintain meaningful human oversight of AI-assisted decisions:
structured learning pathways, documented decision verification, evidence-based
(but strictly non-diagnostic) risk indicators, calibration training with verified
math, and organization-level process analytics with strict data isolation.

---

## Quick start (local development)

Requirements: Node.js ≥ 20, npm ≥ 10, and a Neon PostgreSQL connection string.

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
#    Fill in: NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, DATABASE_URL

# 3. Create schema and seed training scenarios
npm run db:push      # or: npm run db:migrate (applies db/migrations)
npm run db:seed

# 4. Run
npm run dev          # http://localhost:3000
```

**Without Clerk keys the app still boots**: public pages render, protected
routes show an explicit configuration notice, and all server-side data access
fails closed. There is no demo bypass of user data — that is a deliberate
security property.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Development server (Turbopack) |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | TypeScript strict check |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests (math, risk engine, JSONB parsing) |
| `npm run e2e` | Playwright end-to-end suite (needs a running build) |
| `npm run db:generate` / `db:migrate` / `db:push` / `db:studio` | Drizzle schema tooling |
| `npm run db:seed` | Seed training scenarios (idempotent) |

## Technology stack

Next.js 16 (App Router, `proxy.ts` route protection) · React 19 · TypeScript ·
Tailwind CSS v4 · shadcn/ui (radix base) · Clerk 7 · Neon PostgreSQL ·
Drizzle ORM · Zod · Vitest · React Testing Library · Playwright.

## Architecture at a glance

```text
src/
├── app/
│   ├── (marketing)/      Public website (Home, Features, Research, Cases…)
│   ├── sign-in|sign-up/  Clerk auth routes (fail-closed when unconfigured)
│   ├── (app)/            Authenticated shell + all feature pages
│   └── api/              Route handlers (/api/me, /api/decisions, …)
├── components/           shadcn/ui primitives + site/dashboard/calibration UI
├── features/             Feature services (server-only) + actions
│   ├── decisions/        6-step verification wizard, history, CSV export
│   ├── analytics/        Personal + organization dashboards
│   ├── assessments/      Server-side grading from question banks
│   ├── training/         Scenario game scoring (100/60/0)
│   └── learn/            Progress persistence
├── lib/
│   ├── auth/guards.ts    Server-side authz (fail-closed, org isolation)
│   ├── db/               Drizzle client + schema (12 tables)
│   ├── risk/indicators.ts  Evidence-based indicator engine (pure, tested)
│   ├── calibration/bayes.ts  Bayes/Brier/ECE primitives (pure, tested)
│   └── validation/       Zod schemas for all external input
├── content/              Curated educational content (real, cited research)
└── proxy.ts              Next.js 16 route protection
db/
├── migrations/           Generated SQL migrations
└── seed/                 Scenario seeding script
docs/                     Product/engineering/architecture/guides docs
education/                Book, workbook, tutorial series
tests/e2e/                Playwright specs
```

## What the platform does — and deliberately does not

Measured: documented verification activity — completed checklists, recorded
reasoning, attached evidence, decision records.

Not claimed: the platform does **not** diagnose psychological bias, does not
guarantee decision correctness, and never ranks individuals. Acceptance rate
alone never raises a risk level; fewer than five decisions in a window report
"not enough data" (enforced by unit tests). A completed checklist documents
that verification happened — it does not prove the decision was right.

## Documentation map

| Document | Path |
|---|---|
| Product Requirements (PRD) | `docs/product/PRD.docx` |
| Software Requirements (SRD) | `docs/engineering/SRD.docx` |
| System Architecture | `docs/architecture/System-Architecture.docx` |
| Data Architecture | `docs/architecture/Data-Architecture.docx` |
| Security Architecture | `docs/architecture/Security-Architecture.docx` |
| Admin Guide | `docs/guides/Admin-Guide.docx` |
| User Guide | `docs/guides/User-Guide.docx` |
| Deployment Guide | `docs/guides/Deployment-Guide.docx` |
| Release Notes | `docs/releases/Release-Notes.md` |
| Educational Book | `education/GREYMATTER-HUMANGUARD-AI-Book.docx` |
| Companion Workbook | `education/GREYMATTER-HUMANGUARD-AI-Workbook.docx` |
| Tutorial Series (26 parts) | `education/tutorials/` |

## Deployment

GitHub → Vercel → Clerk → Neon. Full beginner-friendly, step-by-step
instructions (including environment separation, migration execution and the
production checklist) are in `docs/guides/Deployment-Guide.docx`.

## License & attribution

Educational content cites published research; see `src/content/evidence.ts`
and the in-app Evidence Library for the reference list.
