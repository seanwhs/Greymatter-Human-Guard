/**
 * Route protection for Next.js 16 (the `proxy.ts` convention, formerly `middleware.ts`).
 *
 * When Clerk keys are present, `clerkMiddleware()` runs and unauthenticated
 * requests to protected paths are redirected to sign-in. When Clerk is not
 * configured the proxy is a pass-through: authentication is *absent*, not
 * bypassed — server components and server actions still enforce auth
 * fail-closed via `src/lib/auth/guards.ts`.
 */
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const clerkKeysPresent = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
);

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

const clerkProxy = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export default function proxy(request: NextRequest) {
  if (!clerkKeysPresent) {
    // Fail closed: without identity configuration the request proceeds but
    // every server-side guard rejects access to user data.
    return NextResponse.next();
  }
  return clerkProxy(request, {} as never);
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
