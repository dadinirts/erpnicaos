import crypto from "node:crypto";
import { NextResponse } from "next/server";

export const ADMIN_COOKIE_NAME = "erpnicaos_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getAdminToken(): string | null {
  const token = process.env.ADMIN_TOKEN?.trim();
  return token && token.length > 0 ? token : null;
}

function getSessionSecret(): string | null {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) return explicit;
  // Fall back to ADMIN_TOKEN hashed if SESSION_SECRET is unset (still secret & deterministic)
  const adminToken = getAdminToken();
  if (!adminToken) return null;
  return crypto.createHash("sha256").update(`erpnicaos:${adminToken}`).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createSessionCookieValue(): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `admin.${exp}`;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionCookieValue(value: string | undefined): boolean {
  if (!value) return false;
  const secret = getSessionSecret();
  if (!secret) return false;
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  const [role, expStr, sig] = parts;
  if (role !== "admin") return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const payload = `${role}.${expStr}`;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return safeEqual(sig, expectedSig);
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const cookies = cookieHeader.split(";");
  for (const part of cookies) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export function isAdminPasswordValid(candidate: string): boolean {
  const expected = getAdminToken();
  if (!expected) return false;
  return safeEqual(candidate.trim(), expected);
}

export function isAuthenticatedRequest(request: Request): boolean {
  // 1. Bearer token header support (for scripts, CI, or API clients)
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (isAdminPasswordValid(token)) return true;
  }

  // 2. Signed httpOnly session cookie (for browser /admin/** dashboard)
  const cookieVal = parseCookieHeader(
    request.headers.get("cookie"),
    ADMIN_COOKIE_NAME
  );
  return verifySessionCookieValue(cookieVal);
}

export function requireAdmin(request: Request): NextResponse | null {
  if (isAuthenticatedRequest(request)) return null;
  return NextResponse.json(
    { error: "No autorizado. Se requiere sesión administrativa." },
    { status: 401 }
  );
}
