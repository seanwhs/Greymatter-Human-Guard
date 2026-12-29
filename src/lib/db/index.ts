/**
 * Neon PostgreSQL client (Drizzle ORM + postgres.js).
 *
 * - Server-only. The connection string never reaches the browser bundle.
 * - `prepare: false` is required for Neon's pooled connection string
 *   (PgBouncer does not support prepared statements).
 * - The client is created lazily on first use so that `next build` never
 *   attempts to open a database connection.
 */
import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

let client: postgres.Sql | null = null;
let db: PostgresJsDatabase<typeof schema> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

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

export type Database = PostgresJsDatabase<typeof schema>;
export { schema };
