import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { cookies } from "next/headers";
import { STORAGE_DIR } from "./store";

export const SESSION_COOKIE_NAME = "porto_admin_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
const AUTH_FILE = path.join(STORAGE_DIR, "admin-auth.json");

interface StoredAuth {
  username: string;
  salt: string;
  passwordHash: string;
  updatedAt: string;
}

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    "porto-tugoodly-default-session-secret-change-me"
  );
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function readStoredAuth(): Promise<StoredAuth | null> {
  try {
    const raw = await fs.readFile(AUTH_FILE, "utf-8");
    const parsed = JSON.parse(raw) as StoredAuth;
    if (parsed.username && parsed.salt && parsed.passwordHash) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<boolean> {
  const trimmedUser = username.trim();
  const stored = await readStoredAuth();

  if (stored) {
    if (!safeEqual(trimmedUser, stored.username)) return false;
    const computed = hashPassword(password, stored.salt);
    return safeEqual(computed, stored.passwordHash);
  }

  const expectedUser = process.env.ADMIN_USERNAME || "admin";
  const expectedPass = process.env.ADMIN_PASSWORD || "tubagus2026";
  return safeEqual(trimmedUser, expectedUser) && safeEqual(password, expectedPass);
}

export async function updateAdminCredentials(
  newUsername: string,
  newPassword: string
): Promise<void> {
  await fs.mkdir(STORAGE_DIR, { recursive: true });
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = hashPassword(newPassword, salt);
  const payload: StoredAuth = {
    username: newUsername.trim(),
    salt,
    passwordHash,
    updatedAt: new Date().toISOString(),
  };
  const tmp = `${AUTH_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(payload, null, 2), "utf-8");
  await fs.rename(tmp, AUTH_FILE);
}

function signToken(payload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
}

export function createSessionToken(username: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString(
    "base64url"
  );
  const sig = signToken(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined
): { username: string } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = signToken(payload);
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf-8")
    ) as { u?: string; exp?: number };
    if (!decoded.u || !decoded.exp) return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return { username: decoded.u };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<{ username: string } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function isSecureRequest(request?: Request): boolean {
  if (!request) return process.env.NODE_ENV === "production";
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim() === "https";
  }
  return request.url.startsWith("https://");
}

export function getSessionCookieOptions(request?: Request) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureRequest(request),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

