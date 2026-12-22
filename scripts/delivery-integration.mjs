import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import mongoose from "mongoose";

const binary = process.env.SEVENCO_MONGOD;
if (!binary) throw new Error("Set SEVENCO_MONGOD to a local mongod executable.");
const freePort = async () => {
  const server = createServer();
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const value = server.address().port;
  await new Promise((ok) => server.close(ok));
  return value;
};
const retry = async (operation) => {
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
};
const port = await freePort();
const directory = await mkdtemp(join(tmpdir(), "sevenco-delivery-test-"));
const mongo = spawn(
  binary,
  [
    "--bind_ip",
    "127.0.0.1",
    "--port",
    String(port),
    "--replSet",
    "delivery_test",
    "--dbpath",
    directory,
    "--logpath",
    join(directory, "mongo.log"),
  ],
  { stdio: "ignore", windowsHide: true },
);
const origin = "http://localhost:3000";
const uri = `mongodb://127.0.0.1:${port}/sevenco_delivery_test?replicaSet=delivery_test`;
let api;
try {
  const bootstrap = await retry(async () => {
    const client = new mongoose.mongo.MongoClient(
      `mongodb://127.0.0.1:${port}/?directConnection=true`,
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
      replSetInitiate: { _id: "delivery_test", members: [{ _id: 0, host: `127.0.0.1:${port}` }] },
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
  const { InventoryReservation } = await import("../server/dist/models/inventory-reservation.js");
  const { AdminUser, AdminSession, AdminLoginAttempt } =
    await import("../server/dist/models/admin.js");
  const { OrderRequest } = await import("../server/dist/models/order-request.js");
  const { DeliveryPolicy, DeliveryPolicyChange } =
    await import("../server/dist/models/delivery-policy.js");
  const { hashPassword } = await import("../server/dist/auth/password.js");
  await Promise.all(
    [
      Product,
      Category,
      Brand,
      InventoryMovement,
      InventoryReservation,
      AdminUser,
      AdminSession,
      AdminLoginAttempt,
      OrderRequest,
      DeliveryPolicy,
      DeliveryPolicyChange,
    ].map((model) => model.init()),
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
  const makeProduct = (sku, pricePaisa) =>
    Product.create({
      name: `Synthetic ${sku}`,
      slug: sku.toLowerCase(),
      sku,
      pricePaisa,
      currency: "PKR",
      brandId: brand._id,
      categoryIds: [category._id],
      status: "active",
      shortDescription: "Synthetic item",
      images: [],
      specifications: [],
      inventory: {
        quantity: 10,
        trackQuantity: true,
        physicalStock: 10,
        reservedStock: 0,
        revision: 1,
        reconciledAt: new Date(),
      },
    });
  const first = await makeProduct("DEL-A", 900000);
  const second = await makeProduct("DEL-B", 10000);
  const password = randomBytes(24).toString("base64url");
  await AdminUser.create({
    email: "delivery@example.test",
    displayName: "Delivery Tester",
    passwordHash: await hashPassword(password),
  });
  api = await new Promise((ok) => {
    const server = app.listen(0, "127.0.0.1", () => ok(server));
  });
  const base = `http://127.0.0.1:${api.address().port}/api/v1`;
  const request = async (path, options = {}) => {
    const response = await fetch(base + path, options);
    return { status: response.status, body: await response.json(), headers: response.headers };
  };
  assert.equal((await request("/delivery-pricing")).status, 503);
  const withoutPolicy = await request("/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      idempotencyKey: randomUUID(),
      customer: {
        fullName: "Synthetic Shopper",
        email: "shopper@example.test",
        phone: "1234567890",
      },
      delivery: { addressLine1: "Synthetic Lane", city: "Karachi", country: "Pakistan" },
      items: [{ productId: first.id, quantity: 1, expectedPricePaisa: 900000 }],
      expectedDeliveryFeePaisa: 0,
      expectedDeliveryPolicyRevision: 1,
    }),
  });
  assert.equal(withoutPolicy.status, 503);
  assert.equal(await OrderRequest.countDocuments(), 0);
  assert.equal(
    (
      await request("/admin/delivery-policy", {
        method: "PATCH",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: "{}",
      })
    ).status,
    401,
  );
  const login = await request("/admin/auth/login", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "delivery@example.test", password }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const csrf = login.body.data.csrfToken;
  assert.equal(
    (
      await request("/admin/delivery-policy/initialize", {
        method: "POST",
        headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json" },
        body: JSON.stringify({ mutationId: randomUUID(), reason: "No CSRF" }),
      })
    ).status,
    403,
  );
  const change = (path, method, body, headers = {}) =>
    request(path, {
      method,
      headers: {
        Origin: origin,
        Cookie: cookie,
        "X-CSRF-Token": csrf,
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
    });
  const init = { mutationId: randomUUID(), reason: "Approve default synthetic fee" };
  assert.equal(
    (await change("/admin/delivery-policy/initialize", "POST", init)).body.data.deliveryFeePaisa,
    25000,
  );
  assert.equal((await change("/admin/delivery-policy/initialize", "POST", init)).status, 200);
  assert.equal(
    (await change("/admin/delivery-policy/initialize", "POST", { ...init, reason: "Different" }))
      .status,
    409,
  );
  assert.equal(await DeliveryPolicyChange.countDocuments(), 1);
  assert.equal((await request("/delivery-pricing")).body.data.revision, 1);
  const order = (
    items = [{ productId: first.id, quantity: 1, expectedPricePaisa: 900000 }],
    more = {},
  ) => ({
    idempotencyKey: randomUUID(),
    customer: { fullName: "Synthetic Shopper", email: "shopper@example.test", phone: "1234567890" },
    delivery: { addressLine1: "Synthetic Lane", city: "Karachi", country: "Pakistan" },
    items,
    expectedDeliveryFeePaisa: 25000,
    expectedDeliveryPolicyRevision: 1,
    ...more,
  });
  const submit = (body) =>
    request("/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const single = order();
  const accepted = await submit(single);
  assert.equal(accepted.status, 201, JSON.stringify(accepted.body));
  assert.equal(accepted.body.data.subtotalPaisa, 900000);
  assert.equal(accepted.body.data.deliveryFeePaisa, 25000);
  assert.equal(accepted.body.data.totalPaisa, 925000);
  const multi = await submit(
    order([
      { productId: first.id, quantity: 1, expectedPricePaisa: 900000 },
      { productId: second.id, quantity: 2, expectedPricePaisa: 10000 },
    ]),
  );
  assert.equal(multi.body.data.totalPaisa, 945000);
  assert.equal((await submit({ ...order(), totalPaisa: 0 })).status, 422);
  assert.equal((await submit({ ...order(), expectedDeliveryFeePaisa: -1 })).status, 422);
  assert.equal((await submit({ ...order(), expectedDeliveryFeePaisa: 0.5 })).status, 422);
  assert.equal((await submit({ ...order(), expectedDeliveryFeePaisa: "25000" })).status, 422);
  assert.equal(
    (await submit({ ...order(), expectedDeliveryFeePaisa: 0 })).body.error.code,
    "DELIVERY_PRICE_CHANGED",
  );
  assert.equal(
    (
      await submit({
        ...order(),
        delivery: { addressLine1: "Synthetic", city: "London", country: "UK" },
      })
    ).status,
    422,
  );
  const before = await OrderRequest.countDocuments();
  const update = {
    mutationId: randomUUID(),
    expectedRevision: 1,
    deliveryFeePaisa: 30000,
    reason: "Synthetic price change",
  };
  const changed = await change("/admin/delivery-policy", "PATCH", update);
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  assert.equal(changed.body.data.revision, 2);
  assert.equal((await change("/admin/delivery-policy", "PATCH", update)).status, 200);
  assert.equal(
    (await change("/admin/delivery-policy", "PATCH", { ...update, deliveryFeePaisa: 35000 }))
      .status,
    409,
  );
  assert.equal((await submit(order())).body.error.code, "DELIVERY_PRICE_CHANGED");
  assert.equal(await OrderRequest.countDocuments(), before);
  await Product.updateOne({ _id: first._id }, { $set: { pricePaisa: 910000 } });
  assert.equal((await submit(order())).body.error.code, "DELIVERY_PRICE_CHANGED");
  assert.equal(
    (
      await submit(
        order(undefined, { expectedDeliveryFeePaisa: 30000, expectedDeliveryPolicyRevision: 2 }),
      )
    ).body.error.code,
    "PRICE_CHANGED",
  );
  await Product.updateOne({ _id: first._id }, { $set: { pricePaisa: 900000 } });
  const recovered = await submit(single);
  assert.equal(recovered.status, 200);
  assert.equal(recovered.body.data.reference, accepted.body.data.reference);
  assert.equal(recovered.body.data.totalPaisa, 925000);
  assert.equal(
    (await submit({ ...single, customer: { ...single.customer, fullName: "Other" } })).status,
    409,
  );
  const receipt = await request(`/orders/confirmation/${accepted.body.data.reference}`);
  assert.equal(receipt.body.data.deliveryFeePaisa, 25000);
  assert.equal(receipt.body.data.totalPaisa, 925000);
  assert.equal(await InventoryMovement.countDocuments({ type: "reservation" }), 3);
  assert.equal(await InventoryReservation.countDocuments({ status: "active" }), 3);
  assert.equal((await Product.findById(first.id).lean()).inventory.physicalStock, 10);
  const fresh = await submit(
    order(undefined, { expectedDeliveryFeePaisa: 30000, expectedDeliveryPolicyRevision: 2 }),
  );
  assert.equal(fresh.status, 201, JSON.stringify(fresh.body));
  assert.equal(fresh.body.data.totalPaisa, 930000);
  await Product.updateOne({ _id: second._id }, { $set: { pricePaisa: Number.MAX_SAFE_INTEGER } });
  assert.equal(
    (
      await submit(
        order(
          [{ productId: second.id, quantity: 2, expectedPricePaisa: Number.MAX_SAFE_INTEGER }],
          { expectedDeliveryFeePaisa: 30000, expectedDeliveryPolicyRevision: 2 },
        ),
      )
    ).body.error.code,
    "ORDER_TOTAL_LIMIT",
  );
  await Product.updateOne({ _id: second._id }, { $set: { pricePaisa: 10000 } });
  const legacy = await OrderRequest.create({
    reference: `SV-${randomBytes(16).toString("hex").toUpperCase()}`,
    idempotencyKey: randomUUID(),
    requestHash: "synthetic",
    customer: single.customer,
    delivery: single.delivery,
    items: [
      { productId: first._id, name: first.name, sku: first.sku, pricePaisa: 900000, quantity: 1 },
    ],
    subtotalPaisa: 900000,
    totalPaisa: 900000,
    currency: "PKR",
  });
  assert.equal(
    (await request(`/orders/confirmation/${legacy.reference}`)).body.data.deliveryFeePaisa,
    null,
  );
  const legacyPayload = {
    idempotencyKey: randomUUID(),
    customer: single.customer,
    delivery: single.delivery,
    items: single.items,
  };
  assert.equal((await submit(legacyPayload)).body.error.code, "PRICING_ACK_REQUIRED");
  const legacyHash = createHash("sha256")
    .update(
      JSON.stringify({
        customer: legacyPayload.customer,
        delivery: legacyPayload.delivery,
        items: legacyPayload.items,
      }),
    )
    .digest("hex");
  await OrderRequest.create({
    reference: `SV-${randomBytes(16).toString("hex").toUpperCase()}`,
    idempotencyKey: legacyPayload.idempotencyKey,
    requestHash: legacyHash,
    customer: legacyPayload.customer,
    delivery: legacyPayload.delivery,
    items: [
      { productId: first._id, name: first.name, sku: first.sku, pricePaisa: 900000, quantity: 1 },
    ],
    subtotalPaisa: 900000,
    totalPaisa: 900000,
    currency: "PKR",
  });
  assert.equal((await submit(legacyPayload)).status, 200);
  const failedRevision = (await DeliveryPolicy.findById("default").lean()).revision;
  const originalChangeCreate = DeliveryPolicyChange.create;
  DeliveryPolicyChange.create = async () => {
    throw new Error("Synthetic audit failure");
  };
  try {
    assert.equal(
      (
        await change("/admin/delivery-policy", "PATCH", {
          mutationId: randomUUID(),
          expectedRevision: failedRevision,
          deliveryFeePaisa: 35000,
          reason: "Should roll back",
        })
      ).status,
      503,
    );
  } finally {
    DeliveryPolicyChange.create = originalChangeCreate;
  }
  assert.equal((await DeliveryPolicy.findById("default").lean()).revision, failedRevision);
  assert.equal(await DeliveryPolicyChange.countDocuments(), 2);
  const concurrent = await Promise.all(
    [31000, 32000].map((deliveryFeePaisa) =>
      change("/admin/delivery-policy", "PATCH", {
        mutationId: randomUUID(),
        expectedRevision: 2,
        deliveryFeePaisa,
        reason: "Competing synthetic change",
      }),
    ),
  );
  assert.equal(concurrent.filter((entry) => entry.status === 200).length, 1);
  assert.equal(await DeliveryPolicyChange.countDocuments(), 3);
  const current = (await request("/delivery-pricing")).body.data;
  assert.equal(current.revision, 3);
  const zero = await change("/admin/delivery-policy", "PATCH", {
    mutationId: randomUUID(),
    expectedRevision: 3,
    deliveryFeePaisa: 0,
    reason: "Synthetic free delivery",
  });
  assert.equal(zero.status, 200);
  const free = await submit(
    order(undefined, { expectedDeliveryFeePaisa: 0, expectedDeliveryPolicyRevision: 4 }),
  );
  assert.equal(free.body.data.totalPaisa, 900000);
  console.log(
    "Delivery integration: default, configuration, stale quote, idempotency, legacy receipt, concurrency, free delivery and reservation-aware pricing passed.",
  );
} finally {
  if (api) await new Promise((ok) => api.close(ok));
  await mongoose.disconnect();
  mongo.kill();
  await delay(500);
  await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
