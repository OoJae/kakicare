import { expect, test } from "@playwright/test";

/**
 * Voice loop smoke (Flow A by voice, guide §9 Phase 2). Chromium fakes the
 * mic; DEMO_MODE (webServer env) makes mock ASR return the hero transcript
 * for any recording. Audio OUTPUT is not assertable headless — playback is
 * covered by the 🔊 affordance presence + rehearsals.
 */

// real-mic capture timing is load-sensitive; one VISIBLE retry (reported as flaky)
test.describe.configure({ retries: 1 });

test("hold-to-talk → hero transcript confirm → HIGH verdict spoken affordance", async ({
  page,
  request,
}) => {
  const health = (await (await request.get("/api/health")).json()) as { db: boolean };
  test.skip(!health.db, "Postgres unreachable — run: pnpm db:up && pnpm seed");

  await page.goto("/senior/check?voice=1");

  const mic = page.getByRole("button", { name: "Hold to talk" });
  await expect(mic).toBeVisible();

  // hold 900ms (must exceed the 500ms accidental-tap guard)
  const box = (await mic.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(2000);
  await page.mouse.up();

  // transcript read-back (§6.1 judge legibility)
  const transcript = page.getByTestId("voice-transcript");
  await expect(transcript).toBeVisible({ timeout: 10_000 });
  await expect(transcript).toContainText("Singapore Police Force");

  await page.getByRole("button", { name: /帮我看看|check this/ }).click();

  const banner = page.getByTestId("verdict-banner");
  await expect(banner).toBeVisible({ timeout: 10_000 });
  await expect(banner).toHaveAttribute("data-verdict", "HIGH");
  await expect(page.getByTestId("speak-replay")).toBeVisible();
});
