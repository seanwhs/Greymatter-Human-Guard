> ✅ Verified against the implementation (v0.1.0).

# Tutorial 06 — Searching and Installing shadcn Registry Components

**Where we are in the series.** Tutorial 05 covered what shadcn/ui *is* in this repo
and how its styling works. This tutorial covers the *workflow* around the registry:
how to discover what is available before you vendor it, how to inspect a component's
details and dependencies, how installation changes your repository, and how the same
mechanism extends to third-party registries. Everything runs against the real
`components.json` in this repo, whose 41 vendored components give you a working
baseline to compare against.

## 1. Learning objectives

- Describe the registry model: JSON metadata plus component source, keyed by your
  `components.json`.
- Search and inspect registry items from the CLI before installing anything.
- Install a component and enumerate exactly what changes in the repo (new file,
  dependency additions, possible CSS additions).
- Explain the alias system that decides where files and imports land.
- Understand how third-party, namespaced registries plug into the same mechanism —
  and that this repo's `registries` field is currently empty.

## 2. Prerequisites

- Completed Tutorials 01–05.
- The repo's `components.json` untouched (all CLI commands read it).
- A working copy where you are allowed to create files (your own checkout; the
  tutorial never requires modifying application source).

## 3. Concepts in plain English

**A registry is a catalog, not a package.** Unlike npm, nothing is versioned or
locked: a registry entry points at component *source* that gets copied into your
repo. After installation there is no ongoing relationship with the registry — the
code in `src/components/ui/` is yours, with the upstream provenance recorded only in
the file header.

**`components.json` is the contract.** Every CLI command reads it to learn: which
style to fetch (`radix-nova`), where CSS lives (`src/app/globals.css`), whether RSC
and TypeScript are on (`rsc: true`, `tsx: true`), the icon library (`lucide`), and —
crucially — the *aliases* that decide where copied files land and how your code
imports them.

**Aliases.** `components.json` maps logical names to paths:
`ui: "@/components/ui"` means an installed dialog lands at
`src/components/ui/dialog.tsx`, and because `tsconfig.json` maps `@/*` to `./src/*`,
your code imports it as `@/components/ui/dialog`.

**Namespaced third-party registries.** Any project can publish a registry. When one
is configured, its items install as `@<registry>/<item>`. This repo declares
`"registries": {}` — none configured — so everything installed so far came from the
default public registry.

**Before you install: search and view.** The CLI can query registries without
touching your files: `search` finds items by keyword, `view` shows an item's details
(description, dependencies, registry source). Use them to answer "does something
already exist for this?" before hand-rolling UI.

## 4. Step-by-step instructions

**Step 1 — Inventory what you already have.**

```bash
ls src/components/ui
```

41 components, from `accordion.tsx` through `tooltip.tsx` — including layout-heavy
ones like `sidebar.tsx`, composite ones like `chart.tsx`, and small utilities like
`spinner.tsx`. Before adding anything, search this list first: the repo may already
vendor what you need.

**Step 2 — Search the default registry.**

```bash
npx shadcn@latest search sidebar
```

This queries the public registry for items matching the keyword, printing names and
descriptions. It makes no changes to your repo. Run it for the feature you are about
to build; if a component exists, you almost always want it over hand-rolled markup.

**Step 3 — Inspect before installing.**

```bash
npx shadcn@latest view dialog
```

`view` prints the item's metadata — description, registry source, and dependencies.
Reading dependencies *first* tells you what `package.json` additions to expect. (If a
command's output shape differs in your CLI version, `npx shadcn@latest --help` lists
the subcommands available to you.)

**Step 4 — Install one component.** From Tutorial 05 you added `toggle`. Here,
install one this repo does not vendor (verify first: `ls src/components/ui | grep
pagination` finds nothing):

```bash
npx shadcn@latest add pagination
```

**Step 5 — Enumerate what changed.**

```bash
ls src/components/ui | grep pagination   # new file
git status                                # or your VCS equivalent
```

Three kinds of change are possible, in this order of likelihood: a new file in
`src/components/ui/`, new dependencies in `package.json` (check with
`npm ls --depth=0`), and additions to `src/app/globals.css` (only for components
that carry their own CSS, like `sonner` or `sidebar`).

**Step 6 — Install several at once and re-vendor deliberately.**

```bash
npx shadcn@latest add carousel menubar
```

Multiple names install in one run (neither of these two is vendored in this repo —
verify with `ls src/components/ui | grep -E "carousel|menubar"`). Re-running `add` on
an *existing* component does nothing unless you pass `--overwrite`, which re-copies
upstream source and will clobber local edits — use it consciously, as a deliberate
"re-vendor" step, not a habit.

**Step 7 — Install from a third-party registry (conceptual).** If a registry were
configured in `components.json`, installation would look like:

```bash
npx shadcn@latest add @acme/stacked-cards
```

The `@acme/` namespace selects the registry; the item is copied in with the same
alias rules. This is *conceptual* for this repo — `"registries": {}` means no
namespaces are valid here today.

## 5. Real code from this repo

The registry contract itself, from `components.json` (note the empty `registries`
and the `ui` alias that decides install location):

```json
"aliases": {
  "components": "@/components",
  "utils": "@/lib/utils",
  "ui": "@/components/ui",
  "lib": "@/lib",
  "hooks": "@/hooks"
},
"menuColor": "default",
"menuAccent": "subtle",
"registries": {}
```

How application code consumes vendored components — the shared `StatCard` in
`src/components/shared/stat-card.tsx` imports primitives by alias and re-styles them
with tokens:

```tsx
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function StatCard({ title, value, hint, className }: { /* ... */ }) {
  return (
    <Card className={cn("py-5", className)}>
      <CardHeader className="px-5">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent className="px-5">
        <div className="text-2xl font-semibold tracking-tight">{value}</div>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}
```

And the smallest vendored file, `src/components/ui/spinner.tsx`, shows the pattern
every generated component follows — `cn()`, a `data-slot` attribute, lucide icons:

```tsx
import { cn } from "cn"
import { Loader2Icon } from "lucide-react"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon data-slot="spinner" role="status" aria-label="Loading" className={cn("size-4 animate-spin", className)} {...props} />
  )
}

export { Spinner }
```

The dashboard page consumes the whole chain, from
`src/app/(app)/dashboard/page.tsx`:

```tsx
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
```

## 6. Why key decisions were made

**Aliases over fixed paths.** The aliases decouple *what* code says (`@/components/ui/card`)
from *where* files live, so the CLI's install location and your tsconfig path mapping
stay in lockstep through one file — `components.json`.

**Empty `registries` by default.** A third-party registry is a supply-chain decision:
its code runs in your app with no version boundary. Leaving the field empty until a
specific registry is vetted is the cautious default, and adding one later is a
one-line change.

**Search before build.** The registry includes composed patterns, not just
primitives — searching first avoids re-implementing a dropdown, a command palette,
or a chart shell that already exists in tested form.

**`--overwrite` as a deliberate verb.** Because components are vendored source, the
only update mechanism is re-copying. Making that an explicit flag (rather than an
automatic upgrade) keeps local customizations safe by default.

## 7. Expected result

- `src/components/ui/pagination.tsx` exists in your working copy, installed via CLI,
  with no orphaned dependencies (`npm ls --depth=0` clean).
- You can run `search`/`view` without touching your files, and know exactly what
  `add` will change before it runs.
- You can predict the import path of any installed component from `components.json`
  alone.

## 8. Common mistakes

- **Hand-rolling UI that the registry already provides.** Check `search` and the
  existing `src/components/ui/` inventory first — 41 components are already here.
- **Running CLI commands outside the repo root.** Every command resolves
  `components.json` from the working directory; elsewhere you get "no components.json"
  errors.
- **Treating installed components as upgradable packages.** They are copied source;
  there is no `npm update` equivalent — only a deliberate `add --overwrite`.
- **Editing `components.json` aliases casually.** Renaming `ui` breaks every existing
  import in `src/app/` and `src/components/` at once.
- **Blindly copying third-party registry snippets into `components.json`.** Registry
  config is executable supply chain; vet the source first.

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "No components.json found" or schema errors | Wrong working directory, or edited JSON broke the schema; compare against the verbatim file in Tutorial 05. |
| `add` fails partway with dependency errors | Run `npm install` to settle `package.json`, then re-run the command; partial installs are safe to retry. |
| Installed component looks unstyled | Its CSS never landed in `src/app/globals.css` — re-run the add command and inspect the diff it offers for CSS files. |
| `@some-registry/item` rejected | The `registries` field in `components.json` is empty in this repo — namespaced installs are conceptual here. |
| Local edits lost after re-adding a component | `--overwrite` replaced your file; recover from version control and re-apply the change as a recorded edit. |

## 10. Hands-on exercise

1. **Search then decide.** Pick a UI need for your `/support` page (say, an FAQ
   accordion). Run `npx shadcn@latest search accordion`, then `ls
   src/components/ui | grep accordion` — the repo already vendors `accordion.tsx`, so
   the correct decision is *reuse*, not install.
2. **Install and diff.** Add `pagination`, record every file and dependency change it
   made, then render it in a scratch page (conceptual snippet below):

   ```tsx
   // conceptual — adapt names to the generated file's exports
   import {
     Pagination,
     PaginationContent,
     PaginationItem,
     PaginationLink,
   } from "@/components/ui/pagination";
   ```

3. **Read the metadata.** Run `view` on two components (`dialog`, `chart`) and write
   down their dependency lists. Cross-check both against `package.json` — the deps
   are already installed here because the components were vendored at init time
   (`cmdk`, `recharts`, `vaul`, `input-otp`, `react-day-picker` are all present).
4. **Prove the alias chain.** Trace one import — `@/components/ui/card` — through
   `components.json` (`ui` alias) and `tsconfig.json` (`@/*` → `./src/*`) to the
   physical file.

## 11. Knowledge-check questions

1. What changes in your repository when `npx shadcn@latest add <name>` succeeds, and
   what does *not* change?
2. Why does this repo treat `add --overwrite` as a deliberate re-vendor step rather
   than a routine update?
3. What does `"registries": {}` in this repo's `components.json` tell you about
   namespaced installs like `@acme/stacked-cards`?

*(Answers: 1. A new source file lands in `src/components/ui/` (per the `ui` alias),
dependencies may be added to `package.json`, and some components append CSS to
`src/app/globals.css`; nothing is added to `node_modules` as a versioned component
package and no lockfile entry pins a component version. 2. Because components are
vendored source you may have edited locally; `--overwrite` re-copies upstream and
clobbers those edits, so it must be a conscious decision. 3. That no third-party
registries are configured — namespaced installs will not resolve here; the field is
empty by cautious default and one-line additions enable vetted registries later.)*

## 12. Completion checklist

- [ ] You ran `search` and `view` and can explain what each returns without changing
      files.
- [ ] `pagination` installed cleanly and you recorded every change it made.
- [ ] You can trace an import alias from `components.json` through `tsconfig.json` to
      the physical file.
- [ ] You compared two `view` dependency lists against `package.json`.
- [ ] You can state the repo's third-party registry posture (`registries: {}`).

## 13. Links to official docs

- shadcn/ui registry and CLI reference: https://ui.shadcn.com
- Next.js (path aliases, `tsconfig` paths): https://nextjs.org/docs
- React (composing vendored components): https://react.dev
- Vercel (building apps with vendored UI source): https://vercel.com/docs

## 14. Next tutorial

Continue with **Tutorial 07 — Designing the Application Architecture**
(`education/tutorials/07-designing-the-application-architecture.md`), the last
foundation part: how route groups, feature services, guards, and the twelve-table
schema fit together into the layered architecture you have been climbing piece by
piece.
