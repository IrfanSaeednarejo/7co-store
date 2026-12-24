import { chromium } from "../client/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
await mkdir("cook/stills/r01", { recursive: true });
const errors = [];
try {
  for (const width of [1440, 768, 375, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/api/v1/**", route => {
      const u = new URL(route.request().url());
      if (u.pathname.endsWith("/categories")) return route.fulfill({json:{data:[{name:"Dress watches",slug:"dress-watches"}]},headers:{"access-control-allow-origin":"*"}});
      if (u.pathname.endsWith("/brands")) return route.fulfill({json:{data:[{name:"Example brand",slug:"example-brand"}]},headers:{"access-control-allow-origin":"*"}});
      return route.fulfill({json:{data:[],meta:{page:1,pageSize:1,totalPages:1,totalItems:1}},headers:{"access-control-allow-origin":"*"}});
    });
    await page.goto("http://localhost:3000", {waitUntil:"domcontentloaded"});
    await page.screenshot({path:`cook/stills/r01/header-${width}.png`});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow ${width}`);
    await page.getByRole("button",{name:"Open menu"}).click();
    const dialog = page.getByRole("dialog",{name:"Browse watches"});
    await dialog.waitFor();
    await page.screenshot({path:`cook/stills/r01/menu-${width}.png`});
    assert.equal(await page.evaluate(() => document.documentElement.style.overflow), "hidden");
    for(let i=0;i<15;i++) { await page.keyboard.press("Tab"); assert(await dialog.evaluate(el => el.contains(document.activeElement)), `focus escaped ${width}`); }
    await page.keyboard.press("Escape");
    assert.equal(await dialog.count(),0);
    assert(await page.getByRole("button",{name:"Open menu"}).evaluate(el => el === document.activeElement));
    assert.notEqual(await page.evaluate(() => document.documentElement.style.overflow), "hidden");
    await page.getByRole("button",{name:"Search watches"}).click();
    assert(await page.getByRole("searchbox").evaluate(el => el === document.activeElement));
    await page.keyboard.press("Escape");
    await page.getByRole("button",{name:"Open cart"}).click();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("Navbar browser checks passed at 1440, 768, 375 and 320: focus containment, Escape, scroll lock, search, cart, overflow, page errors.");
} finally { await browser.close(); }

