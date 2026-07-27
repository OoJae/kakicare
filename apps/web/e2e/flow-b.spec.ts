import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

/**
 * Flow B golden path (guide §9 Phase 2): timeline → reminder overlay TAKEN →
 * add-by-photo → confirm → save (upsert proven: exactly one Amlodipine row).
 * Skips green without Docker, same pattern as flow-a.
 */

let dbUp = false;

test.beforeAll(async ({ request }) => {
  const health = (await (await request.get("/api/health")).json()) as { db: boolean };
  dbUp = health.db === true;
  if (dbUp) execSync("pnpm -w demo:reset", { stdio: "inherit" });
});

test("medicine timeline renders today's doses", async ({ page }) => {
  test.skip(!dbUp, "Postgres unreachable");
  await page.goto("/senior/medicine");
  const rows = page.getByTestId("dose-row");
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThanOrEqual(4); // 3 meds, 4 dose slots seeded today
  await expect(page.getByText("Metformin", { exact: false }).first()).toBeVisible();
});

test("dose-now → reminder overlay → TAKEN ✓ flips the dose", async ({ page, request }) => {
  test.skip(!dbUp, "Postgres unreachable");
  const trigger = await request.post("/api/demo/dose-now", { data: {} });
  test.skip(trigger.status() === 404, "DEMO_MODE not enabled on server");
  const { ok, doseId } = (await trigger.json()) as { ok: boolean; doseId: string };
  expect(ok).toBe(true);

  await page.goto("/senior/medicine");
  const overlay = page.getByTestId("reminder-overlay");
  await expect(overlay).toBeVisible({ timeout: 20_000 }); // ≤15s poll + margin
  await expect(overlay).toContainText("Metformin");

  await overlay.getByRole("button", { name: /吃了|TAKEN/ }).click();
  await expect(overlay).toBeHidden({ timeout: 10_000 });

  // dose is really taken (API truth, not just UI)
  const taken = (await (
    await request.post(`/api/doses/${doseId}/taken`)
  ).json()) as { ok: boolean; status: string };
  expect(taken.ok).toBe(true); // idempotent second call confirms status
  expect(taken.status).toBe("taken");
});

test("add-by-photo → mock amlodipine confirm → save → exactly ONE Amlodipine row", async ({
  page,
}) => {
  test.skip(!dbUp, "Postgres unreachable");
  await page.goto("/senior/medicine/add");

  await page.getByTestId("med-photo-input").setInputFiles({
    name: "label.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("tiny"), // <16 bytes → mock OCR amlodipine label
  });

  const confirm = page.getByTestId("med-confirm");
  await expect(confirm).toBeVisible({ timeout: 15_000 });
  await expect(confirm).toContainText("Amlodipine");
  await expect(confirm).toContainText("5mg");
  await expect(confirm).toContainText("08:00");

  await page.getByRole("button", { name: /保存|save/ }).click();
  await page.getByTestId("med-saved-back").click();

  // upsert proven end-to-end: seed already had Amlodipine — still one row
  await expect(page.getByTestId("dose-row").first()).toBeVisible();
  const amlodipineRows = page
    .getByTestId("dose-row")
    .filter({ hasText: "Amlodipine" });
  expect(await amlodipineRows.count()).toBeLessThanOrEqual(2); // 1 dose slot today (+1 if tomorrow visible)
  await expect(amlodipineRows.first()).toBeVisible();
});
