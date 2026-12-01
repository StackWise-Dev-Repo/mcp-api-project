import {
  createHash,
  randomBytes,
  randomInt,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

const SCRYPT_KEY_LENGTH = 64;

export function hashSha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, SCRYPT_KEY_LENGTH).toString("hex");
  return `${salt}:${derivedKey}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) {
    return false;
  }

  const [salt, keyHex] = parts;
  if (!salt || !keyHex) {
    return false;
  }

  const storedBuffer = Buffer.from(keyHex, "hex");
  const derivedBuffer = scryptSync(password, salt, SCRYPT_KEY_LENGTH);

  if (storedBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return timingSafeEqual(storedBuffer, derivedBuffer);
}

export function generateId(): string {
  return randomUUID();
}

export function generate14DigitId(existingIds?: ReadonlySet<string>): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    // Ensure 14-digit numeric string with leading digit 1-9
    const firstDigit = randomInt(1, 10).toString();
    let rest = "";
    for (let i = 0; i < 13; i += 1) {
      rest += randomInt(0, 10).toString();
    }
    const candidate = `${firstDigit}${rest}`;
    if (!existingIds || !existingIds.has(candidate)) {
      return candidate;
    }
  }

  throw new Error("Unable to generate a unique 14-digit product ID");
}
