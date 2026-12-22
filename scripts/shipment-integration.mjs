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
const freePort = async () => { const server = createServer(); await new Promise((done) => server.listen(0, "127.0.0.1", done)); const port = server.address().port; await new Promise((done) => server.close(done)); return port; };
const retry = async (task) => { let last; for (let i = 0; i < 50; i++) { try { return await task(); } catch (error) { last = error; await delay(200); } } throw last; };
const port = await freePort();
const directory = await mkdtemp(join(tmpdir(), "sevenco-shipment-test-"));
const mongo = spawn(binary, ["--bind_ip", "127.0.0.1", "--port", String(port), "--replSet", "shipment_test", "--dbpath", directory, "--logpath", join(directory, "mongo.log")], { stdio: "ignore", windowsHide: true });
const origin = "http://localhost:3000";
const uri = `mongodb://127.0.0.1:${port}/sevenco_shipment_test?replicaSet=shipment_test`;
let api;
try {
  const bootstrap = await retry(async () => { const client = new mongoose.mongo.MongoClient(`mongodb://127.0.0.1:${port}/?directConnection=true`, { serverSelectionTimeoutMS: 300 }); try { await client.connect(); return client; } catch (error) { await client.close(); throw error; } });
  try { await bootstrap.db("admin").command({ replSetInitiate: { _id: "shipment_test", members: [{ _id: 0, host: `127.0.0.1:${port}` }] } }); } finally { await bootstrap.close(); }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 18000 });
  Object.assign(process.env, { NODE_ENV: "test", MONGODB_URI: uri, CLIENT_ORIGIN: origin, ADMIN_SESSION_SECRET: randomBytes(48).toString("hex"), LOG_LEVEL: "silent" });
  const { app } = await import("../server/dist/app.js");
  const { Product, Brand, Category } = await import("../server/dist/models/catalog.js");
  const { OrderRequest } = await import("../server/dist/models/order-request.js");
  const { InventoryReservation } = await import("../server/dist/models/inventory-reservation.js");
  const { InventoryMovement } = await import("../server/dist/models/inventory-movement.js");
  const { Shipment } = await import("../server/dist/models/shipment.js");
  const { AdminUser } = await import("../server/dist/models/admin.js");
  const { hashPassword } = await import("../server/dist/auth/password.js");
  await Promise.all([Product, Brand, Category, OrderRequest, InventoryReservation, InventoryMovement, Shipment, AdminUser].map((model) => model.init()));
  const brand = await Brand.create({ name: "Shipment Brand", slug: "shipment-brand", status: "active" });
  const category = await Category.create({ name: "Shipment Category", slug: "shipment-category", status: "active" });
  let serial = 0;
  async function fixture(quantities = [3], status = "confirmed", managed = true) {
    serial++;
    const products = [];
    for (let index = 0; index < quantities.length; index++) {
      const sku = `SHIP-${serial}-${index}`;
      products.push(await Product.create({ name: sku, slug: sku.toLowerCase(), sku, pricePaisa: 100000, currency: "PKR", brandId: brand._id, categoryIds: [category._id], status: "active", shortDescription: "Synthetic shipment fixture", images: [], specifications: [], inventory: { quantity: 10, trackQuantity: true, physicalStock: 10, reservedStock: managed ? quantities[index] : 0, revision: 1, reconciledAt: new Date() } }));
    }
    const reference = `SV-${randomBytes(16).toString("hex").toUpperCase()}`;
    const order = await OrderRequest.create({ reference, idempotencyKey: randomUUID(), requestHash: randomBytes(32).toString("hex"), customer: { fullName: "Synthetic Customer", email: "private@example.test", phone: "03000000000" }, delivery: { addressLine1: "Private synthetic street", city: "Karachi", country: "Pakistan" }, status, ...(managed ? { reservationManaged: true } : {}), currency: "PKR", items: products.map((product, index) => ({ productId: product._id, name: product.name, sku: product.sku, pricePaisa: product.pricePaisa, quantity: quantities[index] })), subtotalPaisa: quantities.reduce((sum, value) => sum + value * 100000, 0), deliveryFeePaisa: 25000, deliveryPolicyRevision: 1, taxInclusive: true, totalPaisa: quantities.reduce((sum, value) => sum + value * 100000, 25000) });
    if (managed) for (let index = 0; index < products.length; index++) await InventoryReservation.create({ orderId: order._id, productId: products[index]._id, sku: products[index].sku, quantity: quantities[index], status: "active", createdAt: new Date(), createdMutationId: randomUUID() });
    return { order, products, reference };
  }
  const password = randomBytes(24).toString("base64url");
  await AdminUser.create({ email: "shipment@example.test", displayName: "Shipment Tester", passwordHash: await hashPassword(password) });
  api = await new Promise((done) => { const server = app.listen(0, "127.0.0.1", () => done(server)); });
  const base = `http://127.0.0.1:${api.address().port}/api/v1`;
  const request = async (path, options = {}) => { const response = await fetch(base + path, options); return { status: response.status, body: await response.json() }; };
  const login = await fetch(base + "/admin/auth/login", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ email: "shipment@example.test", password }) });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const csrf = (await login.json()).data.csrfToken;
  const admin = (path, method, body) => request(path, { method, headers: { Origin: origin, Cookie: cookie, "X-CSRF-Token": csrf, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const prepare = async (order) => { const result = await admin(`/admin/orders/${order._id}/shipment`, "POST", { mutationId: randomUUID(), method: "courier", courierName: "Synthetic Courier", trackingNumber: `TEST-${randomUUID()}` }); assert.equal(result.status, 201, JSON.stringify(result.body)); return result.body.data; };
  const change = (shipment, to, mutationId = randomUUID(), failureReason) => admin(`/admin/shipments/${shipment.id}/status`, "PATCH", { mutationId, expectedRevision: shipment.revision, from: shipment.status, to, ...(failureReason ? { failureReason } : {}) });
  const stock = async (product) => (await Product.findById(product._id)).inventory;
  const first = await fixture();
  let shipment = await prepare(first.order);
  assert.equal((await request(`/admin/shipments/${shipment.id}/status`, { method: "PATCH" })).status, 403);
  const dispatchKey = randomUUID();
  const dispatched = await change(shipment, "dispatched", dispatchKey); assert.equal(dispatched.status, 200, JSON.stringify(dispatched.body));
  assert.equal((await stock(first.products[0])).physicalStock, 7); assert.equal((await stock(first.products[0])).reservedStock, 0);
  assert.equal((await InventoryReservation.findOne({ orderId: first.order._id })).status, "consumed");
  assert.equal(await InventoryMovement.countDocuments({ productId: first.products[0]._id, type: "dispatch" }), 1);
  const repeated = await change(shipment, "dispatched", dispatchKey); assert.equal(repeated.status, 200); assert.equal((await stock(first.products[0])).physicalStock, 7);
  assert.equal((await admin(`/admin/shipments/${shipment.id}/status`, "PATCH", { mutationId: dispatchKey, expectedRevision: shipment.revision, from: "preparing", to: "in-transit" })).status, 409);
  shipment = dispatched.body.data;
  const tracking = await request(`/orders/tracking/${first.reference}`); assert.equal(tracking.status, 200);
  assert.equal(tracking.body.data.shipment.status, "dispatched");
  for (const secret of ["private@example.test", "03000000000", "Private synthetic street", "Shipment Tester", "failureReason", "orderId", "_id"]) assert.equal(JSON.stringify(tracking.body).includes(secret), false, secret);
  assert.equal((await request("/orders/tracking/SV-00000000000000000000000000000000")).status, 404);
  const delivered = await change(shipment, "delivered"); assert.equal(delivered.status, 200, JSON.stringify(delivered.body));
  assert.equal((await OrderRequest.findById(first.order._id)).status, "fulfilled"); assert.equal((await stock(first.products[0])).physicalStock, 7);
  const competition = await fixture(); const prepared = await prepare(competition.order);
  const [a, b] = await Promise.all([change(prepared, "dispatched"), change(prepared, "dispatched")]);
  assert.equal([a.status, b.status].filter((value) => value === 200).length, 1);
  assert.equal((await stock(competition.products[0])).physicalStock, 7);
  const invalid = await fixture([2], "new");
  assert.equal((await admin(`/admin/orders/${invalid.order._id}/shipment`, "POST", { mutationId: randomUUID(), method: "manual", manualDetails: "Synthetic staff handoff" })).status, 409);
  const invalidCancelled = await fixture([2], "cancelled");
  assert.equal((await admin(`/admin/orders/${invalidCancelled.order._id}/shipment`, "POST", { mutationId: randomUUID(), method: "manual", manualDetails: "Synthetic staff handoff" })).status, 409);
  const multi = await fixture([1, 1]); const multiPrepared = await prepare(multi.order);
  await Product.updateOne({ _id: multi.products[1]._id }, { $set: { "inventory.reservedStock": 0 } });
  assert.equal((await change(multiPrepared, "dispatched")).status, 409);
  assert.equal((await stock(multi.products[0])).physicalStock, 10);
  assert.equal(await InventoryMovement.countDocuments({ productId: multi.products[0]._id, type: "dispatch" }), 0);
  const cancelled = await fixture(); const cancellationPrepared = await prepare(cancelled.order);
  const [cancelResult, dispatchResult] = await Promise.all([
    admin(`/admin/orders/${cancelled.order._id}/status`, "PATCH", { mutationId: randomUUID(), from: "confirmed", to: "cancelled", note: "Synthetic cancellation" }),
    change(cancellationPrepared, "dispatched"),
  ]);
  assert.equal([cancelResult.status, dispatchResult.status].filter((value) => value === 200).length, 1);
  const cancellationStock = await stock(cancelled.products[0]);
  assert.equal(cancellationStock.physicalStock, cancelResult.status === 200 ? 10 : 7);
  assert.equal(cancellationStock.reservedStock, 0);
  assert.equal((await Shipment.findById(cancellationPrepared.id)).status, cancelResult.status === 200 ? "cancelled" : "dispatched");
  const failed = await fixture(); let failedShipment = await prepare(failed.order);
  failedShipment = (await change(failedShipment, "dispatched")).body.data;
  const beforeFailure = await stock(failed.products[0]);
  failedShipment = (await change(failedShipment, "delivery-failed", randomUUID(), "Synthetic failed delivery")).body.data;
  assert.equal((await stock(failed.products[0])).physicalStock, beforeFailure.physicalStock);
  failedShipment = (await change(failedShipment, "in-transit")).body.data;
  assert.equal((await stock(failed.products[0])).physicalStock, beforeFailure.physicalStock);
  failedShipment = (await change(failedShipment, "delivery-failed", randomUUID(), "Second synthetic failure")).body.data;
  const returnKey = randomUUID();
  const returnBody = { mutationId: returnKey, expectedRevision: failedShipment.revision, reason: "Inspected synthetic return", lines: [{ productId: failed.products[0]._id.toString(), received: 2, sellable: 1, unsellable: 1 }] };
  assert.equal((await request(`/admin/shipments/${failedShipment.id}/returns`, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(returnBody) })).status, 401);
  const returned = await admin(`/admin/shipments/${failedShipment.id}/returns`, "POST", returnBody); assert.equal(returned.status, 200, JSON.stringify(returned.body));
  assert.equal((await stock(failed.products[0])).physicalStock, 8);
  assert.equal((await stock(failed.products[0])).reservedStock, 0);
  assert.equal((await admin(`/admin/shipments/${failedShipment.id}/returns`, "POST", returnBody)).status, 200);
  assert.equal((await stock(failed.products[0])).physicalStock, 8);
  assert.equal((await change(returned.body.data, "in-transit")).status, 409);
  const staffGet = (path) => request(path, { headers: { Cookie: cookie } });
  const partialQueue = await staffGet("/admin/shipments?returns=partial&sort=oldest");
  assert.equal(partialQueue.status, 200);
  assert(partialQueue.body.data.some((entry) => entry.id === failedShipment.id));
  const excessive = { mutationId: randomUUID(), expectedRevision: returned.body.data.revision, reason: "Too many units", lines: [{ productId: failed.products[0]._id.toString(), received: 2, sellable: 2, unsellable: 0 }] };
  assert.equal((await admin(`/admin/shipments/${failedShipment.id}/returns`, "POST", excessive)).status, 409);
  const last = { ...excessive, mutationId: randomUUID(), lines: [{ productId: failed.products[0]._id.toString(), received: 1, sellable: 0, unsellable: 1 }] };
  const fullReturn = await admin(`/admin/shipments/${failedShipment.id}/returns`, "POST", last); assert.equal(fullReturn.status, 200, JSON.stringify(fullReturn.body));
  assert.equal(fullReturn.body.data.status, "returned"); assert.equal((await stock(failed.products[0])).physicalStock, 8);
  const completeQueue = await staffGet("/admin/shipments?returns=complete");
  assert.equal(completeQueue.status, 200);
  assert(completeQueue.body.data.some((entry) => entry.id === failedShipment.id));
  const rollback = await fixture(); let rollbackShipment = await prepare(rollback.order);
  rollbackShipment = (await change(rollbackShipment, "dispatched")).body.data;
  rollbackShipment = (await change(rollbackShipment, "delivery-failed", randomUUID(), "Synthetic failed delivery")).body.data;
  const blockedMutation = randomUUID();
  const blockedLineId = `${blockedMutation}:${rollback.products[0]._id}`;
  const rollbackBalance = await stock(rollback.products[0]);
  await InventoryMovement.create({ productId: rollback.products[0]._id, sku: rollback.products[0].sku, mutationId: blockedLineId,
    requestHash: randomBytes(32).toString("hex"), type: "other", previousPhysical: rollbackBalance.physicalStock,
    physicalStock: rollbackBalance.physicalStock, previousReserved: rollbackBalance.reservedStock,
    reservedStock: rollbackBalance.reservedStock, delta: 0, reason: "Synthetic collision fixture",
    actor: { id: (await AdminUser.findOne({ email: "shipment@example.test" }))._id, displayName: "Shipment Tester", source: "staff" },
    at: new Date(), revision: rollbackBalance.revision });
  const beforeEvents = (await Shipment.findById(rollbackShipment.id)).events.length;
  const blocked = await admin(`/admin/shipments/${rollbackShipment.id}/returns`, "POST", { mutationId: blockedMutation,
    expectedRevision: rollbackShipment.revision, reason: "Synthetic rollback", lines: [{ productId: rollback.products[0]._id.toString(), received: 1, sellable: 1, unsellable: 0 }] });
  assert.notEqual(blocked.status, 200);
  assert.equal((await stock(rollback.products[0])).physicalStock, rollbackBalance.physicalStock);
  assert.equal((await Shipment.findById(rollbackShipment.id)).events.length, beforeEvents);
  assert.equal((await Shipment.findById(rollbackShipment.id)).returns.length, 0);
  for (const product of [first.products[0], competition.products[0], cancelled.products[0], failed.products[0], rollback.products[0]]) {
    const balance = await stock(product);
    const active = await InventoryReservation.find({ productId: product._id, status: "active" });
    assert.equal(active.reduce((sum, row) => sum + row.quantity, 0), balance.reservedStock);
    assert(balance.physicalStock >= balance.reservedStock);
  }
  const legacy = await fixture([1], "fulfilled", false);
  const legacyTracking = await request(`/orders/tracking/${legacy.reference}`); assert.equal(legacyTracking.status, 200); assert.equal(legacyTracking.body.data.shipment, null);
  assert.equal((await admin(`/admin/orders/${legacy.order._id}/shipment`, "POST", { mutationId: randomUUID(), method: "manual", manualDetails: "Synthetic staff handoff" })).status, 409);
  console.log("Shipment integration passed: dispatch, retry, contention, rollback, cancellation race, delivery, failure, return, privacy, authorization and legacy.");
} finally {
  if (api) await new Promise((done) => api.close(done));
  await mongoose.disconnect();
  mongo.kill();
  await new Promise((done) => mongo.once("exit", done));
  await rm(directory, { recursive: true, force: true });
}
