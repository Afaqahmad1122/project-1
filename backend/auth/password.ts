import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const keyLength = 32;
const options = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const format = /^scrypt-v1\$([A-Za-z0-9_-]{22})\$([A-Za-z0-9_-]{43})$/;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `scrypt-v1$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, storedHash?: string): Promise<boolean> {
  const match = storedHash?.match(format);
  // Missing accounts still perform the same password derivation work.
  const salt = match ? Buffer.from(match[1], "base64url") : Buffer.alloc(16);
  const expected = match ? Buffer.from(match[2], "base64url") : Buffer.alloc(keyLength);
  const actual = await deriveKey(password, salt);
  return timingSafeEqual(actual, expected) && Boolean(match);
}
