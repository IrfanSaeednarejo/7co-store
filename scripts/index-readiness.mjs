import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { MongoClient } from "mongodb";

const binary = process.env.SEVENCO_MONGOD;
if (!binary) throw new Error("Set SEVENCO_MONGOD to an isolated local mongod executable.");
const socket = createServer();
await new Promise((done) => socket.listen(0, "127.0.0.1", done));
const port = socket.address().port;
await new Promise((done) => socket.close(done));
const directory = await mkdtemp(join(tmpdir(), "sevenco-index-rehearsal-"));
const mongo = spawn(binary, ["--bind_ip", "127.0.0.1", "--port", String(port), "--replSet", "index_rehearsal", "--dbpath", directory, "--logpath", join(directory, "mongo.log")], { stdio: "ignore", windowsHide: true });
let client;
try {
  for (let attempt = 0; attempt < 50; attempt++) {
    try { client = await MongoClient.connect(`mongodb://127.0.0.1:${port}/?directConnection=true`, { serverSelectionTimeoutMS: 300 }); break; }
    catch { await delay(200); }
  }
  if (!client) throw new Error("Local mongod did not start.");
  await client.db("admin").command({ replSetInitiate: { _id: "index_rehearsal", members: [{ _id: 0, host: `127.0.0.1:${port}` }] } });
  for (let attempt = 0; attempt < 50; attempt++) {
    if ((await client.db("admin").command({ hello: 1 })).isWritablePrimary) break;
    await delay(200);
  }
  const products = client.db("sevenco_index_rehearsal").collection("products");
  await products.insertMany(Array.from({ length: 250 }, (_, i) => ({ name: `Meridian Watch ${i}`, sku: `TEST-SKU-${i}`, shortDescription: "Synthetic watch", description: "Quartz", specifications: [{ name: "Movement", value: "Automatic" }], status: "active" })));
  await products.createIndex({ sku: 1 }, { unique: true });
  const oldKey = { name: "text", description: "text" };
  const newKey = { name: "text", sku: "text", shortDescription: "text", description: "text", "specifications.value": "text" };
  const weights = { sku: 10, name: 8, "specifications.value": 2, shortDescription: 1, description: 1 };
  const oldName = await products.createIndex(oldKey, { name: "legacy_product_text" });
  assert.equal(await products.countDocuments({ $text: { $search: "Automatic" } }), 0);
  assert.equal(await products.countDocuments({ sku: "TEST-SKU-42" }), 1);
  const beforePlan = await products.find({ sku: "TEST-SKU-42" }).explain("executionStats");
  const beforeMs = beforePlan.executionStats.executionTimeMillis;
  await products.dropIndex(oldName);
  const newName = await products.createIndex(newKey, { name: "product_search_v2", weights });
  assert.equal(await products.countDocuments({ $text: { $search: "Automatic" } }), 250);
  // MongoDB tokenizes hyphenated SKUs; exact discovery must keep the unique SKU equality lookup.
  assert((await products.countDocuments({ $text: { $search: "TEST-SKU-42" } })) >= 1);
  assert.equal(await products.countDocuments({ sku: "TEST-SKU-42" }), 1);
  const afterPlan = await products.find({ $text: { $search: "Automatic" } }).explain("executionStats");
  const afterMs = afterPlan.executionStats.executionTimeMillis;
  const newIndexes = await products.indexes();
  assert(newIndexes.some((index) => index.name === newName));
  await products.dropIndex(newName);
  await products.createIndex(oldKey, { name: oldName });
  assert.equal(await products.countDocuments({ $text: { $search: "Automatic" } }), 0);
  console.log(JSON.stringify({ dataset: "250 synthetic products, isolated local replica set", oldName, newName, beforeExactSkuExplainMs: beforeMs, afterSpecificationExplainMs: afterMs, exactSkuWinningPlan: beforePlan.queryPlanner.winningPlan.stage, textWinningPlan: afterPlan.queryPlanner.winningPlan.stage, rollbackRehearsed: true }));
} finally {
  if (client) await client.close();
  mongo.kill();
  await new Promise((done) => mongo.once("exit", done));
  await rm(directory, { recursive: true, force: true });
}
