> ✅ Verified against the implementation (v0.1.0).

# Tutorial 03 — Preparing the Next.js 16 Development Environment

**Where we are in the series.** Parts 01 and 02 left you with a running fail-closed
application and a verified audit trail. This tutorial connects the two external
services the app is built for — Clerk for identity and Neon for PostgreSQL — and
walks the environment variables that flip every configuration notice into a working
system. You will also learn what is new about Next.js 16 as this repo uses it: the
`proxy.ts` route-protection convention, Turbopack as the default bundler, and the
caching stance recorded in `next.config.ts`. By the end, you will sign in, see real
seeded data, and have a repeatable verification loop for all later parts.

## 1. Learning objectives

- Configure all five environment variables from `.env.example` correctly, knowing
  which are public and which are server-only.
- Create a Clerk application and a Neon project, and distinguish the *pooled* from
  the *direct* Neon connection string.
- Push the Drizzle schema and run the seed script against Neon.
- Explain the Next.js 16 `proxy.ts` convention and how this repo's route protection
  works with and without Clerk keys.
- Run and interpret the three-check verification loop: `typecheck`, `lint`, `test`.

## 2. Prerequisites

- Completed Tutorials 01–02 (dependencies installed, tests passing).
- Node.js ≥ 20 and npm ≥ 10.
- A free Clerk account (https://clerk.com) and a free Neon account
  (https://neon.tech) — both have usable free tiers.

## 3. Concepts in plain English

**Environment variables in Next.js.** Variables prefixed `NEXT_PUBLIC_` are inlined
into the browser bundle; everything else stays server-side. `.env.example` documents
all five for this repo:

| Variable | Visibility | Purpose |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Public (browser-safe) | Boots `ClerkProvider` |
| `CLERK_SECRET_KEY` | Server-only | Clerk API calls from the server |
| `CLERK_WEBHOOK_SECRET` | Server-only, optional | Only if you configure Clerk webhooks |
| `DATABASE_URL` | Server-only | Neon PostgreSQL connection string |
| `NEXT_PUBLIC_APP_URL` | Public | Canonical URL for absolute links/redirects |

**Why the app can boot without them.** `src/lib/config-flags.ts` exposes
`isClerkConfigured()` and `isDatabaseConfigured()`, and every consumer checks those
flags before touching the service. Missing configuration means a *notice*, never a
crash and never fake data.

**Pooled vs. direct connection strings.** Neon routes runtime traffic through a
pooler (PgBouncer), which does not support prepared statements. The app's Drizzle
client therefore opens connections with `prepare: false` and you use the **pooled**
string for the app. Migrations (`drizzle-kit`) can use the **direct** string. The
`.env.example` comment says exactly this: "Use the *pooled* connection string for the
app runtime (PgLb/PgBouncer) and the *direct* string for migrations."

**`proxy.ts` in Next.js 16.** Route protection middleware was renamed:
Next.js 16 uses a `src/proxy.ts` file with a default-exported `proxy` function
(formerly `middleware.ts` with a `middleware` export). This repo's `src/proxy.ts`
runs `clerkMiddleware()` when Clerk keys are present and passes requests through
otherwise — the server-side guards remain the real access control either way.

## 4. Step-by-step instructions

**Step 1 — Create the Clerk application.**

1. Sign up at https://clerk.com and create a new application (any name; enable
   Email/Google or whichever sign-in options you like).
2. Open **API keys** in the Clerk dashboard and copy the *Publishable key* and the
   *Secret key*.

**Step 2 — Create the Neon project.**

1. Sign up at https://neon.tech and create a project.
2. From the connection details panel, copy the **pooled** connection string (it
   contains a `-pooler` host). This goes into `DATABASE_URL`.
3. Optionally copy the **direct** (non-pooled) string too — you would use it only if
   you switch `drizzle-kit` commands to it; this repo's `drizzle.config.ts` reads
   `process.env.DATABASE_URL!` from the same variable.

**Step 3 — Write `.env.local`.**

```bash
cp .env.example .env.local
```

Then fill in the two Clerk keys, the pooled Neon `DATABASE_URL`, and leave
`NEXT_PUBLIC_APP_URL` as `http://localhost:3000` for local development.

**Step 4 — Create the schema and seed data.**

```bash
npm run db:push      # applies src/lib/db/schema.ts to the database
npm run db:seed      # seeds the 8 training scenarios (idempotent)
```

`db:push` uses drizzle-kit's push mode — a direct diff of your schema against the
live database. (The repo also carries generated SQL in `db/migrations/` for
`npm run db:migrate`; the README lists both paths.)

**Step 5 — Start the dev server and sign in.**

```bash
npm run dev
```

Open `http://localhost:3000/dashboard`. The configuration notice is gone; because
you are not signed in, the app redirects you to `/sign-in` (Clerk's hosted UI).
Create an account, and the dashboard renders your (empty) stats.

**Step 6 — Run the verification loop.**

```bash
npm run typecheck    # tsc --noEmit (strict)
npm run lint         # eslint .
npm test             # vitest run — 26 tests
```

All three should pass. This loop is your pre-commit habit for the rest of the series.

## 5. Real code from this repo

Route protection, from `src/proxy.ts` (Next.js 16 convention — note the function
name and the pass-through branch):

```ts
const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/learn(.*)",
  "/case-files(.*)",
  "/evidence(.*)",
  "/calibration(.*)",
  "/decisions(.*)",
  "/assessments(.*)",
  "/training(.*)",
  "/analytics(.*)",
  "/organization(.*)",
  "/profile(.*)",
  "/settings(.*)",
]);

export default function proxy(request: NextRequest) {
  if (!clerkKeysPresent) {
    // Fail closed: without identity configuration the request proceeds but
    // every server-side guard rejects access to user data.
    return NextResponse.next();
  }
  return clerkProxy(request, {} as never);
}
```

The Neon-aware Drizzle client, from `src/lib/db/index.ts`:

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

And the Drizzle toolkit configuration, `drizzle.config.ts`:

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

## 6. Why key decisions were made

**The proxy passes through when Clerk is unconfigured.** Redirecting unauthenticated
users needs Clerk; without keys the proxy cannot do that, so it steps aside — and the
*server* guards (`src/lib/auth/guards.ts`) still reject access. Authentication is
absent, not bypassed; that is the fail-closed design from Part 01 now visible in the
middleware layer.

**`prepare: false` for Neon.** Neon's pooled endpoint fronts PgBouncer, which does
not support prepared statements. postgres.js prepares by default, so the client
explicitly disables it. Miss this and every query errors on the pooled string.

**Lazy client creation.** `getDb()` builds the client on first use, so `next build`
never opens a database connection — builds succeed even in CI environments with no
`DATABASE_URL`.

**`db:push` for development, generated migrations for production.** Push is fast and
interactive for iterating; the SQL files in `db/migrations/` give a reviewable,
replayable artifact for deployment. Both paths are wired as npm scripts.

## 7. Expected result

- `http://localhost:3000` serves the marketing site; `/dashboard` redirects to
  sign-in when logged out and renders real (empty) stats when logged in.
- The seeded training scenarios appear under the Training area.
- The verification loop is green: typecheck clean, lint clean, 26 tests passing.
- `npm run db:studio` opens Drizzle Studio against Neon and shows the seeded rows.

## 8. Common mistakes

- **Using the direct connection string for the app runtime.** With `prepare: false`
  the app tolerates it, but you lose pooling benefits; use the `-pooler` string as
  `.env.example` instructs.
- **Swapping the two Clerk keys.** The publishable key starts `pk_`, the secret key
  `sk_`. A secret key pasted into the public variable produces confusing
  client-side errors.
- **Adding `NEXT_PUBLIC_` to a server-only variable.** That inlines your database
  URL or secret key into the browser bundle. Never prefix `CLERK_SECRET_KEY` or
  `DATABASE_URL`.
- **Committing `.env.local`.** It is git-ignored for a reason; `.env.example` is the
  shareable template.
- **Running `db:push` before writing `.env.local`.** drizzle-kit loads env files
  automatically — with no `DATABASE_URL` it has nothing to connect to.

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `503` with `auth_not_configured` from API routes | Either Clerk key missing — `src/lib/api/respond.ts` maps `AuthConfigError` to 503. Re-check `.env.local`, restart `npm run dev`. |
| `503` with `database_not_configured` | `DATABASE_URL` unset in the server's environment. Env file changes require a dev-server restart. |
| Clerk errors on sign-in pages | Both keys required; confirm the publishable key is the `pk_...` one and that you restarted after editing `.env.local`. |
| `next build` or `db:push` cannot reach the database | Check the connection string (pooler host, password). For a sandboxed network, confirm outbound access to your Neon endpoint. |
| Middleware type complaints when editing `proxy.ts` | Next 16 types the `proxy` export; keep the `NextRequest` parameter type and the `config.matcher` export intact as in `src/proxy.ts`. |

## 10. Hands-on exercise

1. **Deliberately break it, safely.** Comment out `CLERK_SECRET_KEY` in
   `.env.local`, restart, and record what changes on `/dashboard` and on
   `http://localhost:3000/api/me` (expect the configuration notice and a `503`
   respectively). Restore the key afterwards.
2. **Studio tour.** Run `npm run db:studio`, find the `scenarios` table, and confirm
   the seed script's rows exist. Then find the `users` table — it should contain the
   row created when you signed in (Clerk identity mirrored on first app use).
3. **Plan production.** Write down the five environment variables you will need to
   set again in Vercel later, and which of them change between local and production
   (`NEXT_PUBLIC_APP_URL` definitely does).

## 11. Knowledge-check questions

1. Why does `src/lib/db/index.ts` pass `prepare: false` to postgres.js?
2. When Clerk keys are absent, what does `proxy()` do, and what still enforces
   access control?
3. Which two of the five environment variables are safe to expose to the browser,
   and why?

*(Answers: 1. Neon's pooled endpoint uses PgBouncer, which does not support prepared
statements. 2. It returns `NextResponse.next()` — a pass-through — while
server-side guards in `src/lib/auth/guards.ts` fail closed on every protected path.
3. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `NEXT_PUBLIC_APP_URL`; the `NEXT_PUBLIC_`
prefix marks them as browser-safe by design, unlike the secret key and database URL.)*

## 12. Completion checklist

- [ ] Clerk app created; publishable and secret keys in `.env.local`.
- [ ] Neon project created; **pooled** string in `DATABASE_URL`.
- [ ] `npm run db:push` and `npm run db:seed` completed successfully.
- [ ] Signed in through Clerk; dashboard renders with real, empty stats.
- [ ] Seeded scenarios visible in the Training area and in `npm run db:studio`.
- [ ] Verification loop green: `typecheck`, `lint`, and 26 passing tests.
- [ ] You know which env vars are public vs server-only, without looking.

## 13. Links to official docs

- Next.js (environment variables, proxy/middleware, CLI): https://nextjs.org/docs
- Clerk (quickstarts, API keys, organizations): https://clerk.com/docs
- Neon (connection pooling, PgBouncer): https://neon.com/docs
- Drizzle ORM (drizzle-kit push/migrate, Studio): https://orm.drizzle.team
- Vercel (environment variables for production): https://vercel.com/docs

## 14. Next tutorial

Continue with **Tutorial 04 — Understanding React 19 and the App Router**
(`education/tutorials/04-understanding-react-19-and-the-app-router.md`), where you
learn how this codebase splits server and client components, how route groups shape
the URL space, and how data flows from Clerk-guarded pages to your browser.
