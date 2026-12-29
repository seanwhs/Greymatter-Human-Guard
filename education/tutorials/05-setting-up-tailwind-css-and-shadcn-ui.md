> ✅ Verified against the implementation (v0.1.0).

# Tutorial 05 — Setting Up Tailwind CSS and shadcn/ui

**Where we are in the series.** You now know how pages, layouts, and the server/client
boundary work. This tutorial covers the styling pipeline they depend on: Tailwind CSS
v4 configured entirely in CSS (no `tailwind.config.js` anywhere in this repo), the
design-token system in `src/app/globals.css` that powers light and dark mode, and
shadcn/ui — a component model where the *source code* of every UI primitive lives in
your repository, in `src/components/ui/`. By the end you will know exactly what the
shadcn initializer created here, and how to use and extend it.

## 1. Learning objectives

- Explain Tailwind v4's CSS-first setup: `@import`, `@theme`, and `@custom-variant`.
- Read every field of this repo's `components.json` and say what the shadcn
  initializer produced.
- Trace how a class like `bg-background` resolves to a CSS variable and why that
  enables theming.
- Use the `cn()` helper and shadcn components (`Button`, `Card`) exactly as this
  codebase does, including the `asChild` pattern.
- Add a new shadcn component to your working copy with the CLI.

## 2. Prerequisites

- Completed Tutorials 01–04 (dev server running; you have added a marketing page).
- No prior Tailwind experience assumed; classic Tailwind v3 experience is helpful but
  v4 changed enough that you should read this fresh.

## 3. Concepts in plain English

**Tailwind v4 is configured in CSS.** Older Tailwind versions used a
`tailwind.config.js`. Version 4 imports and configures everything in your stylesheet:
the entry point here is three imports at the top of `src/app/globals.css`. There is
no Tailwind config file in this repo — `components.json` records this as
`"config": ""`.

**Design tokens are CSS variables.** Colors, radii, and fonts are defined as CSS
custom properties (`--background`, `--primary`, `--radius`...). Tailwind's `@theme`
block maps them onto utility classes, so `bg-background` means "paint with the value
of `var(--background)`". Swap the variable values — as the `.dark` variant does — and
every utility in the app re-themes at once.

**shadcn/ui is copy-in, not install-in.** You do not import from an npm package. The
CLI copies each component's source file into `src/components/ui/` and adds its
dependencies to `package.json`. You own the code: edit it freely. This repo carries
41 vendored components (`ls src/components/ui`), from `accordion.tsx` to
`tooltip.tsx`.

**`cn()` — conditional class composition.** Utilities compose class strings safely.
This repo's `src/lib/utils.ts` is a one-line re-export of the `cn` package:

```ts
export { cn } from "cn"
```

**Radix under the hood.** The "radix" base means accessibility primitives (focus
management, keyboard nav, ARIA) come from Radix UI. This repo uses the unified
`radix-ui` package (see the `Slot` import in `button.tsx`), not one package per
component.

## 4. Step-by-step instructions

**Step 1 — See what the initializer produced.** The repo was scaffolded with:

```bash
npx shadcn@latest init -y -b radix --no-monorepo -p nova --css-variables
```

That command created `components.json`, wrote the token system into
`src/app/globals.css`, vendored the requested components into `src/components/ui/`,
and added dependencies (`class-variance-authority`, `radix-ui`, `lucide-react`,
`tw-animate-css`, and others) to `package.json`. Open `components.json` and match
each field to that output (shown verbatim in the next section).

**Step 2 — Read the stylesheet entry point.** The first lines of
`src/app/globals.css`:

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@custom-variant dark (&:is(.dark *));
```

Line 1 enables Tailwind v4. Line 2 adds animation utilities. Line 3 is shadcn's base
stylesheet — it is why `shadcn` appears as a runtime dependency in `package.json`.
The `@custom-variant` line defines *how* dark mode is detected: an element inside
anything carrying the `dark` class.

**Step 3 — Trace one token end to end.** In `globals.css`, the `@theme inline` block
maps utilities to variables:

```css
@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-ring: var(--ring);
  /* ...sidebar, chart, and muted tokens follow */
}
```

Search `globals.css` for `--background:` and you will find the actual light values in
`:root` and different values in `.dark`. Now `bg-background` in any class list
resolves through that chain. This is why the site header can say
`bg-background/80 backdrop-blur` and look correct in both modes.

**Step 4 — Use a component the way the repo does.** From
`src/components/site/site-header.tsx`:

```tsx
<Button asChild variant="ghost" size="sm">
  <SignInButton mode="modal">Sign in</SignInButton>
</Button>
```

`asChild` merges the button's classes and behavior onto its child instead of
rendering a nested `<button>`. This matters because `SignInButton` (Clerk) and
`<Link>` (Next.js) must render their *own* element. From
`src/app/(app)/dashboard/page.tsx`, the same components wrap page content:

```tsx
<Card>
  <CardHeader>
    <CardTitle>Learning progress</CardTitle>
  </CardHeader>
  <CardContent>...</CardContent>
</Card>
```

**Step 5 — Dark mode.** The token system plus `@custom-variant dark` handle
everything; `next-themes` (a dependency) applies the system preference class. Per the
release notes, the theme follows system preference — an in-app toggle is documented
as roadmap, so do not go hunting for one.

**Step 6 — Add a component to your working copy.** One common primitive this repo
does *not* already vendor is `toggle` (verify: `ls src/components/ui | grep toggle`
finds nothing):

```bash
npx shadcn@latest add toggle
```

The CLI reads `components.json`, copies `toggle.tsx` into `src/components/ui/`, and
installs any missing dependencies. Import it as
`import { Toggle } from "@/components/ui/toggle";` — the `@/` alias maps to `src/`
per `tsconfig.json` (`"paths": { "@/*": ["./src/*"] }`) and the aliases block in
`components.json`.

## 5. Real code from this repo

The full `components.json` (short, and load-bearing — every CLI command reads it):

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "radix-nova",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "src/app/globals.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "iconLibrary": "lucide",
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  }
}
```

A vendored component's anatomy, from the top of `src/components/ui/button.tsx`:

```tsx
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg ...",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/80",
        outline: "border-border bg-background hover:bg-muted hover:text-foreground ...",
        ghost: "hover:bg-muted hover:text-foreground ...",
        // secondary, destructive, link omitted for brevity
      },
      size: { default: "h-8 gap-1.5 px-2.5 ...", /* xs, sm, lg, icon, ... */ },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)
```

Note it imports `cn` from the `cn` package directly — consistent with
`src/lib/utils.ts` re-exporting the same function.

The Turbopack wiring for Tailwind, from `next.config.ts`:

```ts
turbopack: {
  rules: {
    "*.css": {
      loaders: ["@tailwindcss/turbopack"],
      as: "*.css",
    },
  },
},
```

## 6. Why key decisions were made

**CSS variables over hard-coded colors.** Every component uses semantic tokens
(`bg-background`, `text-muted-foreground`, `border-border`). Because tokens are
variables, dark mode is a variable swap, not a code change — and a future in-app
theme toggle becomes a one-component feature.

**Copy-in components.** Owning the source means the team can adjust sizes, variants,
and defaults without forking an npm package. The trade-off — updates are manual
(`shadcn add --overwrite` re-copies) — is accepted in exchange for control.

**The `radix-nova` style.** `components.json` records `"style": "radix-nova"`: the
initializer's `-b radix` (Radix base) and `-p nova` (nova preset) choices, which
explain this repo's visual defaults (`rounded-lg`, compact sizes like `h-8` in
`button.tsx`).

**No Tailwind config file.** With v4, the CSS file *is* the configuration. Keeping
`"config": ""` in `components.json` prevents the CLI from generating a stale v3-style
config.

## 7. Expected result

- You can explain how `bg-background` becomes pixels in the browser (utility →
  `@theme` mapping → CSS variable → value in `:root` or `.dark`).
- `src/components/ui/toggle.tsx` exists in your working copy after Step 6.
- You can use `Button`, `Card`, and `cn()` in a new page with correct dark-mode
  behavior for free.

## 8. Common mistakes

- **Creating a `tailwind.config.js`.** v4 does not need one here; the CSS file is the
  config. Adding one creates a second source of truth that silently diverges.
- **Hard-coding colors.** Write `bg-background`, not `bg-white`; the latter breaks
  dark mode and every future re-theme.
- **Importing components from `shadcn` the npm package.** The package provides the
  CLI and the base stylesheet; components come from your own `@/components/ui/...`.
- **Forgetting `cn()` when composing classes.** String concatenation cannot resolve
  conflicting utilities; always pass dynamic classes through `cn(...)`.
- **Editing vendored components carelessly.** You own them, but a re-run of
  `shadcn add <name> --overwrite` will clobber local edits — record intentional
  changes (a comment in the file works).

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Unknown at-rule errors on `@theme` or `@custom-variant` | A non-v4 toolchain is processing the CSS. Confirm `tailwindcss` 4.x is installed and that `next.config.ts` keeps the `@tailwindcss/turbopack` loader rule. |
| Utilities like `bg-background` do nothing | The token chain is broken — check that the `@theme inline` mappings and `:root`/`.dark` variable definitions all exist in `src/app/globals.css`. |
| CLI says it cannot find `components.json` | Run `npx shadcn@latest` commands from the repo root (where `components.json` lives). |
| Dark mode never activates | The `dark` class is what `@custom-variant` keys on; confirm `next-themes` is applying it and that no markup bypasses the body wrapper. |
| Component renders but looks unstyled | The import resolved to the wrong file, or `tw-animate-css`/base imports are missing from `globals.css`. |

## 10. Hands-on exercise

1. **Token archaeology.** Pick three tokens used by `button.tsx` (`--primary`,
   `--ring`, `--muted`) and trace each from utility class → `@theme inline` mapping →
   `:root` and `.dark` values in `src/app/globals.css`.
2. **Component use.** In your `/support` page from Tutorial 04, add a `Card` with a
   `CardHeader`/`CardContent` and an `asChild` `Button` wrapping a `Link` back to
   `/`. Confirm both render correctly in light and (via OS dark mode) dark themes.
3. **Variant experiment.** Render `Button` with each documented variant
   (`default`, `outline`, `ghost`, `secondary`, `destructive`, `link`) and observe
   which token each one paints with.
4. **Vendoring.** Run `npx shadcn@latest add toggle`, inspect the generated file, and
   identify its dependency additions in `package.json`.

## 11. Knowledge-check questions

1. Where is Tailwind configured in this repo, and why is there no
   `tailwind.config.js`?
2. What does the `asChild` prop on `Button` do, and name one real usage in this
   codebase where it is required.
3. What does `style: "radix-nova"` in `components.json` record?

*(Answers: 1. In `src/app/globals.css` via v4's CSS-first `@import`/`@theme`
mechanism; v4 replaced the JS config file, and `components.json` records
`"config": ""`. 2. It merges the button's styling/behavior onto its child element
instead of rendering a nested button — required in `site-header.tsx`, where
`Button asChild` wraps Clerk's `SignInButton` and Next.js `Link` elements, which must
render their own element. 3. The choices made at init time: Radix base (`-b radix`)
and the nova preset (`-p nova`), which drive the vendored components' visual
defaults.)*

## 12. Completion checklist

- [ ] You can explain the token chain from utility class to CSS variable value.
- [ ] You identified what each `components.json` field controls.
- [ ] Your working copy has `src/components/ui/toggle.tsx` from the CLI.
- [ ] Your `/support` page uses `Card`, `Button asChild`, and survives dark mode.
- [ ] You know where `cn()` comes from and when to use it.

## 13. Links to official docs

- shadcn/ui (init, theming with CSS variables, components.json): https://ui.shadcn.com
- Next.js (font optimization, Turbopack, CSS): https://nextjs.org/docs
- React (styling and composition patterns): https://react.dev
- Vercel (deployment of Tailwind v4 projects): https://vercel.com/docs

## 14. Next tutorial

Continue with **Tutorial 06 — Searching and Installing shadcn Registry Components**
(`education/tutorials/06-searching-and-installing-shadcn-registry-components.md`),
where you go deeper into the registry model: finding components before you vendor
them, viewing their details, and understanding namespaced third-party registries.
