> ✅ Verified against the implementation (v0.1.0).

# Tutorial 04 — Understanding React 19 and the App Router

**Where we are in the series.** Your environment is live and you can sign in. Now
you learn the mental model that makes this codebase readable: React 19's Server
Components as the App Router default, the `"use client"` boundary that opts specific
components into browser behavior, and the file conventions — layouts, route groups,
metadata — that structure `src/app/`. Every pattern in this tutorial is taken from
real files in this repo, so after reading it you will be able to open any page in
`src/app/` and know exactly what runs where.

## 1. Learning objectives

- Explain what a React Server Component is and why App Router components are server
  components by default.
- Read this repo's layout chain: root layout → route-group layout → page.
- Identify which real components in this repo are client components and why they had
  to be.
- Add a new page to the marketing route group and have it inherit the site chrome
  automatically.
- Use the metadata API (including the title template) the way the root layout does.

## 2. Prerequisites

- Completed Tutorials 01–03 (dev server running, signed in, verification loop green).
- Basic JSX/React familiarity — the tutorial explains the server/client split from
  scratch, but you should have seen a React component before.

## 3. Concepts in plain English

**Server Components (the default).** In the App Router, every component you write is
a *React Server Component* unless you opt out. It renders only on the server: its
JavaScript is not shipped to the browser, and it can `await` data directly. The
dashboard page in this repo is an `async` server component that calls `requireSession()`
and a service function before returning any JSX.

**The `"use client"` boundary.** Adding `"use client"` at the top of a file declares
that everything imported from it runs in the browser. Client components can use
state, effects, and browser-only hooks like `usePathname`. The cost: their code is
bundled and sent to the user. The skill is keeping the boundary *low* in the tree —
make the smallest possible leaf a client component.

**Layouts nest.** A `layout.tsx` wraps every page and nested layout beneath it in the
file tree. This repo has a root layout (`src/app/layout.tsx`), a marketing layout
(`src/app/(marketing)/layout.tsx`), and an app-shell layout
(`src/app/(app)/layout.tsx`). Pages never re-mount a parent layout on navigation
within the same segment.

**Route groups.** Parentheses in a folder name — `(marketing)`, `(app)` — organize
files *without* affecting the URL. `src/app/(marketing)/pricing/page.tsx` serves
`/pricing`, not `/(marketing)/pricing`. Route groups are this repo's architectural
seam: public chrome in one group, authenticated shell in another.

**Metadata API.** Server layouts and pages export a `metadata` object. The root
layout defines a title *template* so every page title composes automatically.

**Where React 19 fits.** The repo runs React 19.3.1 with the App Router, whose
programming model is built around Server Components and async rendering — an `async`
server component simply awaits its data and returns JSX. Client components continue
to use the React you know (hooks, events, state); React 19 modernized that side too
(actions, new form handling), but this codebase's distinctive patterns are all
server-first.

## 4. Step-by-step instructions

**Step 1 — Trace one request through the tree.** When you visit `/pricing`:

```text
src/app/layout.tsx                 # <html>, fonts, ClerkProvider, Toaster
└── src/app/(marketing)/layout.tsx # SiteHeader + main + SiteFooter
    └── src/app/(marketing)/pricing/page.tsx
```

The URL segment `/pricing` maps to the page file; both layouts wrap it. When you
visit `/dashboard`, the `(app)` group's layout replaces the marketing one — same URL
space, different chrome.

**Step 2 — Read the root layout.** Open `src/app/layout.tsx` and notice three things:
the `metadata` export with its template, the conditional `ClerkProvider` from
Tutorial 01, and the Google fonts loaded via `next/font`.

**Step 3 — Compare a server layout with a client header.** Read
`src/app/(marketing)/layout.tsx` (server, no directive) and then
`src/components/site/site-header.tsx` (starts with `"use client"`). Ask: why does
one of them need the browser? The header reads `usePathname()` to highlight the
current nav item — that information only exists in the browser's location, so that
one small component opts into client rendering.

**Step 4 — Read an async server page.** Open `src/app/(app)/dashboard/page.tsx`.
It is an `async` function that awaits `requireSession()` (the guard from Tutorial
02) and `getUserDashboard(session)` (a service in `src/features/analytics/service.ts`),
then returns the whole dashboard as JSX. There is no `useEffect`, no fetch, no
loading spinner — the server did all of it.

**Step 5 — Add a page of your own.** Create
`src/app/(marketing)/support/page.tsx`:

```tsx
import { PageHeader } from "@/components/shared/page-header";

export const metadata = { title: "Support" };

export default function SupportPage() {
  return (
    <>
      <PageHeader
        title="Support"
        description="How to get help with GREYMATTER HUMANGUARD AI."
      />
    </>
  );
}
```

(Conceptual — this is a new file for your exercise, using the same shared
`PageHeader` component the dashboard page imports from
`src/components/shared/page-header.tsx`. Check its props in that file before
writing.) Visit `http://localhost:3000/support`: the header, footer,
and title template (`"Support · GREYMATTER HUMANGUARD AI"`) all came free from the
layouts you did not touch.

**Step 6 — Feel the boundary.** In your new page, temporarily try to call
`usePathname()` without `"use client"` and watch the compiler error. Then move that
logic into a tiny client component (as `site-header.tsx` does) and see the error
disappear. This one failure teaches the whole model.

## 5. Real code from this repo

The root layout with its metadata template and conditional provider, from
`src/app/layout.tsx`:

```tsx
export const metadata: Metadata = {
  title: {
    default: "GREYMATTER HUMANGUARD AI",
    template: "%s · GREYMATTER HUMANGUARD AI",
  },
  description:
    "AI decision safety, human oversight and automation-bias awareness. Think independently. Verify AI. Make better decisions.",
};
```

The client boundary and pathname usage, from `src/components/site/site-header.tsx`:

```tsx
"use client";

import { usePathname } from "next/navigation";

export function SiteHeader() {
  const pathname = usePathname();
  return (
    // ...
    <Link
      href={item.href}
      className={cn(
        "rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors ...",
        pathname === item.href && "bg-accent text-foreground",
      )}
    >
      {item.label}
    </Link>
    // ...
  );
}
```

The async server page with dynamic rendering, from
`src/app/(app)/dashboard/page.tsx`:

```tsx
export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  const data = await getUserDashboard(session);
  const firstName = session.displayName?.split(" ")[0] ?? "there";
  // ...returns the dashboard JSX
}
```

The authenticated shell layout that guards every app page, from
`src/app/(app)/layout.tsx`:

```tsx
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isClerkConfigured()) {
    return <ConfigNotice service="clerk" />;
  }
  const { auth } = await import("@clerk/nextjs/server");
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  // ...sidebar shell
}
```

## 6. Why key decisions were made

**Route groups as security seams.** Public pages and authenticated pages never share
a layout, so the authenticated shell's guard (`AppLayout`) applies to exactly the
routes that need it — and to none that do not. The `(app)` layout also fails closed
per Tutorial 01's design: no Clerk config means a `ConfigNotice`, not an empty shell.

**`force-dynamic` on user-data pages.** The dashboard is per-user and must never be
cached across users. `export const dynamic = "force-dynamic"` opts that route out of
static optimization. This is a deliberate choice recorded in `next.config.ts`:

```ts
// Data pages are dynamic (per-user authorization), so we keep the default
// caching model rather than cacheComponents.
```

**Minimal client surface.** Only components that genuinely need browser APIs are
client components (`site-header.tsx` for active-link highlighting, form wizards,
interactive widgets). Everything else stays server-rendered, keeping the client
bundle small and the HTML complete.

**Conditional `ClerkProvider` in the root layout.** Because `NEXT_PUBLIC_` variables
are inlined at build time, the layout can check them synchronously and skip the
provider when unconfigured — the pattern that makes the zero-config boot of Part 01
possible.

## 7. Expected result

- You can draw the layout chain for any URL in the app from memory.
- Your new `/support` page renders inside the marketing chrome with a templated
  document title.
- You can explain, for any file in `src/app/` and `src/components/`, whether it runs
  on the server, the client, or both — and point to the directive that decides.

## 8. Common mistakes

- **Adding `"use client"` too high in the tree.** A client layout makes every page
  beneath it client-rendered. Keep the directive on the smallest component that
  needs it (compare `site-header.tsx` vs. the server `(marketing)/layout.tsx`).
- **Importing server-only modules into client components.** Files that
  `import "server-only"` (guards, db client, services) throw at build time if a
  client component tries to import them — by design.
- **Exporting `metadata` from a client component.** The metadata API works in server
  layouts and pages only.
- **Assuming a route group folder appears in the URL.** `(app)/dashboard` serves
  `/dashboard`; the parentheses are invisible to users.
- **Fetching data in `useEffect` inside client components** when a server component
  could await it directly — the App Router idiom here is server-first data access.

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "You're importing a component that needs `usePathname`..." | The file is a server component; add `"use client"` to it, or move that logic into a small client component. |
| Build error mentioning `server-only` | A client component imported a server module (guards, db). Restructure so the client piece receives props instead. |
| Wrong document title | Page titles compose through the root template (`"%s · GREYMATTER HUMANGUARD AI"`); set `export const metadata = { title: "..." }` in the server page. |
| Hydration warning after adding a page | Server and client rendered different HTML — usually a `Date`, random value, or browser-only API in JSX. Keep that logic in effects or client components. |
| `/support` 404 while dev server runs | File must be `src/app/(marketing)/support/page.tsx` — the folder name `support` with a `page.tsx` inside. |

## 10. Hands-on exercise

1. Create the `/support` page from Step 5 and confirm the inherited chrome and title
   template.
2. Add a second page `src/app/(marketing)/support/faq/page.tsx` and verify it nests
   under the same URL prefix (`/support/faq`) without touching the parent page.
3. Find every `"use client"` directive in `src/components/` and write one sentence
   per file explaining which browser capability justified it (state, events,
   `usePathname`, portals, and so on).
4. Read `src/app/(app)/calibration/page.tsx` (or any `(app)` page) and list, in
   order, everything that happens on the server before the browser receives HTML:
   guard, service call, render.

## 11. Knowledge-check questions

1. What runs where: in `dashboard/page.tsx`, which two async calls execute on the
   server, and what does the browser receive?
2. Why is `site-header.tsx` a client component while
   `(marketing)/layout.tsx` is not?
3. What does the `%s` in the root layout's title template do, and where is `%s`
   filled in?

*(Answers: 1. `requireSession()` (guard) and `getUserDashboard(session)` (service)
run on the server; the browser receives only the rendered HTML/JSX output, plus the
small client islands the page uses. 2. The header needs `usePathname()` to highlight
the active nav item — browser-only state — while the layout renders the same static
chrome on every request and needs no browser APIs. 3. It is the placeholder replaced
by each page's `title` metadata, e.g. `Dashboard · GREYMATTER HUMANGUARD AI`.)*

## 12. Completion checklist

- [ ] You can state the default component type in the App Router and the directive
      that changes it.
- [ ] You traced `/pricing` and `/dashboard` through their layout chains.
- [ ] Your `/support` page renders with inherited chrome and templated title.
- [ ] You located the `force-dynamic` declaration and can explain why it exists.
- [ ] You inventoried the client components in `src/components/` with reasons.

## 13. Links to official docs

- Next.js App Router (layouts, route groups, metadata, streaming): https://nextjs.org/docs
- React 19 documentation (Server Components, client directives): https://react.dev
- Clerk (Next.js SDK, `auth()`, providers): https://clerk.com/docs
- shadcn/ui (component usage in these layouts): https://ui.shadcn.com

## 14. Next tutorial

Continue with **Tutorial 05 — Setting Up Tailwind CSS and shadcn/ui**
(`education/tutorials/05-setting-up-tailwind-css-and-shadcn-ui.md`), where you learn
the styling pipeline: Tailwind v4's CSS-first configuration, the design-token system
in `globals.css`, and how shadcn/ui components are vendored into this repo.
