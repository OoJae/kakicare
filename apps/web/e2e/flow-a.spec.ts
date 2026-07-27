import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import seed from "../../../data/seed/messages.json";

/**
 * THE golden-path test (guide §10.3): Flow A text version.
 * Skips gracefully when Postgres is unreachable so the suite stays green
 * without Docker (pnpm db:up && pnpm seed to enable).
 */

const hero = seed.messages.find((m) => m.id === "m01-hero-gov");
if (!hero) throw new Error("hero message m01-hero-gov missing from seed");

let dbUp = false;

test.beforeAll(async ({ request }) => {
  const health = (await (await request.get("/api/health")).json()) as {
    db: boolean;
  };
  dbUp = health.db === true;
  // Reset through the exact same command rehearsals use.
  if (dbUp) execSync("pnpm -w demo:reset", { stdio: "inherit" });
});

test("Flow A: hero SMS → HIGH verdict on senior screen → caregiver alert within 5s", async ({
  page,
  context,
}) => {
  test.skip(!dbUp, "Postgres unreachable — run: pnpm db:up && pnpm seed");

  // Caregiver dashboard opens FIRST — the alert must arrive by live polling,
  // not a fresh page render. Seeded state has zero unread.
  const care = await context.newPage();
  await care.goto("/care");
  await expect(care.getByText("· NEW")).toHaveCount(0);

  // Senior side: paste the hero SMS and submit.
  await page.goto("/senior/check");
  await page.getByRole("textbox").fill(hero.text);
  await page.getByRole("button", { name: /Kaki, check this/ }).click();

  const banner = page.getByTestId("verdict-banner");
  await expect(banner).toBeVisible();
  await expect(banner).toHaveAttribute("data-verdict", "HIGH");
  await expect(banner).toContainText("骗子");
  await expect(page.getByTestId("verdict-reason")).toHaveCount(2);
  await expect(page.getByText(/Blocked & told Mei Ling/)).toBeVisible();

  // THE moment: the unread scam alert appears on the ALREADY-OPEN dashboard
  // within the 5s SLO, with no reload.
  await expect(care.getByText("· NEW")).toHaveCount(1, { timeout: 5_000 });
  await expect(
    care.getByText(/police \/ government impersonation/i).first(),
  ).toBeVisible();
  await expect(care.getByText("1 new")).toBeVisible();
});
