import { redirect } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/dashboard/app-sidebar";
import { ConfigNotice } from "@/components/shared/config-notice";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/config-flags";

/**
 * Authenticated shell.
 *
 * - Clerk not configured → fail-closed configuration notice (no bypass).
 * - Clerk configured + not signed in → redirect to /sign-in.
 * - Database not configured → configuration notice (no partial data).
 *
 * Per-page authorization (organization membership, ownership) is enforced by
 * the services and guards, not by this layout.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isClerkConfigured()) {
    return <ConfigNotice service="clerk" />;
  }
  const { auth } = await import("@clerk/nextjs/server");
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  if (!isDatabaseConfigured()) {
    return <ConfigNotice service="database" />;
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <div className="flex min-h-svh flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b px-4">
          <SidebarTrigger aria-label="Toggle sidebar" />
          <div className="ml-auto">
            <UserButton />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      </div>
    </SidebarProvider>
  );
}
