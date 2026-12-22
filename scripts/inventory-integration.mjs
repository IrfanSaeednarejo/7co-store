import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";

const binary = process.env.SEVENCO_MONGOD;
if (!binary) throw new Error("Set SEVENCO_MONGOD to a local mongod executable.");
async function port() {
  const server = createServer();
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const value = server.address().port;
  await new Promise((ok) => server.close(ok));
  return value;
}
async function retry(operation) {
  let last;
  for (let i = 0; i < 50; i++) {
    try {
      return await operation();
    } catch (error) {
      last = error;
      await delay(200);
    }
  }
  throw last;
}
const mongoPort = await port();
const directory = await mkdtemp(join(tmpdir(), "sevenco-inventory-test-"));
const mongo = spawn(
  binary,
  [
    "--bind_ip",
    "127.0.0.1",
    "--port",
    String(mongoPort),
    "--replSet",
    "inventory_test",
    "--dbpath",
    directory,
    "--logpath",
    join(directory, "mongo.log"),
  ],
  { stdio: "ignore", windowsHide: true },
);
const origin = "http://localhost:3000";
const uri = `mongodb://127.0.0.1:${mongoPort}/sevenco_inventory_test?replicaSet=inventory_test`;
let api;
try {
  const bootstrap = await retry(async () => {
    const client = new mongoose.mongo.MongoClient(
      `mongodb://127.0.0.1:${mongoPort}/?directConnection=true`,
      { serverSelectionTimeoutMS: 300 },
    );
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
      replSetInitiate: {
        _id: "inventory_test",
        members: [{ _id: 0, host: `127.0.0.1:${mongoPort}` }],
      },
    });
  } finally {
    await bootstrap.close();
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 18000 });
  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGODB_URI: uri,
    CLIENT_ORIGIN: origin,
    ADMIN_SESSION_SECRET: randomBytes(48).toString("hex"),
    LOG_LEVEL: "silent",
  });
  const { app } = await import("../server/dist/app.js");
  const { Product, Category, Brand } = await import("../server/dist/models/catalog.js");
  const { InventoryMovement } = await import("../server/dist/models/inventory-movement.js");
  const { AdminUser, AdminSession, AdminLoginAttempt } =
    await import("../server/dist/models/admin.js");
  const { OrderRequest } = await import("../server/dist/models/order-request.js");
  const { hashPassword } = await import("../server/dist/auth/password.js");
  await Promise.all(
    [
      Product,
      Category,
      Brand,
      InventoryMovement,
      AdminUser,
      AdminSession,
      AdminLoginAttempt,
      OrderRequest,
    ].map((m) => m.init()),
  );
  const brand = await Brand.create({
    name: "Synthetic Brand",
    slug: "synthetic-brand",
    status: "active",
  });
  const category = await Category.create({
    name: "Synthetic Category",
    slug: "synthetic-category",
    status: "active",
  });
  const makeProduct = (sku) =>
    Product.create({
      name: `Synthetic ${sku}`,
      slug: sku.toLowerCase(),
      sku,
      pricePaisa: 10000,
      currency: "PKR",
      brandId: brand._id,
      categoryIds: [category._id],
      status: "active",
      shortDescription: "Synthetic test item",
      images: [],
      specifications: [],
      inventory: { quantity: 999, trackQuantity: false },
    });
  const product = await makeProduct("INV-A");
  const legacyOrder = await OrderRequest.create({
    reference: `SV-${randomBytes(16).toString("hex").toUpperCase()}`,
    idempotencyKey: randomUUID(),
    requestHash: "synthetic",
    customer: { fullName: "Test", email: "test@example.test", phone: "1234567890" },
    delivery: { addressLine1: "Test", city: "Test", country: "Pakistan" },
    items: [
      {
        productId: product._id,
        name: product.name,
        sku: product.sku,
        pricePaisa: 10000,
        quantity: 1,
      },
    ],
    subtotalPaisa: 10000,
    totalPaisa: 10000,
    currency: "PKR",
  });
  const password = randomBytes(24).toString("base64url");
  await AdminUser.create({
    email: "inventory@example.test",
    displayName: "Inventory Tester",
    passwordHash: await hashPassword(password),
  });
  api = await new Promise((ok) => {
    const server = app.listen(0, "127.0.0.1", () => ok(server));
  });
  const base = `http://127.0.0.1:${api.address().port}/api/v1`;
  const request = async (path, options = {}) => fetch(base + path, options);
  const unauth = await request(`/admin/inventory/${product.id}/opening`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(unauth.status, 401);
  const login = await request("/admin/auth/login", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "inventory@example.test", password }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const csrf = (await login.json()).data.csrfToken;
  const post = async (path, body) => {
    const response = await request(path, {
      method: "POST",
      headers: {
        Origin: origin,
        Cookie: cookie,
        "X-CSRF-Token": csrf,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  };
  const path = `/admin/inventory/${product.id}`;
  const before = await request(`/products/${product.slug}`);
  assert.equal((await before.json()).data.available, false, "legacy product is unavailable");
  const opening = {
    mutationId: randomUUID(),
    revision: 0,
    physicalStock: 10,
    reason: "Counted synthetic stock",
  };
  const opened = await post(path + "/opening", opening);
  assert.equal(opened.status, 200, JSON.stringify(opened.body));
  assert.equal(opened.body.data.inventory.availableStock, 10);
  assert.equal(
    (await post(path + "/opening", opening)).body.data.movement.id,
    opened.body.data.movement.id,
  );
  assert.equal((await post(path + "/opening", { ...opening, physicalStock: 11 })).status, 409);
  const restock = await post(path + "/adjustments", {
    mutationId: randomUUID(),
    revision: 1,
    delta: 5,
    type: "restock",
    reason: "Synthetic restock",
  });
  assert.equal(restock.body.data.inventory.physicalStock, 15);
  // Reserved stock is a fixture only; Phase 6 will own allocation creation.
  await Product.updateOne({ _id: product._id }, { $set: { "inventory.reservedStock": 3 } });
  const reduction = {
    mutationId: randomUUID(),
    revision: 2,
    delta: -5,
    type: "manual-correction",
    reason: "Synthetic count correction",
  };
  const reduced = await post(path + "/adjustments", reduction);
  assert.equal(reduced.body.data.inventory.physicalStock, 10);
  assert.equal(reduced.body.data.inventory.availableStock, 7);
  assert.equal(
    (
      await post(path + "/adjustments", {
        ...reduction,
        mutationId: randomUUID(),
        revision: 3,
        delta: -8,
      })
    ).status,
    422,
  );
  assert.equal(
    (await post(path + "/adjustments", reduction)).body.data.movement.id,
    reduced.body.data.movement.id,
  );
  assert.equal((await post(path + "/adjustments", { ...reduction, delta: -4 })).status, 409);
  const edit = await request(`/admin/products/${product.id}`, {
    method: "PATCH",
    headers: {
      Origin: origin,
      Cookie: cookie,
      "X-CSRF-Token": csrf,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ revision: 1, inventory: { quantity: 100 } }),
  });
  assert.equal(edit.status, 422);
  const sameRevision = 3;
  const competing = await Promise.all(
    [2, 3].map((n) =>
      post(path + "/adjustments", {
        mutationId: randomUUID(),
        revision: sameRevision,
        delta: n,
        type: "restock",
        reason: "Concurrent synthetic restock",
      }),
    ),
  );
  assert.equal(competing.filter((result) => result.status === 200).length, 1);
  const countBeforeFailure = await InventoryMovement.countDocuments({ productId: product._id });
  const physicalBeforeFailure = (await Product.findById(product._id).lean()).inventory
    .physicalStock;
  const originalCreate = InventoryMovement.create;
  InventoryMovement.create = async () => {
    throw new Error("Synthetic movement failure");
  };
  try {
    const failed = await post(path + "/adjustments", {
      mutationId: randomUUID(),
      revision: 4,
      delta: 1,
      type: "restock",
      reason: "Should roll back",
    });
    assert.equal(failed.status, 503);
  } finally {
    InventoryMovement.create = originalCreate;
  }
  assert.equal(
    (await Product.findById(product._id).lean()).inventory.physicalStock,
    physicalBeforeFailure,
  );
  assert.equal(
    await InventoryMovement.countDocuments({ productId: product._id }),
    countBeforeFailure,
  );
  await assert.rejects(
    InventoryMovement.updateOne({ productId: product._id }, { $set: { reason: "tampered" } }),
    /append-only/,
  );
  const summary = await request("/admin/inventory/summary", { headers: { Cookie: cookie } });
  assert.equal(summary.status, 200);
  const out = await makeProduct("INV-ZERO");
  const outOpening = await post(`/admin/inventory/${out.id}/opening`, {
    mutationId: randomUUID(),
    revision: 0,
    physicalStock: 0,
    reason: "Counted zero synthetic units",
  });
  assert.equal(outOpening.status, 200);
  const zeroPublic = await request(`/products/${out.slug}`);
  assert.equal((await zeroPublic.json()).data.available, false);
  const outList = await request("/admin/inventory?status=out-of-stock&page=1&pageSize=20", {
    headers: { Cookie: cookie },
  });
  assert((await outList.json()).data.some((row) => row.id === out.id));
  const low = await makeProduct("INV-LOW");
  assert.equal(
    (
      await post(`/admin/inventory/${low.id}/opening`, {
        mutationId: randomUUID(),
        revision: 0,
        physicalStock: 3,
        reason: "Counted low synthetic stock",
      })
    ).status,
    200,
  );
  const lowList = await request("/admin/inventory?status=low-stock&page=1&pageSize=20", {
    headers: { Cookie: cookie },
  });
  assert((await lowList.json()).data.some((row) => row.id === low.id));
  const depleted = await post(`/admin/inventory/${low.id}/adjustments`, {
    mutationId: randomUUID(),
    revision: 1,
    delta: -3,
    type: "manual-correction",
    reason: "Counted zero remaining units",
  });
  assert.equal(depleted.status, 200);
  const depletedPublic = await request(`/products/${low.slug}`);
  assert.equal((await depletedPublic.json()).data.available, false);
  const awaiting = await makeProduct("INV-LEGACY");
  const awaitingList = await request(
    "/admin/inventory?status=awaiting-reconciliation&page=1&pageSize=20",
    { headers: { Cookie: cookie } },
  );
  assert((await awaitingList.json()).data.some((row) => row.id === awaiting.id));
  const list = await request("/admin/inventory?status=in-stock&page=1&pageSize=20", {
    headers: { Cookie: cookie },
  });
  assert.equal(list.status, 200);
  const after = await request(`/products/${product.slug}`);
  assert.equal((await after.json()).data.quantityLimit, physicalBeforeFailure - 3);
  const historical = await OrderRequest.findById(legacyOrder._id).lean();
  assert.equal(historical.totalPaisa, 10000);
  assert.equal(historical.items[0].quantity, 1);
  assert.equal(
    await InventoryMovement.countDocuments({ relatedReference: legacyOrder.reference }),
    0,
  );
  const history = await request(path + "/history", { headers: { Cookie: cookie } });
  assert.equal((await history.json()).data.length, countBeforeFailure);
  console.log(
    "Inventory integration checks passed: opening, retry, conflict, stock invariants, concurrency, rollback, auth, editor bypass, storefront, legacy history.",
  );
} finally {
  if (api) await new Promise((ok) => api.close(ok));
  await mongoose.disconnect();
  mongo.kill();
  await delay(500);
  const target = resolve(directory);
  if (target.startsWith(resolve(tmpdir()) + "\\") || target.startsWith(resolve(tmpdir()) + "/"))
    await rm(target, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}
