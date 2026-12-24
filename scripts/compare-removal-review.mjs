import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "../client/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";

const origin = "http://127.0.0.1:3145";
const app = spawn(process.execPath, ["../node_modules/next/dist/bin/next", "start", "--port", "3145"], { cwd: "client", stdio: "ignore", windowsHide: true });
let browser;
try {
  for (let i = 0; i < 80; i++) {
    try { await fetch(`${origin}/track-order`); break; } catch { await delay(250); if (i === 79) throw Error("Next did not start"); }
  }
  browser = await chromium.launch({ executablePath: process.env.SEVENCO_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  for (const width of [375, 768, 1440]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript((mode) => {
      localStorage.setItem("sevenco.theme.v1", mode);
      localStorage.setItem("sevenco.compare.v1", '["old-watch"]');
      localStorage.setItem("unrelated-check", "keep");
    }, theme);
    await page.goto(`${origin}/track-order`, { waitUntil: "networkidle" });
    assert.equal(await page.evaluate(() => localStorage.getItem("sevenco.compare.v1")), null);
    assert.equal(await page.evaluate(() => localStorage.getItem("unrelated-check")), "keep");
    assert.equal(await page.locator('a[href="/compare"]').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    const submit = page.getByRole("button", { name: "View progress" });
    await submit.hover();
    await page.waitForTimeout(250);
    const arrow = await submit.evaluate((element) => ({
      fill: getComputedStyle(element).backgroundColor,
      content: getComputedStyle(element, "::before").content,
      transform: getComputedStyle(element, "::before").transform,
    }));
    assert.equal(arrow.fill, "rgb(112, 233, 184)");
    assert.equal(arrow.content, '""');
    assert.equal(arrow.transform, "matrix(1, 0, 0, 1, 4, 0)");
    assert.equal(await page.getByRole("button", { name: "Search watches" }).evaluate((element) => getComputedStyle(element, "::before").content), "none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await submit.evaluate((element) => getComputedStyle(element, "::before").transform), "none");
    assert.deepEqual(errors, []);
    await page.close();
  }
  const page = await browser.newPage();
  assert.equal((await page.goto(`${origin}/compare`)).status(), 404);
  assert.equal((await page.request.post(`${origin}/api/compare`)).status(), 404);
  for (const path of ["/", "/catalog"]) {
    await page.goto(`${origin}${path}`, { waitUntil: "networkidle" });
    assert.equal(await page.locator('a[href="/compare"]').count(), 0);
    assert.equal(await page.getByRole("button", { name: "Compare watch" }).count(), 0);
  }
  console.log("PASS: comparison removal, selective storage cleanup, button hover, icon controls and reduced motion in six viewport/theme combinations.");
} finally {
  if (browser) await browser.close();
  app.kill();
}
