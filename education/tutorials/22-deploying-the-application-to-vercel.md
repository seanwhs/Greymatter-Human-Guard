# Part 22 — Deploying the Application to Vercel

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Part 21 put the code on GitHub with a clean secret audit. Part 22 deploys it:
you will import the repository into Vercel, set the five environment variables
the application actually uses, and watch the first production build. Because the
application is fail-closed (Part 20), a deployment made *before* Clerk and Neon
are configured is safe — public pages work and protected routes show
configuration notices. Parts 23 (Clerk) and 24 (Neon) then complete the
configuration.

## Learning objectives

By the end of this part you will be able to:

1. Import a GitHub repository into Vercel with the correct framework preset.
2. Configure the five environment variables across Production and Preview.
3. Explain why `NEXT_PUBLIC_` variables require a rebuild to take effect.
4. Predict exactly what a partially configured deployment will show.
5. Use Vercel build and runtime logs to diagnose a failed deployment.

## Prerequisites

- Part 21 complete: the repository is on GitHub and the pull request from the
  hands-on exercise exists.
- A Vercel account (signing up *with GitHub* is the easiest path).
- Ideally, Clerk and Neon accounts already created (they are free to create and
  are configured fully in Parts 23–24).
- The variable values from `.env.example` understood: which are public, which
  are server-only.

## Concepts in plain English

**Deployment, production, preview.** A *deployment* is one built snapshot of
your app at a URL. The *production* deployment serves your real domain and is
triggered by pushes (or merges) to `main`. A *preview* deployment is built for
every pull request at its own temporary URL, so you can review changes safely.

**Environment variables per environment.** Vercel scopes variables to
Production, Preview, and Development. This matters because `NEXT_PUBLIC_APP_URL`
should point at your production domain in Production but at the preview URL in
Preview (`.env.example` documents exactly this intent).

**Build-time inlining.** Variables prefixed `NEXT_PUBLIC_` are read at *build
time* and written into the JavaScript bundle. Changing one without rebuilding
changes nothing — which is why Vercel prompts a redeploy after edits.

**Server-only secrets.** `CLERK_SECRET_KEY` and `DATABASE_URL` are read only in
`server-only` modules (`src/lib/auth/guards.ts`, `src/lib/db/index.ts`,
`src/lib/config-flags.ts`) and never reach the browser.

**Fail-closed first deploy.** If you deploy with only some variables set, the
app still behaves predictably: public pages render; `/dashboard` shows
"Authentication is not configured yet" or "Database is not configured yet";
API routes return 503 with setup guidance (see `src/lib/api/respond.ts`).

## Step-by-step instructions

> The Vercel console changes often. **UI steps as of writing — verify against
> the current console** and https://vercel.com/docs.

### Step 1: Sign up and connect GitHub

Create a Vercel account and authorize it to access your GitHub account /
repositories. Grant access to the repository created in Part 21.

### Step 2: Import the project

From the Vercel dashboard, **Add New → Project**, select the
`greymatter-humanguard-ai` repository, and begin import. Vercel auto-detects
Next.js. Leave the build settings at their defaults — they already match the
repository:

| Setting         | Value                | Why it is correct                          |
|-----------------|----------------------|--------------------------------------------|
| Framework       | Next.js              | Auto-detected from `package.json`          |
| Install command | `npm install`        | Default                                     |
| Build command   | `npm run build`      | Runs `next build` (see `package.json`)      |
| Output          | managed by Next.js   | No manual override needed                   |

Do not add custom flags you do not need.

### Step 3: Enter the environment variables

In the import screen (or later under Project → Settings → Environment
Variables), add the five variables from `.env.example`:

| Variable                              | Value source                        | Scope           |
|---------------------------------------|-------------------------------------|-----------------|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`   | Clerk dashboard (Part 23)           | Prod + Preview  |
| `CLERK_SECRET_KEY`                    | Clerk dashboard (Part 23), secret   | Prod + Preview  |
| `CLERK_WEBHOOK_SECRET`                | optional — only when you add webhooks (Part 26) | Prod |
| `DATABASE_URL`                        | Neon **pooled** string (Part 24)    | Prod + Preview  |
| `NEXT_PUBLIC_APP_URL`                 | Production: `https://<your-domain>`; Preview: the preview URL pattern you use | per environment |

Practical sequencing: you may deploy now with placeholders and finish the values
in Parts 23–24, or create the Clerk/Neon resources first and paste real values
immediately. Either order works — that is the point of fail-closed design.

Mark the two secret values as sensitive if the console offers the option, and
double-check that no secret is ever named with a `NEXT_PUBLIC_` prefix.

### Step 4: Deploy and watch the build log

Click **Deploy**. The build log runs `npm install` then `npm run build`
(`next build`). A clean pass on this repository looks like: dependency install,
compilation, type checking (the project runs `tsc --noEmit` as
`npm run typecheck`, and `next build` performs its own type checking), static
generation of pages, and the final route table. The database client is created
lazily on first use (`src/lib/db/index.ts`), so the build never needs a database
connection — a build with `DATABASE_URL` unset still succeeds.

### Step 5: Interpret the first deployment

Open the deployment URL.

- Public pages work: `/`, `/features`, `/how-it-works`, `/research`,
  `/case-studies` (+ detail pages such as `/case-studies/horizon`), `/pricing`,
  `/about`.
- If Clerk variables are missing: `https://<deployment>/dashboard` renders the
  configuration notice "Authentication is not configured yet" (from
  `src/components/shared/config-notice.tsx`).
- If Clerk is set but `DATABASE_URL` is missing: the authenticated shell shows
  "Database is not configured yet" — still no data, still no bypass.
- `https://<deployment>/api/me` returns `{"authenticated":false}` when signed
  out, and 503 `auth_not_configured` when Clerk keys are absent.

This is the Part 20 contract, now verified on a real deployment.

### Step 6: Set the canonical URL and redeploy

Once the deployment has its final URL (or your custom domain), set
`NEXT_PUBLIC_APP_URL` to that canonical URL for Production and redeploy
(`NEXT_PUBLIC_` values are inlined at build time). Verify with a fresh visit —
not a cached tab.

### Step 7: Exercise the preview workflow

From Part 21 you have an open pull request. Vercel builds it as a preview
deployment with the Preview-scoped variables. Confirm the preview URL renders
the public site, then merge (or keep practising). Production deploys when
`main` changes.

## Real code and configuration excerpts

Environment contract from `.env.example` (verbatim comments):

```bash
# Public (browser-safe). From Clerk Dashboard → API keys.
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=

# SERVER-ONLY. Never expose to the browser or commit to git.
CLERK_SECRET_KEY=

# Optional SERVER-ONLY. Required only if you configure Clerk webhooks.
CLERK_WEBHOOK_SECRET=

# SERVER-ONLY. Use the *pooled* connection string for the app runtime
# (PgLb/PgBouncer) and the *direct* string for migrations.
DATABASE_URL=

# Canonical URL of this deployment (used for absolute links/redirects).
# Local: http://localhost:3000 — Preview: your Vercel preview URL.
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Why a partially configured deployment is safe — the fail-closed branch in
`src/lib/api/respond.ts` (verbatim):

```ts
if (error instanceof AuthConfigError) {
  return json({ error: "auth_not_configured", message: error.message }, 503);
}
// ...
if (!isDatabaseConfigured()) {
  return json(
    { error: "database_not_configured", message: "DATABASE_URL is not set." },
    503,
  );
}
```

*(Snippets marked "conceptual" elsewhere in this series are illustrative-only;
the two above are copied from repository files.)*

## Why key decisions were made

- **Fail-closed makes partial deploys safe.** You can stand up the deployment,
  verify the public site, and add Clerk/Neon values one step at a time without
  ever exposing user data.
- **Lazy DB client.** `getDb()` connects on first use, so builds never require
  network access to Neon — a deliberate property for CI/CD.
- **Preview-scoped `NEXT_PUBLIC_APP_URL`.** The template documents that previews
  use the preview URL; per-environment variables make that a setting, not a
  code change.
- **No custom build commands.** The repository's own scripts are the contract;
  overrides on the platform would drift from what contributors run locally.

## Expected result

A production deployment on `https://<your-project>.vercel.app` that builds from
`main`, plus a preview deployment for your pull request. Public pages render
everywhere. Protected routes and API endpoints behave exactly as Part 20
predicted: configuration notices (503 `auth_not_configured` /
`database_not_configured`) until Parts 23–24 finish, and never an insecure
bypass.

## Common mistakes

- **Editing an environment variable and not redeploying.** `NEXT_PUBLIC_`
  variables are build-time; the running deployment still has the old bundle.
- **Prefixing a secret with `NEXT_PUBLIC_`** "to make it work". That publishes
  the secret to every visitor.
- **Putting the Neon *direct* connection string in `DATABASE_URL`** for the
  runtime. The app runtime wants the **pooled** string (Part 24 explains why —
  the client sets `prepare: false` for PgBouncer compatibility).
- **Panic at the configuration notice.** "Authentication is not configured yet"
  on `/dashboard` is the designed behaviour without Clerk keys, not a bug.
- **Deploying from a dirty local state** and expecting different results than
  `main`. Deploy what you reviewed.
- **Changing build commands to "fix" a failed type check.** Run
  `npm run typecheck` locally; the code, not the platform, needs the fix.

## Troubleshooting

**Build fails on Vercel but works locally.** Run the same sequence locally
(`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`) and compare
the first failing line in the Vercel log. Common causes: an uncommitted file
(`git status`), a Node version mismatch (the project targets Node ≥ 20), or a
dependency that differs because your lockfile is not committed — always commit
the lockfile.

**Environment variable changes had no effect.** `NEXT_PUBLIC_` values are
inlined at build time — trigger a redeploy. Server-only values (`DATABASE_URL`,
`CLERK_SECRET_KEY`) are read at runtime by serverless functions, but the
fail-closed flags are evaluated per request, so a redeploy is still the safe
habit.

**503 `auth_not_configured` persists after adding Clerk keys.** The deployment
 predates the variables, or the values were saved to the wrong environment
 (Preview vs Production), or the publishable key has a typo. Redeploy from
 `main` after verifying scope and spelling.

**`ECONNREFUSED ::1:5432` seen in local logs during development.** `localhost`
resolving to IPv6 on your workstation — use `127.0.0.1` for local database
connections. On Vercel against Neon this error does not apply (remote host);
if you see connection failures there, check the pooled vs direct string choice
(Part 24).

**JSONB-as-string issues appearing only in deployed logs.** Driver/version
differences can hand you JSONB as a string instead of an object; the codebase's
`parseChecklist()` (`src/features/decisions/checklist.ts`) already normalizes
this for the checklist — use the same helper for any new JSONB access rather
than ad-hoc `JSON.parse`.

**Clerk v7 prop errors after a dependency upgrade.** Clerk v7 removed
`afterSignOutUrl` and removed the redirect prop from `<UserButton>`; redirects
in this app are set via `forceRedirectUrl="/dashboard"` on
`<SignIn>`/`<SignUp>`. Pin/verify against https://clerk.com/docs (v7) before
editing those components.

## Hands-on exercise

1. Deploy `main` with placeholder (or real) values for all five variables.
2. Visit the public pages and `/dashboard`; record exactly which notice you see
   and why (which variables were set).
3. Hit `/api/me` unauthenticated and confirm the response you predicted.
4. Open your Part 21 pull request, find its preview deployment URL, and confirm
   Preview variables behave the same way.
5. Set `NEXT_PUBLIC_APP_URL` to the production URL and redeploy; confirm the
   new bundle is live.

## Knowledge check

1. Which two variables are server-only secrets, and which modules are allowed
   to read them?
2. Why does changing `NEXT_PUBLIC_APP_URL` require a redeploy while
   `DATABASE_URL` is read per request — and why is a redeploy still the safe
   habit for both?
3. What exactly does the app show on `/dashboard` when `DATABASE_URL` is set
   but the Clerk variables are missing?

Answers: (1) `CLERK_SECRET_KEY` and `DATABASE_URL`; read only in `server-only`
modules such as `src/lib/auth/guards.ts`, `src/lib/db/index.ts`, and
`src/lib/config-flags.ts`. (2) `NEXT_PUBLIC_` values are inlined at build time;
server secrets are read at runtime in serverless functions — but a redeploy
guarantees both are consistent with the saved settings. (3) The
"Authentication is not configured yet" configuration notice — the auth check
happens before the database check in `src/app/(app)/layout.tsx`, and nothing is
rendered without authentication either way.

## Completion checklist

- [ ] Project imported to Vercel with Next.js preset, no overridden commands.
- [ ] All five variables configured with correct scopes; secrets marked sensitive.
- [ ] First production build succeeded.
- [ ] Public pages verified on the production URL.
- [ ] Fail-closed notices observed and understood (no bypass).
- [ ] `/api/me` returns `{"authenticated":false}` when anonymous.
- [ ] Preview deployment for the Part 21 PR verified.
- [ ] `NEXT_PUBLIC_APP_URL` set to the canonical production URL.

## Official documentation

- Vercel docs: https://vercel.com/docs
- GitHub docs (integrations/branch protection): https://docs.github.com
- Clerk docs (next part): https://clerk.com/docs
- Neon docs (next part): https://neon.com/docs

## Next tutorial

**Part 23 — Configuring Clerk for production** creates the production Clerk
application, wires its keys into this deployment, and turns the configuration
notices into real sign-in and sign-up flows.
