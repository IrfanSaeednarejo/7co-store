import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { chromium } from "../client/node_modules/playwright/index.mjs";

const api = createServer((req, res) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(req.url.includes("products") ? { data: [], meta: { page: 1, pageSize: 6, totalPages: 0, totalItems: 0 } } : { data: [] })); });
await new Promise(resolve => api.listen(4140, "127.0.0.1", resolve));
const app = spawn(process.execPath, ["../node_modules/next/dist/bin/next", "start", "--port", "3140"], { cwd: "client", env: { ...process.env, NEXT_PUBLIC_API_BASE_URL: "http://127.0.0.1:4140/api/v1" }, stdio: "ignore", windowsHide: true });
let browser;
try {
  for (let i = 0; i < 80; i++) { try { await fetch("http://127.0.0.1:3140/"); break; } catch { await delay(250); if (i === 79) throw Error("Next start failed"); } }
  browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  await mkdir("cook/stills/sample-reviews-r01", { recursive: true });
  for (const width of [1440, 768, 375, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto("http://127.0.0.1:3140/", { waitUntil: "networkidle" });
    const section = page.getByRole("region", { name: "Sample reviews", exact: true });
    const first = section.getByRole("button", { name: /Aisha R/ });
    assert(await section.getByText("Fictional names and words, shown to illustrate the design.").isVisible());
    await section.scrollIntoViewIfNeeded();
    await first.locator("..").locator("img").evaluate(img => img.decode());
    assert(await first.locator("..").locator("img").evaluate(img => img.naturalWidth > 0));
    assert.equal(await first.evaluate(el => getComputedStyle(el).color), "rgb(255, 255, 255)");
    assert.equal(await first.evaluate(el => getComputedStyle(el).backgroundColor), "rgba(0, 0, 0, 0)");
    if (width >= 768) { await first.hover(); assert(await first.getByText(/everyday moments/).isVisible()); await page.mouse.move(0, 0); }
    await first.focus(); assert.notEqual(await first.evaluate(el => getComputedStyle(el).outlineStyle), "none");
    await page.keyboard.press("Enter"); assert.equal(await first.getAttribute("aria-expanded"), "true");
    assert(await first.getByText(/everyday moments/).isVisible());
    await page.keyboard.press("Enter"); assert.equal(await first.getAttribute("aria-expanded"), "false");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await first.locator("..").evaluate(el => getComputedStyle(el).transitionDuration), "0s");
    await section.getByRole("button", { name: "Next sample reviews" }).click();
    await page.waitForTimeout(100);
    assert(await section.locator("#sample-reviews-row").evaluate(el => el.scrollWidth <= el.clientWidth || el.scrollLeft > 0));
    await section.locator("#sample-reviews-row").evaluate(el => { el.scrollLeft = 0; });
    await page.evaluate(() => document.activeElement?.blur());
    await page.mouse.move(0, 0);
    await section.screenshot({ path: `cook/stills/sample-reviews-r01/reviews-${width}.png` });
    if (width === 375) {
      await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
      const report = await section.evaluate(async el => window.axe.run(el, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } }));
      console.log("AXE", JSON.stringify({ violations: report.violations.map(v => v.id), incomplete: report.incomplete.map(v => v.id) }));
      assert.deepEqual(report.violations, []);
    }
    assert.deepEqual(errors, []); await page.close();
  }
  console.log("PASS: fictional labels, keyboard activation, controls, focus, reduced motion, overflow and screenshots at four widths.");
} finally { if (browser) await browser.close(); app.kill(); await new Promise(resolve => api.close(resolve)); }
