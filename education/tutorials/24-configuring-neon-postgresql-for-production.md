# Part 24 — Configuring Neon PostgreSQL for Production

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Part 23 gave the deployment real authentication. Part 24 gives it memory: you
create a Neon PostgreSQL project, point the running app at the *pooled*
connection string, apply the committed migrations using the *direct* string,
and seed the training scenarios. After this part the whole platform is live —
Part 25 then walks the verification checklist.

## Learning objectives

By the end of this part you will be able to:

1. Create a Neon project and distinguish the pooled and direct connection
   strings.
2. Explain why the app client sets `prepare: false` and when that matters.
3. Apply `db/migrations/` to production with `npm run db:migrate` and seed with
   `npm run db:seed`.
4. Verify the 12-table schema and seed data exist in the production database.
5. Choose correctly between `db:migrate` (versioned history) and `db:push`
   (quick sync) for future changes.

## Prerequisites

- Parts 21–23 complete: deployment live, Clerk configured.
- A Neon account (https://neon.com — free tier is sufficient to start).
- Local tooling from earlier parts: `npm install` done, `drizzle-kit` available
  via devDependencies.
- The repository checked out locally (migrations run from your workstation).

## Concepts in plain English

**Neon in one sentence.** Neon is managed serverless PostgreSQL: you create a
project, get a connection string, and pay-attention only to usage — the app
connects over TCP like any Postgres.

**Pooled vs direct connection strings.** Neon exposes two connection strings
per project:

- **Pooled** — routes through a connection pooler (PgBouncer-style) designed
  for many short-lived serverless connections. This is what the *running app*
  should use for `DATABASE_URL`, as `.env.example` states.
- **Direct** — one-to-one connection to the compute node. This is what
  *migrations* should use, because schema changes are long, stateful
  operations you do not want multiplexed through a pooler.

**Why `prepare: false`.** Poolers that multiplex connections do not reliably
support PostgreSQL prepared statements. The application's client therefore
creates connections with `postgres(url, { prepare: false, max: 10 })` in
`src/lib/db/index.ts`. The seed script (`db/seed/seed.ts`) does the same for
its own client. If you ever write a one-off script against the pooled URL, pass
`prepare: false` too.

**Migrations vs push.** The repo ships generated SQL under `db/migrations/`
(currently `0000_init.sql` plus metadata). `npm run db:migrate` applies that
versioned history — the reproducible choice for production. `npm run db:push`
syncs the schema directly from `src/lib/db/schema.ts` — convenient for local
experiments, but it bypasses migration files. For a production database, use
`db:migrate`.

**The 12 tables.** The schema (`src/lib/db/schema.ts`) defines: `users`,
`organizations`, `organizationMembers`, `departments`, `scenarios`,
`assessments`, `userProgress`, `decisionLogs`, `trainingSessions`,
`riskIndicators`, `auditLogs`, and `invitations`. Two of them are forward-looking:
`departments` (assignment/filtering is roadmap, Part 26) and `riskIndicators`
(trend persistence is roadmap; indicators are currently computed on demand).

**Idempotent seeding.** `db/seed/seed.ts` upserts training scenarios by slug
("safe to re-run"), loading the same content the app reads from
`src/content/scenarios`.

## Step-by-step instructions

> The Neon console changes often. **UI steps as of writing — verify against
> the current console** and https://neon.com/docs.

### Step 1: Create the Neon project

Sign up at neon.com and create a project. Choose a region close to your Vercel
deployment region to keep latency low (Vercel shows your function regions in
its settings — verify the current console for both platforms).

### Step 2: Copy both connection strings

From the project dashboard, copy:

- the **pooled** connection string (its host typically contains a pooler
  marker) → this becomes the runtime `DATABASE_URL`;
- the **direct** connection string → this is used *only* for migrations.

Treat both as secrets. `.env.example` documents the intent:

```bash
# SERVER-ONLY. Use the *pooled* connection string for the app runtime
# (PgLb/PgBouncer) and the *direct* string for migrations.
DATABASE_URL=
```

### Step 3: Set the runtime variable on Vercel

In your Vercel project, set `DATABASE_URL` to the **pooled** string
(Production + Preview, marked sensitive) and redeploy. With Clerk already
configured, the authenticated shell now reaches the database instead of showing
the "Database is not configured yet" notice.

### Step 4: Apply migrations with the direct string

From your workstation, in the repository root:

```bash
# Temporarily point drizzle-kit at the DIRECT connection string.
# drizzle.config.ts reads DATABASE_URL and drizzle-kit loads .env automatically.
# In .env.local, set DATABASE_URL=<direct connection string>
npm run db:migrate
```

`drizzle.config.ts` (verbatim) is what consumes that variable:

```ts
export default {
  schema: "./src/lib/db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    // drizzle-kit loads .env automatically; CI providers inject DATABASE_URL.
    url: process.env.DATABASE_URL!,
  },
  strict: true,
  verbose: true,
} satisfies Config;
```

The migrations directory contains the committed history (`0000_init.sql` first),
so this is the same SQL your teammates and CI would apply — no drift.

### Step 5: Seed the scenarios

```bash
npm run db:seed
```

The seed script (`db/seed/seed.ts`) reads `DATABASE_URL` via
`import "dotenv/config"`, creates its own client with `prepare: false`, and
upserts every scenario from `src/content/scenarios` by slug. It is idempotent —
running it twice is safe and changes nothing on the second pass.

### Step 6: Restore the local env and verify the database

Return your local `.env.local` to the **pooled** string (matching what the app
uses at runtime), then verify the schema either way:

- `npm run db:studio` opens Drizzle Studio against your `DATABASE_URL`; you
  should see the 12 tables and populated `scenarios`; or
- the Neon console SQL editor: `SELECT count(*) FROM scenarios;` returns the
  seeded scenario count, and a table list shows all 12 tables.

### Step 7: Confirm end-to-end in the app

On your deployment: sign in, open the dashboard, create a decision through the
wizard, submit an assessment, and open `/organization`. Data persists across
sign-out/sign-in, and the audit trail rows appear (decision create is audited).
The risk indicators view computes on demand from your decisions — there is no
scheduled job writing `riskIndicators` yet (Part 26 explains the roadmap).

## Real code and configuration excerpts

The production client — `src/lib/db/index.ts` (verbatim core):

```ts
export function getDb(): PostgresJsDatabase<typeof schema> {
  if (db) return db;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Set it in .env.local (development) or in " +
        "your Vercel project environment variables (production). See docs/guides/Deployment-Guide.docx.",
    );
  }
  client = postgres(url, { prepare: false, max: 10 });
  db = drizzle(client, { schema });
  return db;
}
```

The seed script's connection setup — `db/seed/seed.ts` (verbatim excerpt):

```ts
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
// ...
const client = postgres(url, { prepare: false });
const db = drizzle(client);
```

*(Snippets marked "conceptual" elsewhere are illustrative-only; the two above
are copied from repository files.)*

## Why key decisions were made

- **Pooled for runtime, direct for migrations.** Serverless functions open many
  short-lived connections; the pooler absorbs that. DDL is a long, stateful
  operation best done over a direct connection. `.env.example` encodes this
  rule in a comment so it travels with the code.
- **`prepare: false` at the client level.** Rather than hoping every call site
  remembers, the shared client and the seed script disable prepared statements
  unconditionally — the safe default under pooling.
- **Versioned migrations committed to git.** Anyone can reproduce the schema
  from `db/migrations/`; "the schema is whatever prod happens to have" is not
  a state this project can be in.
- **Lazy client creation.** `getDb()` connects on first use, so builds and
  preview deployments without a database never crash at import time.
- **Drizzle parameterized queries throughout.** No string-built SQL anywhere in
  the codebase (Part 20).

## Expected result

`DATABASE_URL` (pooled) is set on Vercel; migrations applied via the direct
string; scenarios seeded; Drizzle Studio / the Neon SQL editor show the 12
tables with data; the deployed app persists decisions, assessments, training
sessions, learning progress, and audit rows; the "Database is not configured
yet" notice no longer appears for signed-in users.

## Common mistakes

- **Swapping the two strings.** Using the direct string for the runtime wastes
  the pooler; using the pooled string for migrations can fail on DDL. Follow
  the `.env.example` comment.
- **Using `db:push` against production** when `db/migrations/` is the source of
  truth — the schema then diverges from the committed history. Use `db:migrate`
  in production; reserve `db:push` for scratch databases.
- **Committing the connection string** into `.env.local`… which is fine — the
  mistake is *committing it to git*. `.env*` is ignored (Part 21); keep it that
  way, and if a secret ever leaks, rotate it in Neon immediately.
- **Forgetting the seed step.** Without seed data the training games have no
  scenarios and learning content looks empty.
- **Writing a one-off script without `prepare: false`** against the pooled URL
  and hitting prepared-statement errors. The app's clients set it for you;
  your custom scripts must set it themselves (see `db/seed/seed.ts`).
- **Assuming `riskIndicators` is being written.** The table exists but no
  scheduled job writes it; indicators are computed on demand (Part 26).

## Troubleshooting

**`ECONNREFUSED 127.0.0.1:5432` or `::1:5432` when running migrations against a
local database.** `localhost` resolving to IPv6 `::1` with nothing listening is
the classic cause — use `127.0.0.1` explicitly in the connection string for
*local* PostgreSQL. Neon endpoints are remote hostnames, so if a Neon URL fails
instead, re-check that you copied the correct pooled/direct string and that the
project compute is running (it may be suspended and needs a moment to wake —
verify behaviour against current Neon docs).

**Prepared-statement errors against the pooled string.** Symptoms are errors
mentioning prepared statements/cached plans from custom scripts. The app is
already safe (`prepare: false` in `src/lib/db/index.ts`); fix your script the
same way `db/seed/seed.ts` does.

**JSONB-as-string in a migration verification query.** JSONB can come back as a
string depending on driver/version; the app normalizes with `parseChecklist()`
(`src/features/decisions/checklist.ts`) before property access. Reuse it rather
than raw `JSON.parse` in application code.

**Clerk v7 prop errors appearing while you test auth+DB together.** Unrelated
to Neon, but common at this stage: v7 removed `afterSignOutUrl` and removed the
redirect prop from `<UserButton>`; this app uses `forceRedirectUrl` on
`<SignIn>`/`<SignUp>`. Check against https://clerk.com/docs before edits.

**Migration applies but the app says database not configured.** `DATABASE_URL`
is still unset on Vercel (or set only in Preview). The flag
(`isDatabaseConfigured()` in `src/lib/config-flags.ts`) just checks the
variable's presence — set it and redeploy.

**Seed exits with "DATABASE_URL is not set".** Expected guard from
`db/seed/seed.ts` — the variable is not visible to the shell. Confirm
`.env.local` exists in the repo root (the script loads dotenv from there) and
the variable is spelled exactly `DATABASE_URL`.

## Hands-on exercise

1. Apply migrations and seed production; record the output of both commands.
2. Prove idempotency: run `npm run db:seed` twice, then compare the
   `scenarios` row count before and after the second run.
3. In the Neon SQL editor, list the 12 tables and identify which two exist for
   future features (departments; risk-indicator trends).
4. Create a decision in the app, then find its row in `decisionLogs` and its
   audit entry in `auditLogs`.
5. Point `.env.local` back at the pooled string and run `npm run db:studio` to
   browse your own data.

## Knowledge check

1. Which connection string belongs in Vercel's `DATABASE_URL`, which one do
   migrations use, and why the split?
2. What does `prepare: false` prevent, and which two files in the repo set it?
3. What is the difference between `npm run db:migrate` and `npm run db:push`,
   and which is correct for production?

Answers: (1) Pooled for runtime; direct for migrations. The pooler absorbs
many short-lived serverless connections; DDL wants a single direct session
(`.env.example` documents the rule). (2) Prepared-statement incompatibility
with pooling; `src/lib/db/index.ts` and `db/seed/seed.ts`. (3) `db:migrate`
applies the committed, versioned SQL in `db/migrations/`; `db:push` syncs the
schema straight from `src/lib/db/schema.ts` without migration files. Production
uses `db:migrate` so schema history stays reproducible.

## Completion checklist

- [ ] Neon project created; pooled and direct strings stored securely.
- [ ] `DATABASE_URL` (pooled) set on Vercel for Production + Preview; redeployed.
- [ ] `npm run db:migrate` run against the direct string successfully.
- [ ] `npm run db:seed` run; scenarios present; second run proved idempotent.
- [ ] 12 tables verified (Studio or Neon SQL editor).
- [ ] End-to-end verified: decision create, assessment, audit row visible.
- [ ] Local `.env.local` restored to the pooled string.

## Official documentation

- Neon docs: https://neon.com/docs
- Drizzle ORM / drizzle-kit: https://orm.drizzle.team
- Vercel docs (env vars): https://vercel.com/docs
- Clerk docs (previous part): https://clerk.com/docs
- GitHub docs: https://docs.github.com

## Next tutorial

**Part 25 — Production testing and troubleshooting** is the checklist to run
after *your* first deployment, plus a recap of exactly what was verified before
release.
