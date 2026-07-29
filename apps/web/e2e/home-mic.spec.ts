import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

/**
 * The orchestrator demo moment: one hold of the HOME mic → hero transcript
 * (DEMO forcing) → intent-routed to ScamShield → verdict sheet + caregiver
 * actions, with no navigation.
 */

// real-mic capture timing is load-sensitive; one VISIBLE retry (reported as flaky)
test.describe.configure({ retries: 1 });

let dbUp = false;

test.beforeAll(async ({ request }) => {
  const health = (await (await request.get("/api/health")).json()) as { db: boolean };
  dbUp = health.db === true;
  if (dbUp) execSync("pnpm -w demo:reset", { stdio: "inherit" });
});

test("home mic hold → orchestrator → HIGH verdict sheet with blocked-and-told chip", async ({
  page,
}) => {
  test.skip(!dbUp, "Postgres unreachable — run: pnpm db:up && pnpm seed");

  await page.goto("/senior");
  const mic = page.getByRole("button", { name: "Hold to talk" });
  await expect(mic).toBeVisible();

  const box = (await mic.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2500);
  await page.mouse.up();

  const sheet = page.getByTestId("orchestrate-result");
  await expect(sheet).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("verdict-banner")).toHaveAttribute("data-verdict", "HIGH");
  await expect(sheet).toContainText(/Blocked & told Mei Ling|挡掉/);
});
