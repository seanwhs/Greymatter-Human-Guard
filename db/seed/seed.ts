/**
 * Seed script — loads training scenarios into the database.
 *
 * Run: npm run db:seed
 * Idempotent: upserts scenarios by slug (safe to re-run).
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { scenarios } from "../drizzle-schema";
import { SCENARIOS } from "../../src/content/scenarios";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. See .env.example.");
    process.exit(1);
  }
  const client = postgres(url, { prepare: false });
  const db = drizzle(client);

  for (const s of SCENARIOS) {
    await db
      .insert(scenarios)
      .values({
        slug: s.slug,
        title: s.title,
        description: s.description,
        category: s.category,
        difficulty: s.difficulty,
        scenarioContent: s.scenarioContent,
        correctDecision: s.correctDecision,
        explanation: s.explanation,
        isPublished: true,
      })
      .onConflictDoUpdate({
        target: scenarios.slug,
        set: {
          title: s.title,
          description: s.description,
          category: s.category,
          difficulty: s.difficulty,
          scenarioContent: s.scenarioContent,
          correctDecision: s.correctDecision,
          explanation: s.explanation,
          updatedAt: new Date(),
        },
      });
  }
  console.log(`Seeded ${SCENARIOS.length} scenarios.`);
  await client.end();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
