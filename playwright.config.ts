import { defineConfig } from "@playwright/test";

/**
 * E2E configuration.
 *
 * `npm run e2e` expects the production server on localhost:3000
 * (`npm run build && npm start`). Specs tagged "public" run without Clerk
 * credentials; specs tagged "auth" require configured Clerk keys + a Neon
 * database and are skipped otherwise (see tests/e2e/*.spec.ts).
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
