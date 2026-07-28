import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

/**
 * Flow D golden path (guide §1.3): caregiver calls → senior full-screen
 * TAP TO ANSWER ≤5s → both show the honestly-SIMULATED call screen (badge
 * asserted — honesty is load-bearing) → end → senior restored.
 */

let dbUp = false;

test.beforeAll(async ({ request }) => {
  const health = (await (await request.get("/api/health")).json()) as { db: boolean };
  dbUp = health.db === true;
  if (dbUp) execSync("pnpm -w demo:reset", { stdio: "inherit" });
  // clear any stale in-memory call from a previous spec (idempotent)
  await request.post("/api/call/end", { data: { role: "caregiver" } });
});

test("Flow D: care starts call → senior rings → answer → simulated screens → end", async ({
  page,
  context,
}) => {
  test.skip(!dbUp, "Postgres unreachable — run: pnpm db:up && pnpm seed");

  const care = await context.newPage();
  await care.goto("/care");
  await page.goto("/senior");

  await care.getByRole("button", { name: /Call Ah Gong/ }).click();
  await expect(care.getByText(/Calling/)).toBeVisible();

  const overlay = page.getByTestId("call-overlay");
  await expect(overlay).toBeVisible({ timeout: 6_000 }); // 3s poll + margin
  await expect(overlay).toContainText("Mei Ling");

  await overlay.getByRole("button", { name: /接听|TAP TO ANSWER/ }).click();
  await expect(page.getByTestId("call-screen")).toBeVisible({ timeout: 5_000 });
  await expect(care.getByTestId("call-screen")).toBeVisible({ timeout: 6_000 });
  await expect(page.getByTestId("simulated-badge")).toBeVisible();
  await expect(care.getByTestId("simulated-badge")).toBeVisible();
  await expect(page.getByTestId("self-view")).toBeVisible();

  await care.getByRole("button", { name: /End call/ }).click();
  await expect(page.getByTestId("call-screen")).toBeHidden({ timeout: 10_000 });
  await expect(page.getByRole("link", { name: /Check Message/ })).toBeVisible({
    timeout: 12_000, // 6s ended-grace + senior 3s poll
  });
});

test("senior can call out from /senior/family and cancel", async ({ page, request }) => {
  test.skip(!dbUp, "Postgres unreachable");
  await request.post("/api/call/end", { data: { role: "senior" } });

  await page.goto("/senior/family");
  await page.getByRole("button", { name: /打给Mei Ling/ }).click();

  const overlay = page.getByTestId("call-overlay");
  await expect(overlay).toBeVisible({ timeout: 5_000 });
  await expect(overlay).toContainText(/正在打给|Calling/);

  await overlay.getByRole("button", { name: /不打了/ }).click();
  await expect(page.getByRole("button", { name: /打给Mei Ling/ })).toBeVisible({
    timeout: 12_000,
  });
  await request.post("/api/call/end", { data: { role: "senior" } });
});
