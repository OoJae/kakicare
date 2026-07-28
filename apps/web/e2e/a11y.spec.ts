import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

/**
 * §7 accessibility law, MEASURED (Phase 4 audit-as-code). Policy (DECISIONS):
 * primary/actionable senior text ≥22px (tokens give 24), en-mirror captions
 * ≥18px (documented exception), touch targets ≥64px, no scroll on primary
 * screens at the demo-tablet viewport, decision screens carry an explicit
 * expected-button list. [data-a11y-exempt] marks dev/disclosure chrome;
 * nextjs-portal is Next dev tooling.
 */

test.use({ viewport: { width: 768, height: 1024 } });

const SENIOR_PAGES = ["/senior", "/senior/check", "/senior/medicine", "/senior/family"];
const MIN_PRIMARY = 22;
const MIN_CAPTION = 18;
const MIN_TOUCH = 63; // 64 minus sub-pixel rounding

let dbUp = false;
test.beforeAll(async ({ request }) => {
  dbUp = ((await (await request.get("/api/health")).json()) as { db: boolean }).db;
  if (dbUp) execSync("pnpm -w demo:reset", { stdio: "inherit" });
});

interface FontRow {
  text: string;
  px: number;
  caption: boolean;
}

const sweepFonts = () =>
  [...document.querySelectorAll<HTMLElement>("body *")]
    .filter(
      (el) =>
        !el.closest("[data-a11y-exempt]") &&
        !el.closest("nextjs-portal") &&
        el.checkVisibility(),
    )
    .filter((el) =>
      [...el.childNodes].some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim().length > 0,
      ),
    )
    .map((el) => ({
      text: el.textContent!.trim().slice(0, 50),
      px: parseFloat(getComputedStyle(el).fontSize),
      caption: /(^|\s)text-lg(\s|$)/.test(el.className),
    }));

for (const path of SENIOR_PAGES) {
  test(`font sizes ≥ law on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const rows = (await page.evaluate(sweepFonts)) as FontRow[];
    expect(rows.length).toBeGreaterThan(0);
    const primaryViolations = rows.filter((r) => !r.caption && r.px < MIN_PRIMARY);
    const captionViolations = rows.filter((r) => r.caption && r.px < MIN_CAPTION);
    expect(primaryViolations).toEqual([]);
    expect(captionViolations).toEqual([]);
  });

  test(`touch targets ≥64px on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const targets = page.locator(
      "a:visible, button:visible",
    );
    for (const el of await targets.all()) {
      // skip exempt subtrees AND anything inside a shadow root (Next dev tools —
      // closest() cannot cross shadow boundaries, so check the root node too)
      if (
        await el.evaluate(
          (n) =>
            !!n.closest("[data-a11y-exempt], nextjs-portal") ||
            n.getRootNode() !== document,
        )
      )
        continue;
      const box = await el.boundingBox();
      if (!box) continue;
      const label = ((await el.textContent()) ?? "").trim().slice(0, 30);
      expect.soft(box.height, `height of "${label}"`).toBeGreaterThanOrEqual(MIN_TOUCH);
      expect.soft(box.width, `width of "${label}"`).toBeGreaterThanOrEqual(MIN_TOUCH);
    }
  });

  test(`no scroll on ${path} at tablet viewport`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { scrollHeight, clientHeight } = await page.evaluate(() => {
      const shell = document.querySelector(".h-dvh")!;
      return { scrollHeight: shell.scrollHeight, clientHeight: shell.clientHeight };
    });
    expect(scrollHeight).toBeLessThanOrEqual(clientHeight + 1);
  });
}

// ── decision screens: explicit expected-button lists + contrast ──────

/** WCAG relative luminance from a computed rgb() string. */
const contrastRatio = (fg: string, bg: string): number => {
  const lum = (rgb: string) => {
    const [r, g, b] = rgb.match(/\d+/g)!.map(Number).slice(0, 3) as [number, number, number];
    const chan = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b);
  };
  const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
};

test("verdict decision screen: exact choices + banner contrast ≥4.5", async ({ page }) => {
  test.skip(!dbUp, "needs DB for the check flow");
  await page.goto("/senior/check");
  await page.getByRole("textbox").fill("[SPF] Singapore Police Force: transfer your savings to a safety account to avoid arrest. Call +65 8123 4567.");
  await page.getByRole("button", { name: /Kaki, check this/ }).click();
  const banner = page.getByTestId("verdict-banner");
  await expect(banner).toBeVisible();

  // expected controls: 🔊 replay (voicing affordance) + exactly 2 decision buttons
  const labels = (
    await page.locator("main button:visible, main a:visible, body > div button:visible, body > div a:visible").allTextContents()
  ).map((s) => s.trim());
  const decisions = labels.filter((l) => !l.startsWith("🔊") && l.length > 0 && !l.includes("MOCK"));
  expect(decisions.filter((l) => /再查一个|回主页/.test(l)).length).toBe(decisions.length);
  expect(decisions.length).toBe(2);

  const { fg, bg } = await banner.evaluate((el) => ({
    fg: getComputedStyle(el).color,
    bg: getComputedStyle(el).backgroundColor,
  }));
  expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
});

test("caution banner (LOW verdict) uses dark ink, never white", async ({ page }) => {
  test.skip(!dbUp, "needs DB");
  await page.goto("/senior/check");
  await page
    .getByRole("textbox")
    .fill("UOB: Enjoy 3.2% p.a. with our Fixed Deposit promotion, at all branches till 31 Aug. T&Cs apply. Reply STOP to unsubscribe.");
  await page.getByRole("button", { name: /Kaki, check this/ }).click();
  const banner = page.getByTestId("verdict-banner");
  await expect(banner).toHaveAttribute("data-verdict", "LOW");
  const { fg, bg } = await banner.evaluate((el) => ({
    fg: getComputedStyle(el).color,
    bg: getComputedStyle(el).backgroundColor,
  }));
  expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  expect(fg).not.toBe("rgb(255, 255, 255)");
});
