# GREYMATTER HUMANGUARD AI — Tutorial Series

A 26-part build-along series that teaches how this exact application is built —
every tutorial is verified against the v0.1.0 implementation, and code excerpts
are quoted from real files in this repository.

**How to use the series:** read in order for the full build narrative; jump to a
part when you need that capability. Each part has learning objectives,
prerequisites, real commands, verified code, common mistakes, troubleshooting,
hands-on exercises, knowledge checks, a completion checklist, and links to
official documentation.

> ✅ Verified against the implementation (v0.1.0).

## Learning sequence

| Part | Tutorial | Read it to learn |
|---|---|---|
| 01 | [Project Overview and Development Roadmap](01-project-overview-and-development-roadmap.md) | What we build, the phase plan, the stack |
| 02 | [Auditing the Existing Project](02-auditing-the-existing-project.md) | Audit methodology + this build's bootstrap audit trail |
| 03 | [Preparing the Next.js 16 Development Environment](03-preparing-the-nextjs-16-development-environment.md) | Toolchain, scaffold, installs, pitfalls |
| 04 | [Understanding React 19 and the App Router](04-understanding-react-19-and-the-app-router.md) | RSC, route groups, async request APIs |
| 05 | [Setting Up Tailwind CSS and shadcn/ui](05-setting-up-tailwind-css-and-shadcn-ui.md) | Tailwind v4 + the radix-nova init |
| 06 | [Searching and Installing shadcn Registry Components](06-searching-and-installing-shadcn-registry-components.md) | Registry-first UI practice |
| 07 | [Designing the Application Architecture](07-designing-the-application-architecture.md) | Trust zones, services, pure engines |
| 08 | [Creating the Neon PostgreSQL Database](08-creating-the-neon-postgresql-database.md) | Neon projects, pooled vs direct strings |
| 09 | [Designing the Database with Drizzle ORM](09-designing-the-database-with-drizzle-orm.md) | The 12-table schema, migrations, seed |
| 10 | [Configuring Clerk Authentication](10-configuring-clerk-authentication.md) | Keys, provider, user sync, org mirror |
| 11 | [Implementing Protected Routes and Authorization](11-implementing-protected-routes-and-authorization.md) | proxy.ts + guards, fail-closed design |
| 12 | [Building the Main Dashboard](12-building-the-main-dashboard.md) | Dashboard aggregation service |
| 13 | [Implementing Decision Verification](13-implementing-decision-verification.md) | The 6-step wizard, JSONB lesson, history |
| 14 | [Developing Automation-Bias Risk Indicators](14-developing-automation-bias-risk-indicators.md) | The indicator engine + its ethics tests |
| 15 | [Building the Calibration Lab](15-building-the-calibration-lab.md) | Verified Bayes/Brier/ECE + exercises |
| 16 | [Implementing Assessments and Training Games](16-implementing-assessments-and-training-games.md) | Server-side grading, 100/60/0 matrix |
| 17 | [Developing Organizational Analytics](17-developing-organizational-analytics.md) | Aggregate-only org dashboards |
| 18 | [Implementing Audit Logs and Data Exports](18-implementing-audit-logs-and-data-exports.md) | recordAudit + CSV surfaces |
| 19 | [Testing the Application](19-testing-the-application.md) | Vitest + Playwright strategy |
| 20 | [Implementing Security Controls](20-implementing-security-controls.md) | The three enforcement layers |
| 21 | [Preparing GitHub for Deployment](21-preparing-github-for-deployment.md) | Repo hygiene, secrets audit, branch flow |
| 22 | [Deploying the Application to Vercel](22-deploying-the-application-to-vercel.md) | Import, env vars, previews, fail-closed first deploy |
| 23 | [Configuring Clerk for Production](23-configuring-clerk-for-production.md) | Live keys, domains, organizations |
| 24 | [Configuring Neon PostgreSQL for Production](24-configuring-neon-postgresql-for-production.md) | Production DB config + verification |
| 25 | [Production Testing and Troubleshooting](25-production-testing-and-troubleshooting.md) | The first-deployment checklist |
| 26 | [Maintenance, Monitoring and Future Improvements](26-maintenance-monitoring-and-future-improvements.md) | Operations rhythm + roadmap + series recap |

## Companion materials

- **The Book** — `../GREYMATTER-HUMANGUARD-AI-Book.docx` (35 chapters, 5 parts)
- **The Workbook** — `../GREYMATTER-HUMANGUARD-AI-Workbook.docx` (25 worksheets)
- **Release Notes** — `../../docs/releases/Release-Notes.md`
- **Documentation set** — `../../docs/` (PRD, SRD, architecture, guides)

## Accuracy statement

Tutorials document only what exists in this repository. Where a platform
console (Vercel/Clerk/Neon) may change, parts say so and link official docs.
Two drift findings found and fixed during the series write-up: the missing
`e2e` npm script (added) and the missing training-scoring test (added). What
was verified locally vs. what requires your first real deployment is stated
plainly in parts 02 and 25.
