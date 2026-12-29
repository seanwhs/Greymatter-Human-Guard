> ✅ Verified against the implementation (v0.1.0).

# Tutorial 08 — Creating the Neon PostgreSQL Database

## 1. Where we are in the series

This is part 8 of a hands-on series that rebuilds GREYMATTER HUMANGUARD AI — a
Next.js 16 application for training people to verify AI-assisted decisions.
Parts 01–07 scaffolded the project, built the public website, and created the
shared component layer. So far the app has had no persistent state: nothing
survives a refresh.

In this part we give the application a real database. GREYMATTER HUMANGUARD AI
uses Neon, a serverless PostgreSQL service, accessed through Drizzle ORM and the
`postgres.js` driver. By the end of this tutorial you will have a Neon project,
a configured `DATABASE_URL`, the schema pushed, and eight training scenarios
seeded.

Next part: [09-designing-the-database-with-drizzle-orm.md](./09-designing-the-database-with-drizzle-orm.md) —
how the schema itself is written and versioned.

## 2. Learning objectives

By the end of this tutorial you will be able to:

1. Create a Neon project and locate its **pooled** and **direct** connection strings.
2. Configure `DATABASE_URL` locally (`.env.local`) and explain why it must never
   reach the browser bundle.
3. Explain what `prepare: false` means and why Neon's pooled endpoint requires it.
4. Push the existing Drizzle schema into a fresh database and run the idempotent
   seed script.
5. Predict exactly what the application does when `DATABASE_URL` is missing
   (it fails closed — no crash loops, no demo data).

## 3. Prerequisites

- Parts 01–07 completed: the repository cloned, `npm install` run at least once.
- Node.js 20+ and npm available on your `PATH`.
- A free account at [neon.com](https://neon.com) (the Free plan is sufficient).
- Read access to these repo files (we will quote them):
  - `.env.example`
  - `src/lib/db/index.ts`
  - `db/seed/seed.ts`
  - `drizzle.config.ts`

## 4. Concepts in plain English

**Serverless Postgres.** Neon runs managed PostgreSQL and can scale compute to
zero between requests. That model suits Next.js deployments (for example on
Vercel), where many short-lived serverless functions open connections
independently instead of one long-lived server.

**Pooled vs direct connection strings.** In front of every Neon compute sits
PgBouncer, a connection pooler. Neon therefore gives you two strings per branch:

- The **pooled** string's host contains `-pooler` (for example
  `ep-cool-name-a1b2c3d4-pooler.eu-central-1.aws.neon.tech`). PgBouncer multiplexes
  many clients over few real server connections — exactly what serverless needs.
- The **direct** string connects straight to Postgres. Migrations and DDL should
  use it.

PgBouncer in transaction mode does not support named prepared statements. The
`postgres.js` driver prepares statements by default, so the application passes
`prepare: false` — you will see this in `src/lib/db/index.ts`.

**Server-only configuration.** `DATABASE_URL` contains credentials. The client
module imports `server-only`, which makes any accidental import from a client
component a build error rather than a leaked secret.

**Fail closed.** When the database is not configured, the application does not
fall back to fake data. Protected pages render a configuration notice and the
data layer throws a descriptive error. Absence of configuration is never an
authorization bypass.

## 5. Step-by-step instructions

### Step 1 — Create the Neon project

1. Sign in at [neon.com](https://neon.com) and open the console.
2. Choose **New project**. Any name works — the repository uses the logical name
   `greymatter-humanguard-ai`. Pick a Postgres version (16 or later) and the
   region nearest your users.
3. When the project is ready, Neon shows the connection details. Use the
   **pooled** connection string for the next step; keep the **direct** string
   noted for migrations in Tutorial 09.

### Step 2 — Configure the environment

Copy the template and fill in the database URL:

```bash
cp .env.example .env.local
```

Then edit `.env.local` so the Neon section reads (value from your Neon console):

```dotenv
# SERVER-ONLY. Use the *pooled* connection string for the app runtime
# (PgLb/PgBouncer) and the *direct* string for migrations.
DATABASE_URL=postgresql://USER:PASSWORD@ep-XXXX-pooler.REGION.aws.neon.tech/neondb?sslmode=require
```

The Clerk variables in the same file are covered in Tutorial 10 — leave them
empty for now; the app is built to start without them.

### Step 3 — Install dependencies (if you have not already)

```bash
npm install
```

The database stack is already pinned in `package.json`: `drizzle-orm@^0.45.4`,
`postgres@^4.4.0`, `drizzle-kit@^0.31.11`, and `tsx` (which runs the seed script).

### Step 4 — Push the schema

```bash
npm run db:push
```

This runs `drizzle-kit push` (`drizzle.config.ts` points at
`src/lib/db/schema.ts`), creating all twelve tables in your Neon database. The
next tutorial covers schema design; here we only need the tables to exist.

### Step 5 — Seed the scenarios

```bash
npm run db:seed
```

Expected output:

```text
Seeded 8 scenarios.
```

The seed script (`db/seed/seed.ts`) loads the scenario library from
`src/content/scenarios.ts` and upserts by `slug`, so re-running it is safe.

### Step 6 — Verify

Either browse the data:

```bash
npm run db:studio
```

(`drizzle-kit studio` opens a local web UI over your database), or simply start
the app and confirm the database notice is gone from protected pages:

```bash
npm run dev
```

### Step 7 — (Production) Configure Vercel

When you deploy, set the same variables in your Vercel project under
**Settings → Environment Variables**: `DATABASE_URL` (pooled string), plus
`NEXT_PUBLIC_APP_URL` set to the deployment URL. The `.env.example` header says
it directly: *Copy to .env.local (development) and configure the same variables
in Vercel.*

## 6. Code from the repository

### The database client — `src/lib/db/index.ts`

```ts
/**
 * Neon PostgreSQL client (Drizzle ORM + postgres.js).
 *
 * - Server-only. The connection string never reaches the browser bundle.
 * - `prepare: false` is required for Neon's pooled connection string
 *   (PgBouncer does not support prepared statements).
 * - The client is created lazily on first use so that `next build` never
 *   attempts to open a database connection.
 */
import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

let client: postgres.Sql | null = null;
let db: PostgresJsDatabase<typeof schema> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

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

### The environment template — `.env.example` (database section)

```dotenv
# ------------------------------------------------------ Neon PostgreSQL ----
# SERVER-ONLY. Use the *pooled* connection string for the app runtime
# (PgLb/PgBouncer) and the *direct* string for migrations.
DATABASE_URL=
```

### The seed script — `db/seed/seed.ts` (connection setup)

```ts
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { scenarios } from "../drizzle-schema";
import { SCENARIOS } from "../../src/content/scenarios";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. See .env.example.");
    process.exit(1);
  }
  const client = postgres(url, { prepare: false });
  const db = drizzle(client);
  // ... upserts every scenario by slug ...
  console.log(`Seeded ${SCENARIOS.length} scenarios.`);
  await client.end();
  process.exit(0);
}
```

Note that the seed script creates its own throwaway client with the same
`prepare: false` option rather than importing the Next.js client module — the
seed runs under `tsx`, outside Next.js.

### How the app reports a missing database — `src/app/(app)/layout.tsx` (excerpt)

```tsx
if (!isDatabaseConfigured()) {
  return <ConfigNotice service="database" />;
}
```

## 7. Why key decisions were made

- **`prepare: false` everywhere.** Neon's pooled endpoint terminates named
  prepared statements; leaving them on produces intermittent `prepared statement
  "..." does not exist` errors under load. One flag removes a whole class of
  production-only bugs.
- **Lazy client creation.** `getDb()` connects on first use, never at import
  time. `next build` executes module-level code while collecting page data; a
  module-level connection would make builds require network access to Neon.
- **Pool size 10.** `max: 10` keeps a single server instance polite to Neon's
  connection limits. Serverless deployments scale by instances, so the real
  ceiling is instances × 10 — with PgBouncer in front this is comfortable.
- **`server-only` import.** Static, tool-enforced separation of server and client
  code. Better than a lint rule or a comment because it fails the build.
- **A dedicated error for missing config.** The `getDb()` throw message names the
  variable, both places to set it (`.env.local` and Vercel), and points at the
  deployment guide — the difference between a five-minute fix and a support ticket.
- **Idempotent seeding.** `onConflictDoUpdate` on `scenarios.slug` means the seed
  script is a refresh mechanism, not a one-shot. Editing `src/content/scenarios.ts`
  and re-running `npm run db:seed` updates content in place.

## 8. Expected result

- `npm run db:push` reports applying the initial schema (twelve tables).
- `npm run db:seed` prints `Seeded 8 scenarios.`
- `npm run db:studio` shows rows in the `scenarios` table with slugs like the
  scenario library in `src/content/scenarios.ts`.
- With `npm run dev`, visiting a protected route no longer shows the database
  configuration notice (it will show the Clerk notice until Tutorial 10 —
  the layout checks Clerk first).
- Deleting `.env.local` and restarting shows the explicit
  `DATABASE_URL is not configured...` error on data-dependent pages instead of a
  stack trace or empty data.

## 9. Common mistakes

1. **Using `localhost` in a local test connection string.** On some systems —
   notably the Linux sandbox this project was built in — `localhost` resolves to
   the IPv6 address `::1`, while a local PostgreSQL listens on IPv4 only. The
   driver gets `ECONNREFUSED ::1:5432`. Write the host as `127.0.0.1`
   (`postgresql://user:pass@127.0.0.1:5432/db`) for local test databases. This
   does not affect Neon hostnames, which resolve to both stacks.
2. **Using the pooled string for migrations or the direct string for runtime.**
   Pooled is for the app (`next dev`, `next start`, serverless); direct is for
   `drizzle-kit` DDL operations. Mixing them up causes prepared-statement errors
   or, with the wrong credentials, nothing at all.
3. **Committing `.env.local`.** It is git-ignored on purpose; the committed
   `.env.example` is the contract. If `DATABASE_URL` ever lands in a commit,
   rotate the password in Neon immediately.
4. **Prefixing server secrets with `NEXT_PUBLIC_`.** Only variables meant for the
   browser get that prefix. `DATABASE_URL` must not have it — a prefixed secret is
   embedded into every client bundle.
5. **Renaming variables.** The code reads exactly `DATABASE_URL`
   (`isDatabaseConfigured()` checks that name). An extra `NEON_DATABASE_URL`
   would be ignored silently.
6. **Forgetting `?sslmode=require`.** Neon requires TLS; postgres.js honours the
   parameter from the URL. Copy the string from the Neon console rather than
   retyping it.

## 10. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Error: connect ECONNREFUSED ::1:5432` against a local database | `localhost` resolved to IPv6 `::1`; Postgres listens on IPv4 | Replace `localhost` with `127.0.0.1` in the connection string |
| `DATABASE_URL is not configured. Set it in .env.local...` | Variable missing in the environment the server actually uses | Set it in `.env.local`, restart `npm run dev`; on Vercel, set it in project settings and redeploy |
| `password authentication failed for user "..."` | Copied the wrong string, or the role password was reset | Copy the pooled and direct strings again from the Neon console |
| `prepared statement "__drizzle_migrations" does not exist` (intermittent) | Direct string used by the app, or pooled string used for migrations | Runtime → pooled; migrations → direct |
| Seed prints `DATABASE_URL is not set. See .env.example.` | `tsx` script run outside the directory, or `.env.local` not present | Run `npm run db:seed` from the repo root with `.env.local` in place (`dotenv/config` loads it) |
| Works locally, fails on Vercel | Environment variables not set for the Production environment | Vercel → Settings → Environment Variables → add `DATABASE_URL`, then redeploy |

## 11. Hands-on exercise

1. Create a second Neon **branch** from your main branch. Neon branches are
   copy-on-write databases — a safe playground.
2. Point `.env.local` at the branch's pooled connection string.
3. Run `npm run db:seed` twice. Confirm the second run still prints
   `Seeded 8 scenarios.` and that `db:studio` shows eight rows — the upsert
   behaviour, not duplication.
4. Deliberately rename `DATABASE_URL` to `DATABASE_URL_X` in `.env.local`, run
   `npm run dev`, and visit `/dashboard`. Read the exact error message. Then
   restore the name. You have now seen the fail-closed path on purpose.

## 12. Knowledge-check questions

1. Why does `postgres.js` need `prepare: false` when connecting through Neon's
   pooled endpoint, and where in this repository is that option set?
2. You deployed to Vercel and the dashboard throws
   `DATABASE_URL is not configured...`. Name the two places that message tells
   you to configure the variable.
3. What makes the seed script safe to re-run, and which Drizzle construct
   implements it?

## 13. Completion checklist

- [ ] Neon project created; pooled and direct connection strings saved.
- [ ] `.env.local` contains `DATABASE_URL` (pooled string, `sslmode=require`).
- [ ] `npm run db:push` created twelve tables without errors.
- [ ] `npm run db:seed` printed `Seeded 8 scenarios.` — twice, idempotently.
- [ ] `npm run db:studio` shows the seeded rows.
- [ ] You can explain, in one sentence each, why the client is lazy, server-only,
      and created with `prepare: false` and `max: 10`.
- [ ] (If deploying) `DATABASE_URL` and `NEXT_PUBLIC_APP_URL` are set in Vercel.

## 14. Official documentation

- Neon docs: https://neon.com/docs (connection pooling, connection strings, branching)
- Drizzle ORM docs: https://orm.drizzle.team/docs (postgres-js driver usage)
- Next.js docs: https://nextjs.org/docs (environment variables, `server-only`)

## 15. Next tutorial

The database exists but is an opaque box. Next we open it:
[09-designing-the-database-with-drizzle-orm.md](./09-designing-the-database-with-drizzle-orm.md)
walks through all twelve tables in `src/lib/db/schema.ts`, the reasoning behind
keys, indexes and delete behaviour, and how migrations are generated and applied.
