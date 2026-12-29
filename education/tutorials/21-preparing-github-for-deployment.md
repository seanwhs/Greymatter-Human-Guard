# Part 21 — Preparing GitHub for Deployment

> ✅ Verified against the implementation (v0.1.0).

## Where we are in the series

Part 20 walked the security controls inside the code. Before the application can
deploy anywhere, it needs a remote home that Vercel can watch. This part prepares
the GitHub repository: pushing the code, proving that no secrets are tracked,
and setting up the branch workflow that gives you per-pull-request preview
deployments in Part 22. GitHub is the first stop on the deployment target that
this series uses throughout: **GitHub → Vercel → Clerk → Neon**.

## Learning objectives

By the end of this part you will be able to:

1. Push the project to a new GitHub repository without merge conflicts.
2. Verify that `.env.local` (and any real secrets) are not tracked by git.
3. Explain why GitHub integration is the recommended way to deploy with Vercel.
4. Set up a simple branch workflow: `main` for production, branches for changes.
5. Run a local pre-push verification (`typecheck`, `lint`, `test`, `build`).

## Prerequisites

- Parts 1–20 completed; the app builds and tests locally (`npm test` passes 26
  tests, `npm run build` succeeds).
- A GitHub account (https://github.com — free tier is sufficient).
- `git` installed locally; `node -v` shows ≥ 20.
- Your `.env.local` exists locally with real values — and stays local.

## Concepts in plain English

**The working tree vs the repository.** Git tracks files you add. Everything not
added — and everything matched by `.gitignore` — stays on your machine. This
repo's `.gitignore` ignores `.env*`, `/node_modules`, `/.next/`, and `/.vercel`,
so connection strings and secret keys cannot be committed by accident.

**Remote and origin.** A *remote* is another copy of the repository, usually on
GitHub. By convention the primary one is called `origin`. Pushing uploads
commits; pulling downloads them.

**Why GitHub matters for Vercel.** Vercel watches a GitHub branch. Every push to
`main` can trigger a production deployment; every pull request gets its own
preview deployment at a unique URL. That turns "deploy" into "merge", which is
far safer than uploading files by hand.

**Environment separation.** `.env.example` documents the five variables the app
uses. The committed file contains only names — values live in your local
`.env.local` (never committed) and later in Vercel's environment settings
(Part 22). The variables are: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`,
`CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET` (optional), `DATABASE_URL`, and
`NEXT_PUBLIC_APP_URL`.

## Step-by-step instructions

> The GitHub web UI changes often. **UI steps as of writing — verify against
> the current console** and https://docs.github.com.

### Step 1: Verify the local state is clean and green

```bash
git status          # should show the project, no surprises
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm test            # 26 unit tests
npm run build       # production build (Next.js 16)
```

If any of these fail, fix locally first — Vercel will run the same build.

### Step 2: Confirm the ignore rules protect your secrets

The repository `.gitignore` already contains:

```gitignore
# env files (can opt-in for committing if needed)
.env*

# vercel
.vercel
```

Because the pattern is `.env*`, every variant (`.env.local`, `.env.production`,
`.env.local.backup`) is ignored. Check what git actually tracks:

```bash
git ls-files | grep -i env       # expect only .env.example
git ls-files | grep -i "\.env\." # expect no output at all
```

`.env.example` *should* appear: it is the template with empty values, and
committing it is correct and intentional.

### Step 3: Create the empty GitHub repository

1. On GitHub, choose **New repository**.
2. Name it (for example `greymatter-humanguard-ai`), set visibility (private is
   a sensible default for an early build).
3. **Do not** initialize with a README, `.gitignore`, or license — the local
   tree already has these. Initializing remotely creates a divergent history
   and your first push will be rejected.

### Step 4: Connect and push

```bash
git init                     # if the project is not yet a git repository
git branch -M main
git remote add origin git@github.com:<your-username>/greymatter-humanguard-ai.git
git add -A
git commit -m "Initial commit: GREYMATTER HUMANGUARD AI v0.1.0"
git push -u origin main
```

(Use the HTTPS URL instead of SSH if you have not set up SSH keys:
`https://github.com/<your-username>/greymatter-humanguard-ai.git`.)

### Step 5: Re-audit the pushed tree

On GitHub, browse the new repository and confirm:

- `.env.example` present, `.env.local` absent.
- `db/migrations/` present (the generated SQL migrations are meant to be
  committed), `db/drizzle-schema.ts` and `db/seed/seed.ts` present.
- No file contains your publishable key, secret key, or connection string.
  A quick local double-check:

```bash
git grep -l "sk_test_\|sk_live_"     # expect no output
git grep -l "postgresql://"          # expect no output
```

### Step 6: Adopt the branch workflow

- `main` always contains deployable code; it is what Vercel will deploy to
  production (Part 22).
- Work on feature branches (`git switch -c my-feature`), open pull requests,
  and merge after review. Each PR gets a preview URL from Vercel.
- Optional hardening: in the repository settings, enable branch protection for
  `main` (require a pull request before merging). The exact toggles change
  periodically — follow https://docs.github.com for the current steps.

### Step 7 (optional): Tag the release

```bash
git tag -a v0.1.0 -m "Initial implementation build"
git push origin v0.1.0
```

This matches the version in `package.json` and `docs/releases/Release-Notes.md`.

> A documentation note for orientation: the in-app configuration notices and
> some error strings reference `docs/guides/Deployment-Guide.docx`. As of
> v0.1.0 that file is not present in the repository — this tutorial series
> (parts 20–26) is the step-by-step deployment guide, and
> `docs/releases/Release-Notes.md` documents the release state.

## Real code and configuration excerpts

The scripts Vercel will later rely on (from `package.json`, verbatim):

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "db:push": "drizzle-kit push",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "db:seed": "tsx db/seed/seed.ts",
    "db:studio": "drizzle-kit studio"
  }
}
```

And the committed environment template (`.env.example`, verbatim structure):

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=   # public (browser-safe)
CLERK_SECRET_KEY=                    # SERVER-ONLY
CLERK_WEBHOOK_SECRET=                # optional SERVER-ONLY (webhooks)
DATABASE_URL=                        # SERVER-ONLY (pooled runtime / direct migrations)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

*(Any snippet in these tutorials marked "conceptual" is illustrative-only.
Everything above is copied from real repository files.)*

## Why key decisions were made

- **`.env*` ignored by default.** The safest configuration is the one where
  leaking a secret requires actively defeating a guardrail, not merely forgetting
  a command.
- **Migrations are committed, secrets are not.** `db/migrations/` is versioned
  so schema history travels with the code (Part 24 applies it to Neon);
  `DATABASE_URL` never does.
- **Empty remote repository.** A remote-initialized repo causes a non-fast-forward
  first push; an empty one accepts your local history cleanly.
- **`main`-based flow with PR previews.** It gives you the safest possible
  deployment model: production only ever moves when a reviewed branch merges.

## Expected result

`https://github.com/<your-username>/greymatter-humanguard-ai` contains the full
project: source, `db/migrations/`, tests, documentation, `.env.example` — and
none of your secrets. Your local `.env.local` still works and is still private.
`git status` reports a clean tree. You are ready for Part 22.

## Common mistakes

- **Initializing the GitHub repo with a README.** The first push is then
  rejected; you must pull with `--allow-unrelated-histories` or start clean.
  Starting clean is easier.
- **Force-adding an env file** (`git add -f .env.local`). The ignore rule only
  helps if you let it.
- **Committing a real connection string into a config file** while "just
  testing". If it happens, rotate the credential immediately — deletion from a
  later commit does not erase it from history.
- **Renaming the default branch** without updating the remote HEAD and your
  Vercel settings later.
- **Pushing `.next/` or `node_modules/`** by bypassing ignores — huge, useless
  in git, and they mask real changes in diffs.

## Troubleshooting

**First push rejected (non-fast-forward).** The remote has commits (usually a
README created at init). Either delete the remote repo and recreate it empty, or
`git pull origin main --rebase` and resolve. Recreating empty is cleaner for a
first push.

**`remote origin already exists`.** You added it before. Update instead:
`git remote set-url origin <new-url>`.

**`ECONNREFUSED ::1:5432` when verifying the app locally before pushing.** Your
local PostgreSQL check fails because `localhost` resolves to IPv6. Use
`127.0.0.1` in the connection string for local databases. This is a local
development issue only — it does not affect the pushed code or Neon.

**JSONB-as-string gotcha while writing new code before a push.** JSONB columns
may come back from the driver as a JSON string or an object. Normalize with
`parseChecklist()` from `src/features/decisions/checklist.ts` before property
access (covered in Part 20).

**Clerk v7 prop renames while reviewing UI code.** `afterSignOutUrl` was removed
in Clerk v7 and `<UserButton>` takes no redirect prop; the app uses
`forceRedirectUrl` on `<SignIn>`/`<SignUp>` instead. Do not reintroduce removed
props when editing `src/components/site/site-header.tsx` or the sign-in/up pages.

**Pushed, but a teammate's `npm run build` fails.** Confirm they ran
`npm install` on the same Node major version (≥ 20 per README) and copied
`.env.example` to `.env.local` with their own values.

## Hands-on exercise

1. Complete the push and the secret audit from Steps 4–5.
2. Create a branch `docs/series-notes`, add a line to a scratch file (not to
   application source), commit, and push the branch.
3. Open a pull request against `main` — leave it open; Part 22 will turn this
   exact PR into a Vercel preview deployment.
4. Delete the scratch file on `main` via a second PR to practise the merge flow.

## Knowledge check

1. Which entry in `.gitignore` keeps environment files out of git, and which
   env file is deliberately committed — and why?
2. Why should the GitHub repository be created *empty* rather than initialized
   with a README?
3. Name the five environment variables documented in `.env.example` and state
   which of them are safe for the browser.

Answers: (1) `.env*` is ignored; `.env.example` is committed because it is the
documented, value-less template others use to configure their own environments.
(2) Remote initialization creates commits your local history cannot fast-forward
onto, rejecting the first push. (3) `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`,
`CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET` (optional), `DATABASE_URL`,
`NEXT_PUBLIC_APP_URL`; only the two `NEXT_PUBLIC_` variables are browser-safe
(they are non-secret by definition), the rest are server-only.

## Completion checklist

- [ ] Repository exists on GitHub with the full project.
- [ ] `git ls-files` shows no env files other than `.env.example`.
- [ ] `git grep` for secret patterns returns nothing.
- [ ] Local `typecheck`, `lint`, `test`, and `build` all pass before push.
- [ ] A feature branch and pull request exist for the Part 22 preview exercise.
- [ ] (Optional) `v0.1.0` tag pushed.

## Official documentation

- GitHub docs: https://docs.github.com
- Vercel Git integrations (for Part 22): https://vercel.com/docs
- Clerk (Part 23): https://clerk.com/docs
- Neon (Part 24): https://neon.com/docs

## Next tutorial

**Part 22 — Deploying the application to Vercel** imports this repository and
produces your first deployment — which, thanks to fail-closed design, is safe
even before Clerk and Neon are configured.
