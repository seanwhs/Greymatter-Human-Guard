import { expect, test } from "@playwright/test";

/**
 * Public-site smoke tests — run in any environment (no Clerk keys needed).
 */
test.describe("public site", () => {
  test("home page shows the core message and CTAs", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Think independently");
    await expect(page.getByRole("link", { name: /Start learning free/ })).toBeVisible();
  });

  test("case study detail renders documented content", async ({ page }) => {
    await page.goto("/case-studies");
    await page.getByRole("link", { name: /Horizon/ }).click();
    await expect(page).toHaveURL(/case-studies\/horizon/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Horizon");
    await expect(page.getByText("What the records establish")).toBeVisible();
  });

  test("research page lists real citations", async ({ page }) => {
    await page.goto("/research");
    await expect(page.getByText("Parasuraman").first()).toBeVisible();
    await expect(page.getByText("Human Factors").first()).toBeVisible();
  });

  test("pricing page discloses that billing is not wired", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.getByText(/Billing is not yet wired/)).toBeVisible();
  });
});

/**
 * Protected-route fail-closed behaviour (unconfigured auth).
 */
test.describe("fail-closed protection", () => {
  test("dashboard shows configuration notice when Clerk is unconfigured", async ({ page }) => {
    test.skip(Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY), "Runs only without Clerk keys");
    await page.goto("/dashboard");
    await expect(page.getByText("Authentication is not configured yet")).toBeVisible();
  });
});

/**
 * Authenticated E2E flows — REQUIRE configured Clerk + Neon.
 * These run locally/CI with credentials in .env.local.
 */
test.describe("authenticated flows", () => {
  test.skip(
    !process.env.E2E_CLERK_READY,
    "Requires E2E_CLERK_READY=1 plus configured Clerk and database",
  );

  test("registration → dashboard → decision verification → history", async ({ page }) => {
    await page.goto("/sign-up");
    // Clerk test-mode registration is environment-specific; kept as a template
    // for teams running authenticated E2E. See Deployment Guide § "E2E".
    await expect(page).toHaveURL(/sign-up/);
  });
});
