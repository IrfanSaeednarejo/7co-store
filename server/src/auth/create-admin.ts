import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import mongoose from "mongoose";
import { AdminEmailSchema } from "@sevenco/shared";
import { env } from "../config/env.js";
import { AdminUser } from "../models/admin.js";
import { hashPassword } from "./password.js";

async function createAdmin() {
  if (!stdin.isTTY || !stdout.isTTY)
    throw new Error("Run this command from an interactive terminal.");
  if (!env.MONGODB_URI) throw new Error("Configure MONGODB_URI for the staff database first.");
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) stdout.write(chunk, encoding);
      done();
    },
  });
  const prompt = createInterface({ input: stdin, output, terminal: true, historySize: 0 });
  const interrupt = new AbortController();
  prompt.on("SIGINT", () => interrupt.abort());
  const ask = (label: string) => prompt.question(label, { signal: interrupt.signal });
  async function password(label: string) {
    stdout.write(label);
    hidden = true;
    try {
      return await ask("");
    } finally {
      hidden = false;
      stdout.write("\n");
    }
  }

  try {
    const email = AdminEmailSchema.safeParse(await ask("Staff email: "));
    const displayName = (await ask("Staff display name: ")).trim();
    if (!email.success || !displayName || displayName.length > 100) {
      throw new Error("Enter a valid email and a display name of at most 100 characters.");
    }
    const secret = await password("Password (hidden, at least 15 characters): ");
    if (secret.length < 15 || secret.length > 256)
      throw new Error("Use a password between 15 and 256 characters.");
    if (secret !== (await password("Confirm password (hidden): ")))
      throw new Error("Passwords do not match.");
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await AdminUser.init();
    if (await AdminUser.exists({ email: email.data }))
      throw new Error("A staff account with that email already exists.");
    await AdminUser.create({
      email: email.data,
      displayName,
      passwordHash: await hashPassword(secret),
    });
    stdout.write("Staff account created.\n");
  } finally {
    prompt.close();
    await mongoose.disconnect();
  }
}

createAdmin().catch((error: unknown) => {
  const safe =
    error instanceof mongoose.mongo.MongoServerError
      ? "Database write failed. Check configuration and account uniqueness."
      : error instanceof Error && (error.name === "AbortError" || error.name.startsWith("Mongo"))
        ? "Staff setup was interrupted or the database was unavailable."
        : error instanceof Error
          ? error.message
          : "Staff setup failed.";
  process.stderr.write(`${safe}\n`);
  process.exitCode = 1;
});
