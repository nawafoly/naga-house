import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/features/admin/server/auth";
import { randomToken, sha256 } from "@/features/admin/server/crypto";
import { isLoginBlocked, recordLoginFailure } from "@/features/visitors/server/login-limit";
import { emailSenderConfig, sendPasswordResetEmail } from "@/features/visitors/server/send-verification";

const headers = { "Cache-Control": "no-store" };
const generic = () => NextResponse.json({
  success: true,
  message: "إذا كان البريد مؤهلاً، ستصلك تعليمات استعادة الحساب.",
}, { headers });
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return new Response("Forbidden", { status: 403, headers });
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return new Response("Unsupported media type", { status: 415, headers });
  }
  if (Number(request.headers.get("content-length") || 0) > 2048) {
    return new Response("Payload too large", { status: 413, headers });
  }
  let email: string;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > 2048) {
      return new Response("Payload too large", { status: 413, headers });
    }
    const data: unknown = JSON.parse(body);
    if (!data || typeof data !== "object" || Array.isArray(data)) return generic();
    const value = (data as Record<string, unknown>).email;
    email = typeof value === "string" ? value.trim().toLowerCase() : "";
  } catch { return generic(); }
  if (email.length < 5 || email.length > 254 || !emailPattern.test(email)) return generic();

  const limitKey = "recovery:" + email;
  try {
    if (await isLoginBlocked(limitKey)) return generic();
    emailSenderConfig();
    const db = getAdminDb();
    const user = await db.prepare(
      "SELECT id FROM visitor_email_users WHERE email = ? COLLATE NOCASE AND status = 'active' LIMIT 1"
    ).bind(email).first<{ id: string }>();
    // Always respond identically, including for Google-only and unknown addresses.
    if (!user) return generic();
    const token = randomToken();
    const now = new Date().toISOString();
    const expiry = new Date(Date.now() + 30 * 60_000).toISOString();
    await db.prepare(
      "INSERT INTO visitor_email_tokens (id, visitor_id, purpose, token_hash, expires_at) VALUES (?, ?, 'reset_password', ?, ?)"
    ).bind(crypto.randomUUID(), user.id, await sha256(token), expiry).run();
    const url = new URL("/reset-password", request.url);
    url.searchParams.set("token", token);
    // Count every sent message toward the per-email 15-minute throttle.
    await recordLoginFailure(limitKey);
    await sendPasswordResetEmail(email, url.toString());
    return generic();
  } catch {
    return NextResponse.json({ error: "SERVICE_UNAVAILABLE" }, { status: 503, headers });
  }
}
