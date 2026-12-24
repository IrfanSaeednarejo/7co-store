import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";

const requireFromClient = createRequire(new URL("../client/package.json", import.meta.url));
const { chromium } = requireFromClient("playwright");
const mongoBinary = process.env.SEVENCO_MONGOD;
if (!mongoBinary) throw new Error("Set SEVENCO_MONGOD to a local mongod executable.");

async function freePort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function until(operation) {
  let error;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      return await operation();
    } catch (failure) {
      error = failure;
    }
    await delay(250);
  }
  throw error;
}

const webPort = await freePort();
const mongoPort = await freePort();
const web = `http://127.0.0.1:${webPort}`;
const db = `mongodb://127.0.0.1:${mongoPort}`;
const dbPath = await mkdtemp(join(tmpdir(), "sevenco-full-review-"));
const mongo = spawn(
  mongoBinary,
  [
    "--bind_ip",
    "127.0.0.1",
    "--port",
    String(mongoPort),
    "--replSet",
    "review",
    "--dbpath",
    dbPath,
    "--logpath",
    join(dbPath, "mongo.log"),
  ],
  { stdio: "ignore", windowsHide: true },
);
const email = "review-staff@example.test";
const password = randomBytes(24).toString("base64url");
const cloud = "sevenco-local-review";
const fixtures = new Map();
const fetchReal = globalThis.fetch;
let api, next, browser;
let stage = "Starting database";

try {
  const bootstrap = await until(async () => {
    const client = new mongoose.mongo.MongoClient(`${db}/?directConnection=true`, {
      serverSelectionTimeoutMS: 350,
    });
    try {
      await client.connect();
      return client;
    } catch (error) {
      await client.close();
      throw error;
    }
  });
  try {
    await bootstrap.db("admin").command({
      replSetInitiate: { _id: "review", members: [{ _id: 0, host: `127.0.0.1:${mongoPort}` }] },
    });
  } finally {
    await bootstrap.close();
  }
  await mongoose.connect(`${db}/sevenco_e2e?replicaSet=review`, {
    serverSelectionTimeoutMS: 18000,
  });

  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGODB_URI: `${db}/sevenco_e2e?replicaSet=review`,
    CLIENT_ORIGIN: web,
    LOG_LEVEL: "silent",
    ADMIN_SESSION_SECRET: randomBytes(48).toString("hex"),
    CLOUDINARY_CLOUD_NAME: cloud,
    CLOUDINARY_API_KEY: "synthetic-key",
    CLOUDINARY_API_SECRET: "synthetic-secret",
  });
  globalThis.fetch = async (input, options) => {
    if (
      String(input).startsWith(`https://api.cloudinary.com/v1_1/${cloud}/resources/image/upload/`)
    ) {
      const id = decodeURIComponent(String(input).split("/").at(-1));
      return fixtures.has(id)
        ? Response.json(fixtures.get(id))
        : Response.json({}, { status: 404 });
    }
    return fetchReal(input, options);
  };
  const { app } = await import("../server/dist/app.js");
  const { AdminUser, AdminSession, AdminLoginAttempt } =
    await import("../server/dist/models/admin.js");
  const { Brand, Category, Product } = await import("../server/dist/models/catalog.js");
  const { CatalogAsset } = await import("../server/dist/models/catalog-asset.js");
  const { OrderRequest } = await import("../server/dist/models/order-request.js");
  const { InventoryMovement } = await import("../server/dist/models/inventory-movement.js");
  const { InventoryReservation } = await import("../server/dist/models/inventory-reservation.js");
  const { DeliveryPolicy, DeliveryPolicyChange } =
    await import("../server/dist/models/delivery-policy.js");
  const { hashPassword } = await import("../server/dist/auth/password.js");
  await Promise.all(
    [
      AdminUser,
      AdminSession,
      AdminLoginAttempt,
      Brand,
      Category,
      Product,
      CatalogAsset,
      OrderRequest,
      InventoryMovement,
      InventoryReservation,
      DeliveryPolicy,
      DeliveryPolicyChange,
    ].map((model) => model.init()),
  );
  await AdminUser.create({
    email,
    displayName: "Review Staff",
    passwordHash: await hashPassword(password),
  });
  await DeliveryPolicy.create({
    _id: "default",
    deliveryFeePaisa: 25000,
    currency: "PKR",
    supportedCountry: "Pakistan",
    taxInclusive: true,
    revision: 1,
    updatedAt: new Date(),
    updatedBy: "Synthetic setup",
  });

  api = await new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
  const apiBase = `http://127.0.0.1:${api.address().port}/api/v1`;
  // Next embeds NEXT_PUBLIC_* at build time; use this isolated API for the browser build.
  stage = "Building isolated browser client";
  const built = spawn(
    "cmd.exe",
    ["/d", "/s", "/c", "npm.cmd run build --workspace=@sevenco/client"],
    {
      cwd: new URL("..", import.meta.url).pathname.replace(/^\//, ""),
      env: { ...process.env, NEXT_PUBLIC_API_BASE_URL: apiBase },
      stdio: "inherit",
      windowsHide: true,
    },
  );
  const buildCode = await new Promise((resolve) => built.on("exit", resolve));
  assert.equal(buildCode, 0, "Isolated browser client build failed");
  next = spawn(
    process.execPath,
    ["../node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(webPort)],
    {
      cwd: "client",
      env: {
        ...process.env,
        NODE_ENV: "production",
        ADMIN_APP_ORIGIN: web,
        NEXT_PUBLIC_API_BASE_URL: apiBase,
      },
      stdio: "ignore",
      windowsHide: true,
    },
  );
  await until(async () => {
    assert((await fetch(web)).ok);
  });
  assert((await fetch(apiBase + "/health/ready")).ok);
  browser = await chromium.launch({ executablePath: process.env.SEVENCO_CHROME || undefined });

  const pixel = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=",
    "base64",
  );
  async function context(width, reducedMotion = "no-preference") {
    const instance = await browser.newContext({ viewport: { width, height: 940 }, reducedMotion });
    await instance.route("**/_next/image?**", (route) =>
      route.fulfill({ contentType: "image/png", body: pixel }),
    );
    return instance;
  }
  async function signIn(page) {
    await page.getByLabel(/^Staff email/).fill(email);
    await page.getByLabel(/^Password/).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
  }

  stage = "Staff provisioning and product publication";
  const staff = await context(1440);
  const admin = await staff.newPage();
  admin.setDefaultTimeout(10000);
  await admin.goto(web + "/admin/products");
  assert.equal(new URL(admin.url()).pathname, "/admin/login");
  await signIn(admin);
  try {
    await admin.waitForURL("**/admin/products");
  } catch (error) {
    console.error(
      "Login navigation:",
      admin.url(),
      (await admin.locator("main").innerText()).slice(0, 600),
    );
    throw error;
  }
  for (const [kind, singular, name] of [
    ["brands", "brand", "Review Brand"],
    ["categories", "category", "Mechanical"],
  ]) {
    await admin.goto(web + "/admin/" + kind);
    await admin.getByRole("button", { name: "New " + singular }).click();
    const form = admin.getByRole("dialog");
    await form.getByLabel(/^Name/).fill(name);
    await form.getByRole("combobox", { name: "Publication status" }).selectOption("active");
    await form.getByRole("button", { name: "Save " + singular }).click();
    await admin.getByRole("heading", { name, exact: true }).waitFor();
  }
  await admin.route(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, async (route) => {
    const cors = {
      "Access-Control-Allow-Origin": web,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "content-type",
    };
    if (route.request().method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    const input = await new Response(route.request().postDataBuffer(), {
      headers: { "Content-Type": route.request().headers()["content-type"] },
    }).formData();
    const id = String(input.get("public_id"));
    assert.match(String(input.get("signature")), /^[a-f0-9]{64}$/);
    assert(!input.has("api_secret"));
    fixtures.set(id, {
      public_id: id,
      resource_type: "image",
      type: "upload",
      format: "png",
      width: 900,
      height: 1100,
      version: 1760000000,
      bytes: pixel.length,
    });
    return route.fulfill({ status: 200, headers: cors, body: "{}" });
  });
  await admin.goto(web + "/admin/products/new");
  await admin.getByLabel(/^Product name/).fill("Meridian Review Watch");
  await admin.getByLabel(/^SKU/).fill("E2E-001");
  await admin
    .getByLabel("Short description", { exact: true })
    .fill("Synthetic watch for local testing.");
  await admin.getByLabel(/^Price in PKR/).fill("34500.25");
  await admin.getByRole("combobox", { name: /^Brand/ }).selectOption({ label: "Review Brand" });
  await admin.getByRole("checkbox", { name: "Mechanical", exact: true }).check();
  await admin
    .getByLabel("Upload an image", { exact: true })
    .setInputFiles({ name: "fixture.png", mimeType: "image/png", buffer: pixel });
  await admin.getByLabel("Alt text for image 1", { exact: true }).fill("Synthetic watch image");
  await admin.getByRole("combobox", { name: "Publication status" }).selectOption("active");
  await admin.getByRole("button", { name: "Save product", exact: true }).click();
  await admin.waitForURL("**/edit");
  const product = await Product.findOne({ sku: "E2E-001" }).lean();
  assert.equal(product.status, "active");
  assert.equal(product.pricePaisa, 3450025);
  await admin.getByRole("link", { name: "View inventory" }).click();
  await admin.getByLabel("Verified physical units").fill("10");
  await admin.getByLabel("Reason").fill("Counted synthetic opening stock");
  await admin.getByRole("button", { name: "Confirm opening balance" }).click();
  await admin.getByText("Inventory saved and movement recorded.").waitFor();
  assert.equal((await Product.findById(product._id).lean()).inventory.physicalStock, 10);
  await admin.getByLabel("Adjustment amount (positive or negative)").fill("5");
  await admin.getByLabel("Reason").fill("Synthetic restock");
  await admin.getByRole("button", { name: "Apply adjustment" }).click();
  await admin.getByText("Inventory saved and movement recorded.").waitFor();
  assert.equal((await Product.findById(product._id).lean()).inventory.physicalStock, 15);
  assert.equal(await InventoryMovement.countDocuments({ productId: product._id }), 2);
  const brand = await Brand.findOne({ name: "Review Brand" }).lean();
  const category = await Category.findOne({ name: "Mechanical" }).lean();
  for (const [name, sku, movement] of [["Compare Quartz", "E2E-002", "Quartz"], ["Compare Automatic", "E2E-003", "Automatic"], ["Compare Limit", "E2E-004", "Manual"]]) {
    await Product.create({ name, slug: sku.toLowerCase(), sku, pricePaisa: 2000000, currency: "PKR",
      brandId: brand._id, categoryIds: [category._id], status: "active", shortDescription: "Synthetic comparison fixture",
      images: [], specifications: [{ name: "Movement", value: movement }],
      inventory: { trackQuantity: true, physicalStock: 4, reservedStock: 0, revision: 1, reconciledAt: new Date() } });
  }
  stage = "Phase 8 discovery and comparison";
  const skuSearch = await (await fetch(apiBase + "/products?q=E2E-001")).json();
  assert.equal(skuSearch.data[0].slug, "meridian-review-watch");
  const categorySearch = await (await fetch(apiBase + "/products?q=Mechanical")).json();
  assert(categorySearch.data.length >= 3);
  const specialSearch = await (await fetch(apiBase + "/products?q=!!!")).json();
  assert.equal(specialSearch.data.length, 0);
  const combined = await (await fetch(apiBase + "/products?q=Compare&brand=review-brand&category=mechanical&sort=price-asc&page=1&pageSize=1")).json();
  assert.equal(combined.meta.totalItems, 3);
  const checked = await fetch(apiBase + "/products/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ products: [
    { id: product._id.toString(), slug: product.slug },
    { id: "000000000000000000000001", slug: "missing-watch" },
  ] }) });
  assert.equal(checked.status, 200);
  const verification = (await checked.json()).data;
  assert.equal(verification[0].quantityLimit, 15);
  assert.equal(verification[1].state, "missing");
  const compareBrowser = await context(390, "reduce");
  const comparePage = await compareBrowser.newPage();
  await comparePage.goto(web + "/catalog");
  await comparePage.getByRole("button", { name: "Compare watch" }).first().focus();
  await comparePage.keyboard.press("Enter");
  for (let index = 0; index < 2; index++) await comparePage.getByRole("button", { name: "Compare watch" }).first().click();
  await comparePage.getByRole("button", { name: "Compare watch" }).first().click();
  await comparePage.getByText("Compare up to three watches. Remove one first.").waitFor();
  let comparisonReads = 0;
  await comparePage.route("**/api/compare", async (route) => {
    comparisonReads++;
    if (comparisonReads === 1) await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
    else await route.continue();
  });
  await comparePage.getByRole("link", { name: "View comparison (3)" }).first().click();
  await comparePage.getByRole("heading", { name: "Compare watches" }).waitFor();
  await comparePage.getByRole("button", { name: "Try again" }).click();
  await comparePage.locator("table thead th").first().waitFor();
  await comparePage.unroute("**/api/compare");
  assert.equal(await comparePage.locator("table thead th").count(), 4);
  assert(await comparePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await Product.updateOne({ sku: "E2E-002" }, { $set: { pricePaisa: 2100000 } });
  await comparePage.reload();
  await comparePage.getByText(/21,000/).waitFor();
  await Product.updateOne({ sku: "E2E-003" }, { $set: { status: "archived" } });
  await comparePage.reload();
  await comparePage.getByText("No longer published").waitFor();
  await comparePage.getByRole("button", { name: "Remove", exact: true }).first().click();
  await comparePage.getByRole("button", { name: "Clear comparison" }).click();
  await comparePage.getByText("No watches selected").waitFor();
  await compareBrowser.close();
  console.log("Phase 8 SKU/category search, combined filters, cart batch and mobile comparison passed.");
  stage = "Phase 8 reconciliation, inventory paging and reporting";
  const discrepancyProduct = await Product.create({ name: "Synthetic discrepancy", slug: "synthetic-discrepancy", sku: "E2E-DIFF",
    pricePaisa: 100000, currency: "PKR", brandId: brand._id, categoryIds: [category._id], status: "draft",
    images: [], specifications: [], inventory: { trackQuantity: true, physicalStock: 5, reservedStock: 2, revision: 1, reconciledAt: new Date() } });
  const legacyReference = `SV-${randomBytes(16).toString("hex").toUpperCase()}`;
  await OrderRequest.create({ reference: legacyReference, idempotencyKey: randomUUID(), requestHash: randomBytes(32).toString("hex"),
    customer: { fullName: "Synthetic legacy customer", email: "legacy@example.test", phone: "03000000000" },
    delivery: { addressLine1: "Synthetic address", city: "Karachi", country: "Pakistan" },
    status: "new", currency: "PKR", items: [{ productId: product._id, name: product.name, sku: product.sku, pricePaisa: 100000, quantity: 1 }],
    subtotalPaisa: 100000, totalPaisa: 100000 });
  const bulk = Array.from({ length: 60 }, (_, index) => ({ name: `Bulk watch ${String(index).padStart(3, "0")}`,
    slug: `bulk-watch-${index}`, sku: `BULK-${index}`, pricePaisa: 200000, currency: "PKR", brandId: brand._id,
    categoryIds: [category._id], status: "draft", images: [], specifications: [],
    inventory: { trackQuantity: true, physicalStock: index + 1, reservedStock: 0, revision: 1, reconciledAt: new Date() } }));
  await Product.insertMany(bulk);
  const staffCookies = (await staff.cookies()).map(({ name, value }) => `${name}=${value}`).join("; ");
  const staffGet = async (path) => { const response = await fetch(apiBase + "/admin/" + path, { headers: { Cookie: staffCookies } }); assert.equal(response.status, 200, path); return response.json(); };
  const listingStart = performance.now();
  const inventoryPage = await staffGet("inventory?q=Bulk&sort=available-desc&page=2&pageSize=20");
  const listingMs = Math.round(performance.now() - listingStart);
  assert.equal(inventoryPage.meta.totalItems, 60);
  assert.equal(inventoryPage.data.length, 20);
  assert.equal(inventoryPage.data[0].availableStock, 40);
  const summary = await staffGet("inventory/summary");
  assert.equal(summary.data.totalSkus, 65);
  const beforeDiscrepancy = (await Product.findById(discrepancyProduct._id).lean()).inventory.reservedStock;
  const reconciliation = await staffGet("reconciliation");
  assert.equal(reconciliation.data.discrepancies.count, 1);
  assert.equal(reconciliation.data.discrepancies.products[0].difference, 2);
  assert.equal(reconciliation.data.legacyCommitments.count, 1);
  assert.equal((await Product.findById(discrepancyProduct._id).lean()).inventory.reservedStock, beforeDiscrepancy);
  assert.equal((await fetch(apiBase + "/admin/reconciliation")).status, 401);
  const report = await staffGet("reporting");
  assert.equal(report.data.accepted, 1);
  assert.equal(report.data.acceptedMerchandisePaisa, 100000);
  assert.equal(report.data.unknownDeliveryCount, 1);
  const emptyReport = await staffGet("reporting?from=2020-01-01&to=2020-01-02");
  assert.equal(emptyReport.data.accepted, 0);
  await admin.goto(web + "/admin/reconciliation");
  await admin.getByRole("heading", { name: "Reconciliation" }).waitFor();
  await admin.getByRole("link", { name: /E2E-DIFF/ }).waitFor();
  await admin.goto(web + "/admin/reporting");
  await admin.getByRole("heading", { name: "Operational report" }).waitFor();
  await admin.goto(web + "/admin");
  await admin.getByRole("link", { name: /Reserved balance discrepancies/ }).click();
  await admin.waitForURL("**/admin/reconciliation");
  await admin.goto(web + "/admin");
  await admin.getByRole("link", { name: /New requests/ }).click();
  await admin.waitForURL("**/admin/orders?status=new&sort=oldest");
  console.log(`Phase 8 inventory paging (60 matching SKUs, page 2: ${listingMs} ms local), reconciliation, authorization and reports passed.`);
  await admin.setViewportSize({ width: 390, height: 940 });
  await admin.emulateMedia({ reducedMotion: "reduce" });
  await admin.goto(web + "/admin/inventory");
  await admin.getByRole("heading", { name: "Inventory", exact: true }).waitFor();
  assert(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await admin.getByLabel("Status").focus();
  await admin.keyboard.press("Home");
  await admin.keyboard.press("ArrowDown");
  await admin.keyboard.press("ArrowDown");
  assert.equal(await admin.getByLabel("Status").inputValue(), "in-stock");
  await admin.getByRole("button", { name: "Apply" }).focus();
  await admin.keyboard.press("Enter");
  try {
    await admin.getByRole("link", { name: "View / adjust" }).first().waitFor();
  } catch (error) {
    console.error(
      "Inventory filter:",
      admin.url(),
      (await admin.locator("main").innerText()).slice(0, 800),
    );
    throw error;
  }
  await admin.setViewportSize({ width: 1440, height: 940 });
  console.log("Staff taxonomy, signed upload fixture, image verification and publishing passed.");

  const reservedReferences = [];
  for (const width of [1440, 390]) {
    stage = `Shopper and order processing at ${width}px`;
    const shopper = await context(width, width === 390 ? "reduce" : "no-preference");
    const page = await shopper.newPage();
    page.setDefaultTimeout(11000);
    await page.goto(web);
    await page.getByRole("link", { name: "Browse watches", exact: true }).click();
    await page.waitForURL((url) => url.pathname === "/catalog");
    const search = page.getByRole("searchbox", { name: "Search watches", exact: true });
    await search.fill("Meridian");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.getByRole("link", { name: /Meridian Review Watch/ }).click();
    await page.getByRole("heading", { name: "Meridian Review Watch", exact: true }).waitFor();
    await page
      .getByRole("button", { name: width === 390 ? "Show static preview" : "Explore 3D preview" })
      .click();
    if (width === 390) assert.equal(await page.getByRole("slider").count(), 0);
    else {
      const rotation = page.getByRole("slider");
      await rotation.press("ArrowRight");
      assert.equal(await rotation.inputValue(), "5");
    }
    await page.getByRole("button", { name: "Hide preview" }).click();
    await page.getByRole("button", { name: "Add to cart" }).click();
    await page
      .getByRole("dialog", { name: "Your cart" })
      .getByRole("link", { name: "View cart" })
      .click();
    await page.getByRole("link", { name: "Continue to checkout" }).click();
    const button = page.getByRole("button", { name: "Submit order request" });
    await button.click();
    await page.getByText("Check the highlighted details.", { exact: true }).waitFor();
    for (const [label, value] of [
      ["Full name", "Sample Shopper"],
      ["Email address", "review-shopper@example.test"],
      ["Phone number", "+92 300 555 0102"],
      ["Street address", "123 Example Lane"],
      ["City", "Karachi"],
    ]) {
      await page.getByLabel(new RegExp("^" + label)).fill(value);
    }
    assert.equal(await page.locator("[autocomplete^=cc-]").count(), 0);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    let submissions = 0;
    await page.route("**/api/orders", async (route) => {
      submissions++;
      if (submissions === 1) {
        const response = await route.fetch();
        assert.equal(response.status(), 201);
        await route.abort("failed");
      } else await route.continue();
    });
    const before = await OrderRequest.countDocuments();
    await button.click();
    await page.getByText(/Try again with the same details/).waitFor();
    await button.click();
    await page.waitForURL("**/order-confirmation/SV-*");
    await page.getByRole("heading", { name: "Order request received" }).waitFor();
    const reference = page.url().split("/").at(-1);
    assert.equal(await OrderRequest.countDocuments(), before + 1);
    const receipt = (await (await fetch(apiBase + "/orders/confirmation/" + reference)).json())
      .data;
    assert.equal(receipt.subtotalPaisa, 3450025);
    assert.equal(receipt.deliveryFeePaisa, 25000);
    assert.equal(receipt.totalPaisa, 3475025);
    assert.equal(receipt.reservationManaged, true);
    reservedReferences.push(reference);
    assert.equal(
      (await Product.findById(product._id).lean()).inventory.reservedStock,
      reservedReferences.length,
    );
    assert(!Object.hasOwn(receipt, "customer"));
    assert.equal(await page.getByText("review-shopper@example.test").count(), 0);
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem("sevenco.cart.v1")).length),
      0,
    );

    await admin.goto(web + "/admin/orders?q=" + reference);
    await admin.getByRole("link", { name: reference, exact: true }).click();
    await admin.getByText("review-shopper@example.test", { exact: true }).waitFor();
    await admin.getByLabel("Staff note", { exact: true }).fill("Synthetic order reviewed.");
    await admin.getByRole("button", { name: "Save note" }).click();
    await admin.getByText("Synthetic order reviewed.", { exact: true }).waitFor();
    await admin.getByRole("button", { name: "Change status" }).click();
    const status = admin.getByRole("dialog", { name: "Confirm status change" });
    await status.getByRole("combobox", { name: "Next status" }).selectOption("reviewed");
    await status.getByRole("button", { name: "Confirm change" }).click();
    await admin.getByText("New \u2192 Reviewed", { exact: true }).waitFor();
    assert.equal((await OrderRequest.findOne({ reference }).lean()).status, "reviewed");
    await admin.getByRole("button", { name: "Change status" }).click();
    const confirm = admin.getByRole("dialog", { name: "Confirm status change" });
    await confirm.getByRole("combobox", { name: "Next status" }).selectOption("confirmed");
    await confirm.getByRole("button", { name: "Confirm change" }).click();
    await admin.getByText("Reviewed \u2192 Confirmed", { exact: true }).waitFor();
    assert.equal(
      (await Product.findById(product._id).lean()).inventory.reservedStock,
      reservedReferences.length,
    );
    assert.equal(
      (await page.request.get(web + "/admin/orders")).url().includes("/admin/login"),
      true,
    );
    await shopper.close();
    console.log(
      width + "px storefront, anonymous checkout, lost-response retry and staff processing passed.",
    );
  }

  stage = "Delivery settings and stale shopper quote";
  const staleShopper = await context(390, "reduce");
  const stalePage = await staleShopper.newPage();
  stalePage.setDefaultTimeout(11000);
  await stalePage.goto(web + "/catalog");
  await stalePage.getByRole("link", { name: /Meridian Review Watch/ }).click();
  await stalePage.getByRole("button", { name: "Add to cart" }).click();
  await stalePage
    .getByRole("dialog", { name: "Your cart" })
    .getByRole("link", { name: "View cart" })
    .click();
  await stalePage.getByRole("link", { name: "Continue to checkout" }).click();
  await stalePage.getByText("PKR 250", { exact: true }).first().waitFor();
  for (const [label, value] of [
    ["Full name", "Stale Shopper"],
    ["Email address", "stale@example.test"],
    ["Phone number", "+92 300 555 0199"],
    ["Street address", "456 Example Lane"],
    ["City", "Lahore"],
  ]) {
    await stalePage.getByLabel(new RegExp("^" + label)).fill(value);
  }
  await admin.goto(web + "/admin/settings/delivery");
  await admin.getByLabel("Delivery fee (PKR)").fill("300.00");
  await admin.getByLabel("Change reason").fill("Synthetic delivery browser test");
  await admin.getByRole("button", { name: "Save delivery fee" }).click();
  await admin.getByText("Delivery pricing saved.", { exact: false }).waitFor();
  const staleCount = await OrderRequest.countDocuments();
  await stalePage.getByRole("button", { name: "Submit order request" }).click();
  await stalePage.getByRole("button", { name: "Accept updated delivery charge" }).waitFor();
  assert.equal(await OrderRequest.countDocuments(), staleCount);
  await stalePage.getByRole("button", { name: "Accept updated delivery charge" }).click();
  await stalePage.getByRole("button", { name: "Submit order request" }).click();
  await stalePage.waitForURL("**/order-confirmation/SV-*");
  const staleReference = stalePage.url().split("/").at(-1);
  const staleReceipt = (
    await (await fetch(apiBase + "/orders/confirmation/" + staleReference)).json()
  ).data;
  assert.equal(staleReceipt.deliveryFeePaisa, 30000);
  assert.equal(staleReceipt.totalPaisa, 3480025);
  reservedReferences.push(staleReference);
  await admin.goto(web + "/admin/orders?q=" + staleReference);
  await admin.getByRole("link", { name: staleReference, exact: true }).click();
  await admin.getByText("Accepted order total").waitFor();
  await staleShopper.close();
  console.log(
    "Mobile stale delivery quote, explicit acknowledgement, settings update and admin pricing passed.",
  );

  stage = "Reservation review and cancellation";
  await admin.goto(web + "/admin/products?q=E2E-001");
  await admin.getByRole("button", { name: "Archive", exact: true }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Confirm archive" }).click();
  await admin.getByText("Release allocated stock before archiving this product.").waitFor();
  for (const reference of reservedReferences) {
    await admin.goto(web + "/admin/orders?q=" + reference);
    await admin.getByRole("link", { name: reference, exact: true }).click();
    await admin.getByRole("heading", { name: "Stock allocation" }).waitFor();
    await admin.getByText("Active reservations remain allocated", { exact: false }).waitFor();
    await admin.getByRole("button", { name: "Change status" }).click();
    const dialog = admin.getByRole("dialog", { name: "Confirm status change" });
    await dialog.getByRole("combobox", { name: "Next status" }).selectOption("cancelled");
    await dialog
      .getByLabel("Cancellation reason (required)")
      .fill("Synthetic customer cancellation");
    await dialog.getByRole("button", { name: "Confirm change" }).click();
    await admin.getByText("Reservations were released on cancellation.").waitFor();
  }
  assert.equal((await Product.findById(product._id).lean()).inventory.reservedStock, 0);
  assert.equal((await Product.findById(product._id).lean()).inventory.physicalStock, 15);
  assert.equal(
    await InventoryReservation.countDocuments({ productId: product._id, status: "released" }),
    reservedReferences.length,
  );
  await admin.goto(web + `/admin/inventory/${product._id}`);
  await admin.getByRole("heading", { name: "Order allocations" }).waitFor();
  console.log("Reservation review, cancellation release and archive guard passed.");

  stage = "Final unit browser contention";
  const raceBrand = await Brand.findOne({ name: "Review Brand" }).lean();
  const raceCategory = await Category.findOne({ name: "Mechanical" }).lean();
  const lastWatch = await Product.create({
    name: "Final Unit Watch",
    slug: "final-unit-watch",
    sku: "E2E-LAST",
    pricePaisa: 125000,
    currency: "PKR",
    brandId: raceBrand._id,
    categoryIds: [raceCategory._id],
    status: "active",
    shortDescription: "Synthetic final unit",
    images: [],
    specifications: [],
    inventory: {
      quantity: 1,
      trackQuantity: true,
      physicalStock: 1,
      reservedStock: 0,
      revision: 1,
      reconciledAt: new Date(),
    },
  });
  async function prepareFinalUnit(width, shopperName) {
    const session = await context(width, width === 390 ? "reduce" : "no-preference");
    const page = await session.newPage();
    page.setDefaultTimeout(11000);
    await page.goto(web + "/products/final-unit-watch");
    await page.getByRole("button", { name: "Add to cart" }).click();
    await page
      .getByRole("dialog", { name: "Your cart" })
      .getByRole("link", { name: "View cart" })
      .click();
    await page.getByRole("link", { name: "Continue to checkout" }).click();
    for (const [label, value] of [
      ["Full name", shopperName],
      ["Email address", `${shopperName.toLowerCase().replaceAll(" ", "-")}@example.test`],
      ["Phone number", "+92 300 555 0188"],
      ["Street address", "789 Example Lane"],
      ["City", "Islamabad"],
    ])
      await page.getByLabel(new RegExp("^" + label)).fill(value);
    await page.getByText("Order total", { exact: true }).waitFor();
    return { session, page };
  }
  const contenders = await Promise.all([
    prepareFinalUnit(390, "Final Shopper One"),
    prepareFinalUnit(1440, "Final Shopper Two"),
  ]);
  await Promise.all(
    contenders.map(({ page }) =>
      page.getByRole("button", { name: "Submit order request" }).click(),
    ),
  );
  await Promise.all(
    contenders.map(async ({ page }) => {
      await page.waitForFunction(
        () =>
          location.pathname.startsWith("/order-confirmation/") ||
          document.body.innerText.includes("no longer available"),
      );
    }),
  );
  assert.equal(await OrderRequest.countDocuments({ "items.productId": lastWatch._id }), 1);
  assert.equal(await InventoryReservation.countDocuments({ productId: lastWatch._id }), 1);
  assert.equal((await Product.findById(lastWatch._id).lean()).inventory.reservedStock, 1);
  const finalPublic = (await (await fetch(apiBase + "/products/final-unit-watch")).json()).data;
  assert.equal(finalPublic.available, false);
  assert(!Object.hasOwn(finalPublic, "reservedStock"));
  for (const contender of contenders) await contender.session.close();
  console.log("Two browser sessions contended for the final unit; one reservation committed.");

  stage = "Managed shipment browser lifecycle";
  const shipmentOrder = await OrderRequest.findOne({ "items.productId": lastWatch._id }).lean();
  await admin.goto(web + "/admin/orders?q=" + shipmentOrder.reference);
  await admin.getByRole("link", { name: shipmentOrder.reference, exact: true }).click();
  for (const nextStatus of ["reviewed", "confirmed"]) {
    await admin.getByRole("button", { name: "Change status" }).click();
    const dialog = admin.getByRole("dialog", { name: "Confirm status change" });
    await dialog.getByRole("combobox", { name: "Next status" }).selectOption(nextStatus);
    await dialog.getByRole("button", { name: "Confirm change" }).click();
    await admin.getByText(nextStatus === "reviewed" ? "New \u2192 Reviewed" : "Reviewed \u2192 Confirmed", { exact: true }).waitFor();
  }
  await admin.getByRole("link", { name: "Prepare shipment" }).click();
  await admin.getByLabel("Delivery method").selectOption("manual");
  await admin.getByLabel("Manual delivery details").fill("Synthetic staff delivery handoff");
  await admin.getByRole("button", { name: "Prepare shipment" }).click();
  await admin.waitForURL("**/admin/shipments/*");
  await admin.getByRole("heading", { name: `Shipment for ${shipmentOrder.reference}` }).waitFor();
  admin.once("dialog", (dialog) => dialog.accept());
  await admin.getByRole("button", { name: "Save status" }).click();
  await admin.getByText("Status: dispatched", { exact: false }).waitFor();
  assert.equal((await Product.findById(lastWatch._id).lean()).inventory.physicalStock, 0);
  assert.equal((await Product.findById(lastWatch._id).lean()).inventory.reservedStock, 0);
  const trackingShopper = await context(390, "reduce");
  const trackingPage = await trackingShopper.newPage();
  await trackingPage.goto(web + "/track-order");
  await trackingPage.getByLabel("Private order reference").fill(shipmentOrder.reference);
  await trackingPage.getByLabel("Private order reference").press("Enter");
  await trackingPage.getByRole("heading", { name: "Order progress" }).waitFor();
  await trackingPage.getByText("dispatched", { exact: true }).first().waitFor();
  assert.equal(await trackingPage.getByText("final-shopper", { exact: false }).count(), 0);
  assert(await trackingPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await admin.getByLabel("Next status").selectOption("delivered");
  await admin.getByRole("button", { name: "Save status" }).click();
  await admin.getByText("Status: delivered", { exact: false }).waitFor();
  await trackingPage.reload();
  await trackingPage.getByText("delivered", { exact: true }).first().waitFor();
  assert.equal((await OrderRequest.findById(shipmentOrder._id).lean()).status, "fulfilled");
  assert.equal((await Product.findById(lastWatch._id).lean()).inventory.physicalStock, 0);
  await trackingShopper.close();
  console.log("Managed shipment preparation, dispatch, private tracking and delivery passed at mobile width.");

  stage = "Archive and sign-out";
  await admin.goto(web + "/admin/products?q=E2E-001");
  await admin.getByRole("button", { name: "Archive", exact: true }).click();
  await admin.getByRole("dialog", { name: "Archive Meridian Review Watch?" }).waitFor();
  await admin.getByRole("dialog").getByRole("button", { name: "Confirm archive" }).click();
  await admin
    .getByRole("list", { name: "Products" })
    .getByText("Archived", { exact: true })
    .filter({ visible: true })
    .waitFor();
  assert.equal((await fetch(apiBase + "/products/meridian-review-watch")).status, 404);
  const secondTab = await staff.newPage();
  await secondTab.goto(web + "/admin");
  await secondTab.getByRole("heading", { name: "Staff workspace" }).waitFor();
  await admin.bringToFront();
  let loginNavigations = 0;
  admin.on("request", (request) => {
    if (request.isNavigationRequest() && new URL(request.url()).pathname === "/admin/login") {
      loginNavigations++;
    }
  });
  await admin.getByRole("button", { name: "Sign out" }).click();
  await admin.waitForURL("**/admin/login?next=*");
  await secondTab.waitForURL("**/admin/login?next=*");
  assert.equal(loginNavigations, 1);
  assert.equal((await staff.request.get(web + "/api/admin/auth/session")).status(), 401);
  console.log("Product archive and staff session revocation passed.");
} catch (error) {
  console.error("Failed during " + stage);
  throw error;
} finally {
  globalThis.fetch = fetchReal;
  await browser?.close();
  next?.kill();
  api?.close();
  await mongoose.disconnect();
  mongo.kill();
}
