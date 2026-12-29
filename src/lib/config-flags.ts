/**
 * Runtime feature flags for external services.
 *
 * GREYMATTER HUMANGUARD AI is built for Clerk + Neon. Both are configured
 * exclusively through environment variables (see `.env.example`). When a
 * service is not configured the application degrades gracefully and *never*
 * falls back to an insecure bypass: protected routes render an explicit
 * configuration notice instead of data, and all server-side data access
 * fails closed.
 */
import "server-only";

export function isClerkConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
  );
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export const CONFIG_HELP = {
  clerk: {
    missing: [
      "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
      "CLERK_SECRET_KEY",
    ],
    doc: "docs/guides/Deployment-Guide.docx (Clerk section)",
  },
  database: {
    missing: ["DATABASE_URL"],
    doc: "docs/guides/Deployment-Guide.docx (Neon PostgreSQL section)",
  },
};
