import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

/**
 * Flow C golden path: checkin-now → overlay greets → voice reply (DEMO hint
 * forces the check-in transcript) → thanks → /care digest reflects it.
 */

// real-mic capture timing is load-sensitive; one VISIBLE retry (reported as flaky)
test.describe.configure({ retries: 1 });

let dbUp = false;

test.beforeAll(async ({ request }) => {
  const health = (await (await request.get("/api/health")).json()) as { db: boolean };
  dbUp = health.db === true;
  if (dbUp) execSync("pnpm -w demo:reset", { stdio: "inherit" });
});

test("Flow C: checkin-now → overlay → voice reply → thanks → care digest updates", async ({
  page,
  request,
}) => {
  test.skip(!dbUp, "Postgres unreachable — run: pnpm db:up && pnpm seed");
  const trigger = await request.post("/api/demo/checkin-now");
  test.skip(trigger.status() === 404, "DEMO_MODE not enabled on server");

  await page.goto("/senior");
  const overlay = page.getByTestId("checkin-overlay");
  await expect(overlay).toBeVisible({ timeout: 35_000 }); // 30s poll + margin
  await expect(overlay).toContainText("早上好啊");

  // hold-to-talk reply (fake mic; ASR hint=checkin forces the canned reply)
  const mic = overlay.getByRole("button", { name: "Hold to talk" });
  const box = (await mic.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2000);
  await page.mouse.up();

  await expect(page.getByText("谢谢你！听到你的声音真好 ✓")).toBeVisible({
    timeout: 15_000,
  });
  await expect(overlay).toBeHidden({ timeout: 10_000 });

  // digest on /care reflects a done check-in (mock transcript tags cheerful)
  await page.goto("/care");
  await expect(page.getByTestId("digest-card")).toContainText(/check-in: cheerful/);
});
