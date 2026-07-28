import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import seed from "../../../data/seed/messages.json";

/**
 * Chaos pass (guide §9 Phase 4): every failure on the demo path must degrade
 * to a FRIENDLY state and RECOVER — not just render an error. All scenarios
 * deterministic via route interception / offline emulation on the mock runtime.
 */

const hero = seed.messages.find((m) => m.id === "m01-hero-gov")!;

let dbUp = false;
test.beforeAll(async ({ request }) => {
  dbUp = ((await (await request.get("/api/health")).json()) as { db: boolean }).db;
  if (dbUp) execSync("pnpm -w demo:reset", { stdio: "inherit" });
});

test("C1: scam-check network death → friendly error → retry recovers", async ({ page }) => {
  test.skip(!dbUp);
  await page.goto("/senior/check");
  await page.route("**/api/scam-check", (r) => r.abort());
  await page.getByRole("textbox").fill(hero.text);
  await page.getByRole("button", { name: /Kaki, check this/ }).click();
  await expect(page.getByText(/出了点问题/)).toBeVisible();
  await expect(page.getByRole("button", { name: /再试一次/ })).toBeVisible();
  await page.unroute("**/api/scam-check");
  await page.getByRole("button", { name: /再试一次/ }).click();
  await expect(page.getByTestId("verdict-banner")).toHaveAttribute("data-verdict", "HIGH", {
    timeout: 10_000,
  });
});

test("C2: offline mid-flow → error → back online → retry succeeds", async ({ page, context }) => {
  test.skip(!dbUp);
  await page.goto("/senior/check");
  await context.setOffline(true);
  await page.getByRole("textbox").fill(hero.text);
  await page.getByRole("button", { name: /Kaki, check this/ }).click();
  await expect(page.getByText(/出了点问题/)).toBeVisible({ timeout: 20_000 });
  await context.setOffline(false);
  await page.getByRole("button", { name: /再试一次/ }).click();
  await expect(page.getByTestId("verdict-banner")).toBeVisible({ timeout: 10_000 });
});

test("C3: slow network shows the thinking state with the message visible", async ({ page }) => {
  test.skip(!dbUp);
  await page.route("**/api/scam-check", async (route) => {
    await new Promise((r) => setTimeout(r, 2_500));
    const response = await route.fetch();
    await route.fulfill({ response });
  });
  await page.goto("/senior/check");
  await page.getByRole("textbox").fill(hero.text);
  await page.getByRole("button", { name: /Kaki, check this/ }).click();
  await expect(page.getByText(/Kaki在想/)).toBeVisible();
  await expect(page.getByText(/Singapore Police Force/).first()).toBeVisible();
  await expect(page.getByTestId("verdict-banner")).toBeVisible({ timeout: 15_000 });
});

test("C4: alerts poll keeps last-good through outages and db:false", async ({ page }) => {
  test.skip(!dbUp);
  await page.goto("/care");
  const firstAlert = page.getByTestId("digest-card"); // stable anchor
  await expect(firstAlert).toBeVisible();
  const feedItem = page.locator("li").first();
  await expect(feedItem).toBeVisible();
  const before = await feedItem.textContent();

  // total outage for >3 poll cycles
  await page.route("**/api/alerts", (r) => r.abort());
  await page.waitForTimeout(6_500);
  expect(await feedItem.textContent()).toBe(before);
  await page.unroute("**/api/alerts");

  // db:false payload — must also keep last-good
  await page.route("**/api/alerts", (r) =>
    r.fulfill({ json: { db: false, alerts: [], unread: 0 } }),
  );
  await page.waitForTimeout(4_500);
  expect(await feedItem.textContent()).toBe(before);
});

test("C5: double-tap during in-flight check → exactly one alert (P0-3 regression)", async ({
  page,
  request,
}) => {
  test.skip(!dbUp);
  const before = ((await (await request.get("/api/alerts")).json()) as { unread: number }).unread;
  await page.route("**/api/scam-check", async (route) => {
    await new Promise((r) => setTimeout(r, 800));
    const response = await route.fetch();
    await route.fulfill({ response });
  });
  await page.goto("/senior/check");
  // unique text so earlier tests' dedupe entries can't mask this run
  const text = `${hero.text} ref-${Date.now()}`;
  await page.getByRole("textbox").fill(text.slice(0, 2000));
  await page.getByRole("button", { name: /Kaki, check this/ }).dblclick();
  await expect(page.getByTestId("verdict-banner")).toBeVisible({ timeout: 15_000 });
  const after = ((await (await request.get("/api/alerts")).json()) as { unread: number }).unread;
  expect(after - before).toBe(1);
});

test("C6: mic denied → caution banner → paste path still completes Flow A", async ({ page }) => {
  test.skip(!dbUp);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("denied", "NotAllowedError"));
  });
  await page.goto("/senior/check");
  const mic = page.getByRole("button", { name: "Hold to talk" });
  const box = (await mic.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect(page.getByText(/用不了麦克风/)).toBeVisible();
  await page.getByRole("textbox").fill(hero.text);
  await page.getByRole("button", { name: /Kaki, check this/ }).click();
  await expect(page.getByTestId("verdict-banner")).toHaveAttribute("data-verdict", "HIGH");
});

test("C7: 10k-char paste truncates and still verdicts (no 400 loop)", async ({ page }) => {
  test.skip(!dbUp);
  await page.goto("/senior/check");
  await page.getByRole("textbox").fill(hero.text + " padding".repeat(1300));
  const value = await page.getByRole("textbox").inputValue();
  expect(value.length).toBeLessThanOrEqual(2000);
  await page.getByRole("button", { name: /Kaki, check this/ }).click();
  await expect(page.getByTestId("verdict-banner")).toBeVisible({ timeout: 10_000 });
});

test("C8: TAKEN failure is visible and retry recovers", async ({ page, request }) => {
  test.skip(!dbUp);
  const trigger = await request.post("/api/demo/dose-now", { data: {} });
  test.skip(trigger.status() === 404, "DEMO_MODE required");

  await page.goto("/senior/medicine");
  const overlay = page.getByTestId("reminder-overlay");
  await expect(overlay).toBeVisible({ timeout: 20_000 });

  await page.route("**/api/doses/*/taken", (r) => r.abort());
  await overlay.getByRole("button", { name: /吃了|TAKEN/ }).click();
  await expect(overlay.getByText(/出了点问题/)).toBeVisible({ timeout: 12_000 });
  await expect(overlay).toBeVisible(); // stays — same tap retries

  await page.unroute("**/api/doses/*/taken");
  await overlay.getByRole("button", { name: /吃了|TAKEN/ }).click();
  await expect(overlay).toBeHidden({ timeout: 12_000 });
});

test("C9: call state vanishes mid-active → graceful local ended screen (P2-6)", async ({
  page,
  context,
  request,
}) => {
  test.skip(!dbUp);
  await request.post("/api/call/end", { data: { role: "caregiver" } });

  const care = await context.newPage();
  await care.goto("/care");
  await page.goto("/senior");
  await care.getByRole("button", { name: /Call Ah Gong/ }).click();
  const overlay = page.getByTestId("call-overlay");
  await expect(overlay).toBeVisible({ timeout: 6_000 });
  await overlay.getByRole("button", { name: /接听|TAP TO ANSWER/ }).click();
  await expect(page.getByTestId("call-screen")).toBeVisible({ timeout: 5_000 });

  // simulate server restart: state endpoint suddenly reports idle
  const idleDTO = {
    phase: "idle", callId: null, caller: null, youAre: null,
    answeredAt: null, endReason: null, durationSec: null, rtc: null,
  };
  await page.route("**/api/call/state**", (r) => r.fulfill({ json: { state: idleDTO } }));
  await expect(page.getByText(/通话结束了/)).toBeVisible({ timeout: 8_000 }); // local grace, not a vanish
  await expect(page.getByTestId("call-screen")).toBeHidden();
  await page.unroute("**/api/call/state**");
  await request.post("/api/call/end", { data: { role: "caregiver" } });
});
