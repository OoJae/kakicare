import { expect, test } from "@playwright/test";

/**
 * Phase 0 smoke: the senior home's static shell renders. Deliberately
 * asserts NO seeded data so this stays green without Docker/DB — the
 * DB-dependent golden-path Flow A test arrives in Phase 1.
 */
test("senior home renders mic button and the three tiles", async ({ page }) => {
  await page.goto("/senior");

  // the home mic is a LINK to /senior/check?voice=1 since Phase 2 (DECISIONS V1)
  await expect(page.getByRole("link", { name: "Hold to talk" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Check Message/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /My Medicine/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Family/ })).toBeVisible();
});

test("root redirects to /senior", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/senior$/);
});
