import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const version = "scrypt-v1";
const dummy = `${version}$${randomBytes(16).toString("hex")}$${randomBytes(32).toString("hex")}`;
const format = /^scrypt-v1\$([a-f0-9]{32})\$([a-f0-9]{64})$/;

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${version}$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored?: string) {
  const valid = format.exec(stored ?? "");
  const source = valid ?? format.exec(dummy);
  if (!source?.[1] || !source[2]) throw new Error("Password hash format is unavailable.");
  const key = await derive(password, Buffer.from(source[1], "hex"));
  return timingSafeEqual(key, Buffer.from(source[2], "hex")) && valid !== null;
}
