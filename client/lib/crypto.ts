import { randomBytes, createCipheriv, createDecipheriv } from "crypto";

const ALGORITHM = "aes-256-gcm";

function getKey(): Buffer {
  const keySource = process.env.ENCRYPTION_KEY;
  if (!keySource) {
    throw new Error("ENCRYPTION_KEY is not set");
  }

  // Support raw 32-byte key or base64-encoded
  let key: Buffer;
  try {
    const asBase64 = Buffer.from(keySource, "base64");
    // Heuristic: if base64 decodes and re-encodes losslessly to the same string, treat as base64
    if (asBase64.toString("base64") === keySource) {
      key = asBase64;
    } else {
      key = Buffer.from(keySource);
    }
  } catch {
    key = Buffer.from(keySource);
  }

  if (key.length !== 32) {
    throw new Error(
      "ENCRYPTION_KEY must be 32 bytes (use a 32-byte key or base64-encoded)"
    );
  }
  return key;
}

export function encryptString(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString(
    "base64"
  )}:${encrypted.toString("base64")}`;
}

export function decryptString(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(":");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Invalid encrypted payload format");
  }
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const data = Buffer.from(dataB64, "base64");
  const decipher = createDecipheriv(ALGORITHM, getKey(), iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString("utf8");
}
