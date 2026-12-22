import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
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
  const port = server.address().port;
  await new Promise((ok) => server.close(ok));
  return port;
};
const retry = async (task) => {
  let error;
  for (let i = 0; i < 50; i++) {
    try {
      return await task();
    } catch (failure) {
      error = failure;
      await delay(200);
    }
  }
  throw error;
};
const port = await freePort();
const directory = await mkdtemp(join(tmpdir(), "sevenco-reservation-test-"));
const mongo = spawn(
  binary,
  [
    "--bind_ip",
    "127.0.0.1",
    "--port",
    String(port),
    "--replSet",
    "reservation_test",
    "--dbpath",
    directory,
    "--logpath",
    join(directory, "mongo.log"),
  ],
  { stdio: "ignore", windowsHide: true },
);
const origin = "http://localhost:3000";
const uri = `mongodb://127.0.0.1:${port}/sevenco_reservation_test?replicaSet=reservation_test`;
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
      replSetInitiate: {
        _id: "reservation_test",
        members: [{ _id: 0, host: `127.0.0.1:${port}` }],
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
  const { Product, Brand, Category } = await import("../server/dist/models/catalog.js");
  const { OrderRequest } = await import("../server/dist/models/order-request.js");
  const { InventoryReservation } = await import("../server/dist/models/inventory-reservation.js");
  const { InventoryMovement } = await import("../server/dist/models/inventory-movement.js");
  const { DeliveryPolicy, DeliveryPolicyChange } =
    await import("../server/dist/models/delivery-policy.js");
  const { AdminUser, AdminSession, AdminLoginAttempt } =
    await import("../server/dist/models/admin.js");
  const { hashPassword } = await import("../server/dist/auth/password.js");
  await Promise.all(
    [
      Product,
      Brand,
      Category,
      OrderRequest,
      InventoryReservation,
      InventoryMovement,
      DeliveryPolicy,
      DeliveryPolicyChange,
      AdminUser,
      AdminSession,
      AdminLoginAttempt,
    ].map((model) => model.init()),
  );
  const brand = await Brand.create({
    name: "Reservation Brand",
    slug: "reservation-brand",
    status: "active",
  });
  const category = await Category.create({
    name: "Reservation Category",
    slug: "reservation-category",
    status: "active",
  });
  const product = (sku, physicalStock = 10, pricePaisa = 100000) =>
    Product.create({
      name: `Synthetic ${sku}`,
      slug: sku.toLowerCase(),
      sku,
      pricePaisa,
      currency: "PKR",
      brandId: brand._id,
      categoryIds: [category._id],
      status: "active",
      shortDescription: "Synthetic reservation fixture",
      images: [],
      specifications: [],
      inventory: {
        quantity: physicalStock,
        trackQuantity: true,
        physicalStock,
        reservedStock: 0,
        revision: 1,
        reconciledAt: new Date(),
      },
    });
  const a = await product("RES-A");
  const b = await product("RES-B", 5);
  const finalUnit = await product("RES-LAST", 1);
  const legacyProduct = await product("RES-LEGACY", 3);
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
  const password = randomBytes(24).toString("base64url");
  await AdminUser.create({
    email: "reservation@example.test",
    displayName: "Reservation Tester",
    passwordHash: await hashPassword(password),
  });
  api = await new Promise((ok) => {
    const server = app.listen(0, "127.0.0.1", () => ok(server));
  });
  const base = `http://127.0.0.1:${api.address().port}/api/v1`;
  const request = async (path, options = {}) => {
    const response = await fetch(base + path, options);
    return { status: response.status, body: await response.json() };
  };
  const loginResponse = await fetch(base + "/admin/auth/login", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "reservation@example.test", password }),
  });
  assert.equal(loginResponse.status, 200);
  const cookie = loginResponse.headers.get("set-cookie").split(";")[0];
  const csrf = (await loginResponse.json()).data.csrfToken;
  const admin = (path, method, body) =>
    request(path, {
      method,
      headers: {
        Origin: origin,
        Cookie: cookie,
        "X-CSRF-Token": csrf,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const line = (item, quantity, pricePaisa = item.pricePaisa) => ({
    productId: item.id,
    quantity,
    expectedPricePaisa: pricePaisa,
  });
  const payload = (items, extra = {}) => ({
    idempotencyKey: randomUUID(),
    customer: { fullName: "Synthetic Shopper", email: "shopper@example.test", phone: "1234567890" },
    delivery: { addressLine1: "Synthetic Lane", city: "Karachi", country: "Pakistan" },
    items,
    expectedDeliveryFeePaisa: 25000,
    expectedDeliveryPolicyRevision: 1,
    ...extra,
  });
  const submit = (input) =>
    request("/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  const stock = async (item) => {
    const record = await Product.findById(item._id).lean();
    return {
      physical: record.inventory.physicalStock,
      reserved: record.inventory.reservedStock,
      available: record.inventory.physicalStock - record.inventory.reservedStock,
      revision: record.inventory.revision,
    };
  };
  const assertAggregate = async (item) => {
    const active = await InventoryReservation.aggregate([
      { $match: { productId: item._id, status: "active" } },
      { $group: { _id: null, quantity: { $sum: "$quantity" } } },
    ]);
    assert.equal((await stock(item)).reserved, active[0]?.quantity ?? 0);
  };
  const orderId = async (reference) =>
    (await OrderRequest.findOne({ reference }).lean())._id.toHexString();
  const status = (id, from, to, note = "") =>
    admin(`/admin/orders/${id}/status`, "PATCH", { mutationId: randomUUID(), from, to, note });

  const firstPayload = payload([line(a, 3)]);
  const first = await submit(firstPayload);
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.deepEqual(await stock(a), { physical: 10, reserved: 3, available: 7, revision: 2 });
  assert.equal(
    await InventoryReservation.countDocuments({
      orderId: await orderId(first.body.data.reference),
      status: "active",
    }),
    1,
  );
  assert.equal(
    await InventoryMovement.countDocuments({
      relatedReference: first.body.data.reference,
      type: "reservation",
    }),
    1,
  );
  await assertAggregate(a);
  const createdMovement = await InventoryMovement.findOne({
    relatedReference: first.body.data.reference,
    type: "reservation",
  }).lean();
  assert.equal(createdMovement.previousPhysical, 10);
  assert.equal(createdMovement.physicalStock, 10);
  assert.equal(createdMovement.previousReserved, 0);
  assert.equal(createdMovement.reservedStock, 3);
  assert.equal(createdMovement.delta, 3);
  assert.equal(createdMovement.actor.source, "system");
  const competing = await Promise.all([
    submit(payload([line(finalUnit, 1)])),
    submit(payload([line(finalUnit, 1)])),
  ]);
  assert.equal(
    competing.filter((result) => result.status === 201).length,
    1,
    JSON.stringify(competing),
  );
  assert.equal((await stock(finalUnit)).reserved, 1);
  assert.equal(await InventoryReservation.countDocuments({ productId: finalUnit._id }), 1);
  const publicFinalUnit = await request(`/products/${finalUnit.slug}`);
  assert.equal(publicFinalUnit.body.data.available, false);
  assert.equal(publicFinalUnit.body.data.quantityLimit, 0);
  const multiPayload = payload([line(a, 2), line(b, 3)]);
  const multi = await submit(multiPayload);
  assert.equal(multi.status, 201, JSON.stringify(multi.body));
  assert.equal(
    await InventoryReservation.countDocuments({
      orderId: await orderId(multi.body.data.reference),
    }),
    2,
  );
  const beforePartial = {
    orders: await OrderRequest.countDocuments(),
    reservations: await InventoryReservation.countDocuments(),
    movements: await InventoryMovement.countDocuments(),
    a: await stock(a),
    b: await stock(b),
  };
  const partial = await submit(payload([line(a, 1), line(b, 3)]));
  assert.equal(partial.status, 409);
  assert.equal(await OrderRequest.countDocuments(), beforePartial.orders);
  assert.equal(await InventoryReservation.countDocuments(), beforePartial.reservations);
  assert.equal(await InventoryMovement.countDocuments(), beforePartial.movements);
  assert.deepEqual(await stock(a), beforePartial.a);
  assert.deepEqual(await stock(b), beforePartial.b);
  const rollbackProduct = await product("RES-ROLLBACK", 4);
  const rollbackStock = await stock(rollbackProduct);
  const originalReservationCreate = InventoryReservation.create;
  InventoryReservation.create = async () => {
    throw new Error("Synthetic reservation insert failure");
  };
  try {
    assert.equal(
      (
        await submit(
          payload([line(rollbackProduct, 1)], {
            expectedDeliveryFeePaisa: 25000,
            expectedDeliveryPolicyRevision: 1,
          }),
        )
      ).status,
      503,
    );
  } finally {
    InventoryReservation.create = originalReservationCreate;
  }
  assert.deepEqual(await stock(rollbackProduct), rollbackStock);
  assert.equal(await InventoryReservation.countDocuments({ productId: rollbackProduct._id }), 0);
  assert.equal(await InventoryMovement.countDocuments({ productId: rollbackProduct._id }), 0);
  const originalOrderCreate = OrderRequest.create;
  OrderRequest.create = async () => {
    throw new Error("Synthetic order insert failure");
  };
  try {
    assert.equal((await submit(payload([line(rollbackProduct, 1)]))).status, 503);
  } finally {
    OrderRequest.create = originalOrderCreate;
  }
  assert.deepEqual(await stock(rollbackProduct), rollbackStock);
  assert.equal(await InventoryReservation.countDocuments({ productId: rollbackProduct._id }), 0);
  assert.equal(await InventoryMovement.countDocuments({ productId: rollbackProduct._id }), 0);
  const originalMovementCreate = InventoryMovement.create;
  InventoryMovement.create = async () => {
    throw new Error("Synthetic movement insert failure");
  };
  try {
    assert.equal(
      (
        await submit(
          payload([line(rollbackProduct, 1)], {
            expectedDeliveryFeePaisa: 25000,
            expectedDeliveryPolicyRevision: 1,
          }),
        )
      ).status,
      503,
    );
  } finally {
    InventoryMovement.create = originalMovementCreate;
  }
  assert.deepEqual(await stock(rollbackProduct), rollbackStock);
  assert.equal(await InventoryReservation.countDocuments({ productId: rollbackProduct._id }), 0);
  assert.equal(await InventoryMovement.countDocuments({ productId: rollbackProduct._id }), 0);
  const duplicatePayload = payload([line(a, 1)]);
  const duplicates = await Promise.all([
    submit(duplicatePayload),
    submit(duplicatePayload),
    submit(duplicatePayload),
  ]);
  assert.equal(
    duplicates.filter((result) => result.status === 201).length,
    1,
    JSON.stringify(duplicates),
  );
  assert(
    duplicates.every((result) => [200, 201].includes(result.status)),
    JSON.stringify(duplicates),
  );
  assert.equal(new Set(duplicates.map((result) => result.body.data.reference)).size, 1);
  assert.equal(
    await InventoryReservation.countDocuments({
      orderId: await orderId(duplicates[0].body.data.reference),
    }),
    1,
  );
  const sameKey = randomUUID();
  const conflicting = await Promise.all([
    submit(payload([line(a, 1)], { idempotencyKey: sameKey })),
    submit(payload([line(a, 2)], { idempotencyKey: sameKey })),
  ]);
  assert.equal(
    conflicting.filter((result) => result.status === 201).length,
    1,
    JSON.stringify(conflicting),
  );
  assert.equal(
    conflicting.filter((result) => result.status === 409).length,
    1,
    JSON.stringify(conflicting),
  );
  const acceptedBeforeChange = first.body.data;
  await Product.updateOne({ _id: a._id }, { $set: { pricePaisa: 110000 } });
  const fee = await admin("/admin/delivery-policy", "PATCH", {
    mutationId: randomUUID(),
    expectedRevision: 1,
    deliveryFeePaisa: 30000,
    reason: "Synthetic fee update",
  });
  assert.equal(fee.status, 200);
  const quantityBeforeRetry = await stock(a);
  const recovered = await submit(firstPayload);
  assert.equal(recovered.status, 200);
  assert.equal(recovered.body.data.reference, acceptedBeforeChange.reference);
  assert.equal(recovered.body.data.totalPaisa, acceptedBeforeChange.totalPaisa);
  assert.deepEqual(recovered.body.data.items, acceptedBeforeChange.items);
  assert.deepEqual(await stock(a), quantityBeforeRetry);
  assert.equal((await submit(payload([line(a, 1)]))).body.error.code, "DELIVERY_PRICE_CHANGED");
  assert.equal(
    (
      await submit(
        payload([line(a, 1, 100000)], {
          expectedDeliveryFeePaisa: 30000,
          expectedDeliveryPolicyRevision: 2,
        }),
      )
    ).body.error.code,
    "PRICE_CHANGED",
  );
  await Product.updateOne({ _id: a._id }, { $set: { pricePaisa: 100000 } });
  const firstId = await orderId(first.body.data.reference);
  const review = await status(firstId, "new", "reviewed");
  assert.equal(review.status, 200, JSON.stringify(review.body));
  const confirmed = await status(firstId, "reviewed", "confirmed");
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
  assert.equal((await stock(a)).reserved, quantityBeforeRetry.reserved);
  assert.equal(
    (await status(firstId, "confirmed", "fulfilled")).body.error.code,
    "DISPATCH_NOT_AVAILABLE",
  );
  const cancellation = {
    mutationId: randomUUID(),
    from: "confirmed",
    to: "cancelled",
    note: "Customer asked to cancel",
  };
  const cancelled = await admin(`/admin/orders/${firstId}/status`, "PATCH", cancellation);
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
  assert.equal(cancelled.body.data.reservationStatus, "released");
  assert.equal((await stock(a)).physical, 10);
  assert.equal((await stock(a)).reserved, quantityBeforeRetry.reserved - 3);
  assert.equal((await admin(`/admin/orders/${firstId}/status`, "PATCH", cancellation)).status, 200);
  assert.equal((await stock(a)).reserved, quantityBeforeRetry.reserved - 3);
  assert.equal(
    (
      await admin(`/admin/orders/${firstId}/status`, "PATCH", {
        ...cancellation,
        note: "Different reason",
      })
    ).status,
    409,
  );
  assert.equal(
    await InventoryMovement.countDocuments({
      relatedReference: first.body.data.reference,
      type: "release",
    }),
    1,
  );
  const releaseMovement = await InventoryMovement.findOne({
    relatedReference: first.body.data.reference,
    type: "release",
  }).lean();
  assert.equal(releaseMovement.previousPhysical, 10);
  assert.equal(releaseMovement.physicalStock, 10);
  assert.equal(releaseMovement.previousReserved - releaseMovement.reservedStock, 3);
  assert.equal(releaseMovement.delta, -3);
  assert.equal(releaseMovement.actor.source, "staff");
  const multiId = await orderId(multi.body.data.reference);
  const beforeCancelA = await stock(a);
  const beforeCancelB = await stock(b);
  const releaseAttempt = {
    mutationId: randomUUID(),
    from: "new",
    to: "cancelled",
    note: "Synthetic multi-item cancellation",
  };
  let releases = 0;
  InventoryMovement.create = async (...args) => {
    if (args[0]?.[0]?.type === "release" && ++releases === 2)
      throw new Error("Synthetic second release failure");
    return originalMovementCreate.apply(InventoryMovement, args);
  };
  try {
    assert.equal(
      (await admin(`/admin/orders/${multiId}/status`, "PATCH", releaseAttempt)).status,
      503,
    );
  } finally {
    InventoryMovement.create = originalMovementCreate;
  }
  assert.deepEqual(await stock(a), beforeCancelA);
  assert.deepEqual(await stock(b), beforeCancelB);
  assert.equal((await OrderRequest.findById(multiId).lean()).status, "new");
  assert.equal(
    await InventoryReservation.countDocuments({ orderId: multiId, status: "active" }),
    2,
  );
  assert.equal(
    (await admin(`/admin/orders/${multiId}/status`, "PATCH", releaseAttempt)).status,
    200,
  );
  assert.equal(
    await InventoryReservation.countDocuments({ orderId: multiId, status: "released" }),
    2,
  );
  const raceProduct = await product("RES-STATUS-RACE", 2);
  const raceOrder = await submit(
    payload([line(raceProduct, 1)], {
      expectedDeliveryFeePaisa: 30000,
      expectedDeliveryPolicyRevision: 2,
    }),
  );
  assert.equal(raceOrder.status, 201);
  const raceId = await orderId(raceOrder.body.data.reference);
  assert.equal((await status(raceId, "new", "reviewed")).status, 200);
  const statusRace = await Promise.all([
    status(raceId, "reviewed", "confirmed"),
    status(raceId, "reviewed", "cancelled", "Customer cancelled during review"),
  ]);
  assert.equal(
    statusRace.filter((result) => result.status === 200).length,
    1,
    JSON.stringify(statusRace),
  );
  const raceCurrent = await OrderRequest.findById(raceId).lean();
  assert.equal((await stock(raceProduct)).reserved, raceCurrent.status === "cancelled" ? 0 : 1);
  await assertAggregate(raceProduct);
  const adjustProduct = await product("RES-ADJUST-RACE", 2);
  const adjust = admin(`/admin/inventory/${adjustProduct.id}/adjustments`, "POST", {
    mutationId: randomUUID(),
    revision: 1,
    delta: -1,
    type: "manual-correction",
    reason: "Synthetic concurrent count",
  });
  const checkout = submit(
    payload([line(adjustProduct, 2)], {
      expectedDeliveryFeePaisa: 30000,
      expectedDeliveryPolicyRevision: 2,
    }),
  );
  const adjustmentRace = await Promise.all([adjust, checkout]);
  assert.equal(
    adjustmentRace.filter((result) => result.status === 200 || result.status === 201).length,
    1,
    JSON.stringify(adjustmentRace),
  );
  const adjusted = await stock(adjustProduct);
  assert(adjusted.physical >= adjusted.reserved && adjusted.available >= 0);
  await assertAggregate(adjustProduct);
  const archive = await admin(`/admin/products/${a.id}`, "DELETE", {
    revision: (await Product.findById(a._id).lean()).__v,
  });
  assert.equal(archive.status, 409);
  assert.equal(
    (await request(`/admin/inventory/${a.id}/reservations`, { headers: { Cookie: cookie } })).body
      .meta.balanceMatchesAllocations,
    true,
  );
  const legacy = await OrderRequest.create({
    reference: `SV-${randomBytes(16).toString("hex").toUpperCase()}`,
    idempotencyKey: randomUUID(),
    requestHash: "synthetic",
    customer: firstPayload.customer,
    delivery: firstPayload.delivery,
    items: [
      {
        productId: legacyProduct._id,
        name: legacyProduct.name,
        sku: legacyProduct.sku,
        pricePaisa: legacyProduct.pricePaisa,
        quantity: 1,
      },
    ],
    subtotalPaisa: 100000,
    totalPaisa: 100000,
    currency: "PKR",
  });
  const legacyBefore = await stock(legacyProduct);
  assert.equal(
    (await status(legacy.id, "new", "cancelled", "Legacy customer cancelled")).status,
    200,
  );
  assert.deepEqual(await stock(legacyProduct), legacyBefore);
  assert.equal(
    (await request(`/orders/confirmation/${legacy.reference}`)).body.data.reservationManaged,
    false,
  );
  assert.equal(
    (await request(`/admin/orders/${legacy.id}`, { headers: { Cookie: cookie } })).body.data
      .reservationStatus,
    "legacy",
  );
  assert.equal(
    (
      await request(`/admin/orders/${firstId}/status`, {
        method: "PATCH",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify(cancellation),
      })
    ).status,
    401,
  );
  const old = await OrderRequest.findOne({ reference: duplicates[0].body.data.reference });
  old.submittedAt = new Date(Date.now() - 7 * 86400000);
  await old.save();
  assert.equal(
    await InventoryReservation.countDocuments({ orderId: old._id, status: "active" }),
    1,
  );
  await Promise.all([
    assertAggregate(a),
    assertAggregate(b),
    assertAggregate(finalUnit),
    assertAggregate(legacyProduct),
  ]);
  const feeRaceProduct = await product("RES-FEE-RACE", 1);
  const feeRacePayload = payload([line(feeRaceProduct, 1)], {
    expectedDeliveryFeePaisa: 30000,
    expectedDeliveryPolicyRevision: 2,
  });
  const [feeRaceUpdate, feeRaceCheckout] = await Promise.all([
    admin("/admin/delivery-policy", "PATCH", {
      mutationId: randomUUID(),
      expectedRevision: 2,
      deliveryFeePaisa: 35000,
      reason: "Concurrent synthetic fee change",
    }),
    submit(feeRacePayload),
  ]);
  assert.equal(feeRaceUpdate.status, 200, JSON.stringify(feeRaceUpdate.body));
  assert(
    feeRaceCheckout.status === 201 ||
      (feeRaceCheckout.status === 409 &&
        feeRaceCheckout.body.error.code === "DELIVERY_PRICE_CHANGED"),
    JSON.stringify(feeRaceCheckout),
  );
  assert.equal((await stock(feeRaceProduct)).reserved, feeRaceCheckout.status === 201 ? 1 : 0);
  if (feeRaceCheckout.status === 201) {
    assert.equal(feeRaceCheckout.body.data.deliveryFeePaisa, 30000);
    assert.equal(feeRaceCheckout.body.data.totalPaisa, 130000);
  }
  await assertAggregate(feeRaceProduct);
  console.log(
    "Reservation integration: allocation, contention, atomic multi-item orders, retry, pricing, lifecycle, release, legacy and reconciliation passed.",
  );
} finally {
  if (api) await new Promise((ok) => api.close(ok));
  await mongoose.disconnect();
  mongo.kill();
  await delay(500);
  await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
