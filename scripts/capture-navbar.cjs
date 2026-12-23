/* eslint-disable @typescript-eslint/no-require-imports */
const { chromium } = require("../client/node_modules/playwright");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const out = path.resolve(__dirname, "../docs/ui/screenshots");
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  for (const [name, width, height] of [
    ["desktop", 1440, 1000],
    ["mobile", 390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto("http://localhost:3000", { waitUntil: "networkidle", timeout: 60000 });
    await page.screenshot({ path: path.join(out, `navbar-implemented-${name}.png`) });
    console.log(name, await page.title(), await page.locator("header").boundingBox());
    await page.close();
  }
  await browser.close();
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
