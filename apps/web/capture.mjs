// Capture session for the submission deliverables: deck screenshots +
// screen-recorded flow videos. Run with the DEMO_MODE dev server on :3210.
//   node apps/web/capture.mjs
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const OUT = "../../scratch/capture";
mkdirSync(`${OUT}/shots`, { recursive: true });
mkdirSync(`${OUT}/videos`, { recursive: true });

const TABLET = { width: 768, height: 1024 };
const DESKTOP = { width: 1280, height: 800 };
const BASE = "http://localhost:3210";

const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-fake-ui-for-media-prompts", "--use-fake-device-for-media-stream"],
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Clear any armed in-memory check-in force from a previous crashed run
// (a posted check-in self-clears it; DB is reset later in the script anyway).
await fetch(`${BASE}/api/checkin`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ transcript: "capture warmup", lang: "en" }),
}).catch(() => {});

async function holdMic(page, ms = 2500, root = null) {
  const mic = (root ?? page).getByRole("button", { name: "Hold to talk" }).first();
  const box = await mic.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await wait(ms);
  await page.mouse.up();
}

// ── 1. Deck screenshots (no recording) ──────────────────────────────
{
  const ctx = await browser.newContext({ viewport: TABLET, permissions: ["microphone", "camera"] });
  const page = await ctx.newPage();

  await page.goto(`${BASE}/senior`);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}/shots/senior-home.png` });

  await page.goto(`${BASE}/senior/check`);
  await page.getByRole("textbox").fill(
    "[SPF] Singapore Police Force: Your NRIC has been used for money laundering. To avoid arrest, call our officer at +65 8123 4567 NOW and transfer your savings to a safety account for checking. Do not tell anyone. Ref: SPF-2026-08814",
  );
  await page.getByRole("button", { name: /Kaki, check this/ }).click();
  await page.getByTestId("verdict-banner").waitFor();
  await wait(500);
  await page.screenshot({ path: `${OUT}/shots/verdict-high.png` });

  await page.goto(`${BASE}/senior/medicine`);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${OUT}/shots/medicine-timeline.png` });

  const care = await ctx.newPage();
  await care.setViewportSize(DESKTOP);
  await care.goto(`${BASE}/care`);
  await care.waitForLoadState("networkidle");
  await wait(2500); // let the poll pick up the fresh alert
  await care.screenshot({ path: `${OUT}/shots/care-dashboard.png` });
  await ctx.close();
}
console.log("shots: home, verdict, medicine, care ✓");

// ── 2. Flow A hero recording (senior tablet) ────────────────────────
{
  const ctx = await browser.newContext({
    viewport: TABLET,
    permissions: ["microphone", "camera"],
    recordVideo: { dir: `${OUT}/videos`, size: TABLET },
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/senior`);
  await page.waitForLoadState("networkidle");
  await wait(2000); // establishing shot
  await holdMic(page, 4000); // "reading the scam aloud"
  await page.getByTestId("orchestrate-result").waitFor({ timeout: 20000 });
  await wait(6000); // hold on the verdict sheet
  const video = page.video();
  await ctx.close();
  const path = await video.path();
  console.log("flow-a-senior video:", path);
}

// ── 3. Care dashboard receiving the alert (recorded separately) ─────
{
  // reset so the feed starts at zero unread, then fire the hero via API mid-recording
  const { execSync } = await import("node:child_process");
  execSync("pnpm -w demo:reset", { stdio: "ignore" });
  const ctx = await browser.newContext({
    viewport: DESKTOP,
    recordVideo: { dir: `${OUT}/videos`, size: DESKTOP },
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/care`);
  await page.waitForLoadState("networkidle");
  await wait(2500); // calm dashboard
  await fetch(`${BASE}/api/scam-check`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: "[SPF] Singapore Police Force: Your NRIC has been used for money laundering. To avoid arrest, call our officer at +65 8123 4567 NOW and transfer your savings to a safety account for checking. Do not tell anyone. Ref: SPF-2026-08814",
      channel: "voice",
    }),
  });
  await page.getByText("· NEW").waitFor({ timeout: 8000 });
  await wait(4000); // hold on the buzzed alert
  const video = page.video();
  await ctx.close();
  console.log("flow-a-care video:", await video.path());
}

// ── 4. Flow B: reminder overlay + TAKEN (senior) ────────────────────
{
  const ctx = await browser.newContext({
    viewport: TABLET,
    permissions: ["microphone", "camera"],
    recordVideo: { dir: `${OUT}/videos`, size: TABLET },
  });
  const page = await ctx.newPage();
  await fetch(`${BASE}/api/demo/dose-now`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  await page.goto(`${BASE}/senior/medicine`);
  await page.getByTestId("reminder-overlay").waitFor({ timeout: 20000 });
  await wait(3500);
  await page.getByTestId("reminder-overlay").getByRole("button", { name: /吃了|TAKEN/ }).click();
  await wait(2500); // 很好！ flash
  const video = page.video();
  await ctx.close();
  console.log("flow-b video:", await video.path());
}

// ── 5. Flow C: check-in overlay + voice reply ───────────────────────
{
  await fetch(`${BASE}/api/demo/checkin-now`, { method: "POST" });
  const ctx = await browser.newContext({
    viewport: TABLET,
    permissions: ["microphone", "camera"],
    recordVideo: { dir: `${OUT}/videos`, size: TABLET },
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/senior`);
  await page.getByTestId("checkin-overlay").waitFor({ timeout: 40000 });
  await wait(2500);
  await holdMic(page, 3000, page.getByTestId("checkin-overlay"));
  await page.getByText("谢谢你！听到你的声音真好 ✓").waitFor({ timeout: 15000 });
  await wait(2000);
  const video = page.video();
  await ctx.close();
  console.log("flow-c video:", await video.path());
}

// ── 6. Flow D: call — two pages in ONE context, record both ─────────
{
  const ctx = await browser.newContext({
    viewport: DESKTOP,
    permissions: ["microphone", "camera"],
    recordVideo: { dir: `${OUT}/videos`, size: DESKTOP },
  });
  const care = await ctx.newPage();
  await care.goto(`${BASE}/care`);
  const senior = await ctx.newPage();
  await senior.setViewportSize(TABLET);
  await senior.goto(`${BASE}/senior`);
  await wait(1500);
  await care.bringToFront();
  await care.getByRole("button", { name: /Call Ah Gong/ }).click();
  await wait(1000);
  await senior.bringToFront();
  await senior.getByTestId("call-overlay").waitFor({ timeout: 8000 });
  await wait(2500); // ringing screen
  await senior.getByRole("button", { name: /接听|TAP TO ANSWER/ }).click();
  await senior.getByTestId("call-screen").waitFor();
  await wait(5000); // simulated call with self-view + badge
  await care.bringToFront();
  await wait(3000); // caregiver side of the call
  await care.getByRole("button", { name: /End call/ }).click();
  await wait(2000);
  const careVid = care.video();
  const seniorVid = senior.video();
  await ctx.close();
  console.log("flow-d care video:", await careVid.path());
  console.log("flow-d senior video:", await seniorVid.path());
}

await browser.close();
console.log("CAPTURE COMPLETE");
