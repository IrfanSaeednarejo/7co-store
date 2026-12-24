import { chromium } from "../client/node_modules/playwright/index.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const out = fileURLToPath(new URL("../docs/ui/screenshots/", import.meta.url));
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const origin = "http://localhost:3000";
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", (error) => errors.push(error.message));
  let mode = "populated",
    failOnce = true,
    active = 0,
    peak = 0,
    requests = 0;
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const endpoint = url.pathname.split("/").at(-1);
    const json = (data) =>
      route.fulfill({ json: data, headers: { "access-control-allow-origin": "*" } });
    if (mode === "error")
      return route.fulfill({
        status: 503,
        body: "{}",
        headers: { "access-control-allow-origin": "*" },
      });
    if (endpoint === "categories" || endpoint === "brands") {
      const count = endpoint === "categories" ? 14 : 3;
      return json({
        data:
          mode === "empty"
            ? []
            : Array.from({ length: count }, (_, i) => ({
                slug: `${endpoint}-${i}`,
                name:
                  i === 2
                    ? "An exceptionally long collection name for narrow screens"
                    : `${endpoint === "categories" ? "Collection" : "Brand"} ${i}`,
              })),
      });
    }
    if (endpoint === "products") {
      requests++;
      active++;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 60));
      active--;
      const slug = url.searchParams.get("category") ?? url.searchParams.get("brand");
      if (slug === "categories-1" && failOnce) {
        failOnce = false;
        return route.fulfill({
          status: 503,
          body: "{}",
          headers: { "access-control-allow-origin": "*" },
        });
      }
      return json({
        data: [],
        meta: {
          page: 1,
          pageSize: 1,
          totalPages: slug?.endsWith("-0") ? 0 : 1,
          totalItems: slug?.endsWith("-0") ? 0 : 1,
        },
      });
    }
    return route.continue();
  });
  const header = page.locator("header");
  const toggle = () => header.getByRole("button", { name: /^(Watches|Open menu|Close menu)$/ });
  await page.goto(origin, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out + "navbar-implemented-desktop.png" });
  assert.equal(requests, 0, "taxonomy is lazy");
  await toggle().click();
  await page.getByText("Some browsing links couldn't load.").waitFor();
  assert.equal(await header.getByRole("link", { name: "Collection 0", exact: true }).count(), 0);
  assert.equal(await header.getByRole("link", { name: "Collection 1", exact: true }).count(), 0);
  await header.getByRole("button", { name: "Retry", exact: true }).click();
  await header.getByRole("link", { name: "Collection 1", exact: true }).waitFor();
  await header.getByRole("button", { name: "Load more" }).click();
  await header.getByRole("link", { name: "Brand 1", exact: true }).waitFor();
  assert(peak <= 4, `peak requests: ${peak}`);
  await page.screenshot({ path: out + "navbar-desktop-browse.png" });
  await page.keyboard.press("Escape");
  assert.equal(await toggle().evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  assert.equal(
    await header
      .getByRole("link", { name: "All watches" })
      .evaluate((el) => el === document.activeElement),
    true,
  );
  await page.keyboard.press("Escape");
  await header.getByRole("button", { name: "Search watches", exact: true }).click();
  const input = header.getByRole("searchbox");
  await input.fill("  steel & dial  ");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/catalog?q=steel%20%26%20dial");
  await header.getByRole("button", { name: "Search watches", exact: true }).click();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/catalog");
  for (const width of [320, 390, 768, 799, 800, 801, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(100);
    const geometry = await header.evaluate((el) => ({
      width: el.getBoundingClientRect().width,
      scroll: el.scrollWidth,
      buttons: [...el.querySelectorAll("button")].map((b) => ({
        x: b.getBoundingClientRect().x,
        right: b.getBoundingClientRect().right,
        width: b.getBoundingClientRect().width,
      })),
    }));
    assert(geometry.scroll <= width, `overflow at ${width}`);
    assert(
      geometry.buttons.every((b) => b.width >= 44 && b.x >= 0 && b.right <= width),
      `targets at ${width}`,
    );
    assert.equal(
      await header.getByRole("link", { name: "Compare", exact: true }).count(),
      0,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin, { waitUntil: "networkidle" });
  await page.screenshot({ path: out + "navbar-implemented-mobile.png" });
  await toggle().click();
  await header.getByText("More browsing links are available.").waitFor();
  await header.getByRole("button", { name: "Load more" }).click();
  await header.getByRole("link", { name: "Brand 1", exact: true }).waitFor();
  const panel = header.locator("[data-nav-panel]");
  assert.equal(await panel.evaluate((el) => getComputedStyle(el).animationName), "none");
  assert(await panel.evaluate((el) => el.scrollHeight > el.clientHeight));
  await page.screenshot({ path: out + "navbar-mobile-browse.png" });
  await panel.evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.screenshot({ path: out + "navbar-mobile-browse-top.png" });
  await page.setViewportSize({ width: 390, height: 400 });
  await page.waitForTimeout(100);
  assert(await panel.evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight + 1));
  await header.getByRole("link", { name: "All watches" }).focus();
  await page.setViewportSize({ width: 1024, height: 844 });
  await page.waitForTimeout(100);
  assert.equal(await header.locator("[data-nav-panel]").count(), 0);
  assert.equal(await toggle().evaluate((el) => el === document.activeElement), true);
  await page.setViewportSize({ width: 390, height: 844 });
  await header.getByRole("button", { name: "Search watches", exact: true }).click();
  assert.equal(await input.evaluate((el) => el === document.activeElement), true);
  await page.screenshot({ path: out + "navbar-mobile-search.png" });
  await page.setViewportSize({ width: 1024, height: 844 });
  await page.waitForTimeout(100);
  assert.equal(await header.locator("[data-nav-panel]").count(), 0);
  assert.equal(
    await header
      .getByRole("button", { name: "Search watches", exact: true })
      .evaluate((el) => el === document.activeElement),
    true,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await header.getByRole("button", { name: "Search watches", exact: true }).click();
  await header.getByRole("button", { name: "Open cart", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  assert.equal(await header.locator("[data-nav-panel]").count(), 0);
  await page.keyboard.press("Escape");
  assert.equal(
    await header
      .getByRole("button", { name: "Open cart", exact: true })
      .evaluate((el) => el === document.activeElement),
    true,
  );
  mode = "empty";
  await page.reload({ waitUntil: "networkidle" });
  await toggle().click();
  await header.getByText("No collections to browse yet.").waitFor();
  assert.equal(await header.getByRole("link", { name: "Compare", exact: true }).count(), 0);
  mode = "error";
  await page.reload({ waitUntil: "networkidle" });
  await toggle().click();
  await header.getByText("Browsing links couldn't load.", { exact: true }).waitFor();
  mode = "empty";
  await header.getByRole("button", { name: "Retry" }).click();
  await header.getByText("No collections to browse yet.").waitFor();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(origin + "/admin/login", { waitUntil: "networkidle" });
  assert.equal(await page.getByRole("link", { name: "Sevenco Store home" }).count(), 0);
  const adminStyle = await page.locator("body").evaluate((el) => ({
    font: getComputedStyle(el).fontFamily,
    background: getComputedStyle(el).backgroundColor,
    color: getComputedStyle(el).color,
  }));
  assert(!adminStyle.font.includes("Sevenco Inter"));
  const activeTheme = await page.locator("html").getAttribute("data-theme");
  assert.equal(adminStyle.background, activeTheme === "light" ? "rgb(247, 250, 248)" : "rgb(9, 10, 12)");
  await page.screenshot({ path: out + "navbar-admin-unchanged.png" });
  await writeFile(
    out + "navbar-checks.json",
    JSON.stringify(
      {
        widths: [320, 390, 768, 799, 800, 801, 1024, 1440],
        peakCatalogRequests: peak,
        adminStyle,
        browserErrors: errors,
      },
      null,
      2,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Navbar checks passed: responsive, keyboard, search, cart, data/retry/batching, reduced motion, admin theme.",
    { peak, adminStyle },
  );
} finally {
  await browser.close();
}
