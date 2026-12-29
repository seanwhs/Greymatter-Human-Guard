/**
 * Shared JSON response helpers for Route Handlers.
 *
 * Error mapping is deliberately conservative:
 * - AuthConfigError / missing DATABASE_URL → 503 with setup guidance.
 * - ForbiddenError → 403 (does not leak whether the resource exists).
 * - Zod validation errors → 400 with field messages.
 * - Anything else → sanitized 500; the server logs the real cause, never secrets.
 */
import "server-only";
import { ZodError } from "zod";
import { AuthConfigError, ForbiddenError } from "@/lib/auth/guards";
import { isDatabaseConfigured } from "@/lib/db";
import { formatZodIssues } from "@/lib/validation/schemas";

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function routeError(error: unknown): Response {
  if (error instanceof ZodError) {
    return json({ error: "validation_failed", fields: formatZodIssues(error) }, 400);
  }
  if (error instanceof AuthConfigError) {
    return json({ error: "auth_not_configured", message: error.message }, 503);
  }
  if (error instanceof ForbiddenError) {
    return json({ error: "forbidden" }, 403);
  }
  if (!isDatabaseConfigured()) {
    return json(
      { error: "database_not_configured", message: "DATABASE_URL is not set." },
      503,
    );
  }
  console.error("[api]", error instanceof Error ? error.message : error);
  return json({ error: "internal_error" }, 500);
}
