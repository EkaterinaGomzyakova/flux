import {
  scrypt as scryptCallback,
  randomBytes,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
const scrypt = promisify(scryptCallback);
export async function hashPassword(password) {
  if (password.length < 16)
    throw new Error("Пароль должен содержать минимум 16 символов");
  const salt = randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${hash.toString("hex")}`;
}
export async function verifyPassword(password, encoded) {
  if (typeof password !== "string" || password.length > 1024) return false;
  const [, salt, hex] = encoded.split(":");
  const actual = await scrypt(password, salt, 64),
    expected = Buffer.from(hex, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export const tokenHash = (token) =>
  createHash("sha256").update(token).digest("hex");
