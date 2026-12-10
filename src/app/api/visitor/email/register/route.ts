import { NextRequest, NextResponse } from "next/server";
import { publicEmailSignupEnabled } from "@/features/visitors/email-signup-policy";
import { getAdminDb } from "@/features/admin/server/auth";
import { randomToken, sha256 } from "@/features/admin/server/crypto";
import { hashPassword, validPassword, verifyPassword } from "@/features/visitors/server/password";
import { isLoginBlocked, recordLoginFailure } from "@/features/visitors/server/login-limit";
import { emailSenderConfig, sendVerificationEmail } from "@/features/visitors/server/send-verification";

const headers = { "Cache-Control": "no-store" };
const generic = () => NextResponse.json({ success: true, message: "إذا كان البريد مؤهلاً، ستصلك تعليمات التأكيد." }, { headers });
const LIMIT = 4096;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  if (!publicEmailSignupEnabled) {
    return NextResponse.json({ error: "EMAIL_SIGNUP_PAUSED" }, { status: 503, headers });
  }
  if (request.headers.get("origin") !== request.nextUrl.origin) return new Response("Forbidden", { status: 403, headers });
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return new Response("Unsupported media type", { status: 415, headers });
  if (Number(request.headers.get("content-length") || 0) > LIMIT) return new Response("Payload too large", { status: 413, headers });
  let input: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > LIMIT) return new Response("Payload too large", { status: 413, headers });
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return new Response("Invalid request", { status: 400, headers });
    input = value as Record<string, unknown>;
  } catch { return new Response("Invalid request", { status: 400, headers }); }
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 80) : "";
  if (email.length < 5 || email.length > 254 || !emailPattern.test(email) || !name || !validPassword(input.password)) {
    return new Response("Invalid details", { status: 400, headers });
  }
  const limitKey = `registration:${email}`;
  // Diagnostic stage labels are fixed literals; never log identities or submitted data.
  let failureStage = "rate_limit";
  try {
    if (await isLoginBlocked(limitKey)) return generic();
    // Do not leave an unverified user record when email sending is not configured.
    failureStage = "sender_configuration";
    emailSenderConfig();
    failureStage = "google_identity_lookup";
    const db = getAdminDb();
    const google = await db.prepare("SELECT id FROM visitor_users WHERE email = ? COLLATE NOCASE LIMIT 1").bind(email).first<{ id: string }>();
    if (google) return generic(); // Never automatically link Google and password identities.
    failureStage = "email_identity_lookup";
    const existing = await db.prepare(`SELECT id, email_verified_at, password_hash, password_salt, password_iterations
      FROM visitor_email_users WHERE email = ? COLLATE NOCASE LIMIT 1`)
      .bind(email).first<{
        id: string;
        email_verified_at: string | null;
        password_hash: string;
        password_salt: string;
        password_iterations: number;
      }>();
    if (existing?.email_verified_at) return generic();
    // Repeated registration must prove knowledge of the original pending password.
    // Otherwise a third party could trigger verification links for an account they do not control.
    if (existing && !(await verifyPassword(input.password, existing))) {
      failureStage = "rate_limit_update";
      await recordLoginFailure(limitKey);
      return generic();
    }
    if (!existing) {
      failureStage = "password_hash";
      const hashed = await hashPassword(input.password);
      failureStage = "email_identity_insert";
      await db.prepare(`INSERT OR IGNORE INTO visitor_email_users
        (id,email,display_name,password_hash,password_salt,password_iterations)
        VALUES (?,?,?,?,?,?)`).bind(crypto.randomUUID(), email, name, hashed.password_hash, hashed.password_salt, hashed.password_iterations).run();
    }
    failureStage = "email_identity_readback";
    const user = await db.prepare("SELECT id,email_verified_at FROM visitor_email_users WHERE email = ? COLLATE NOCASE LIMIT 1")
      .bind(email).first<{ id: string; email_verified_at: string | null }>();
    if (!user || user.email_verified_at) return generic();
    // Opaque one-use token; database stores SHA-256 digest only.
    const token = randomToken();
    const id = crypto.randomUUID();
    const expiry = new Date(Date.now() + 30 * 60_000).toISOString();
    failureStage = "verification_token_insert";
    await db.prepare("INSERT INTO visitor_email_tokens (id,visitor_id,purpose,token_hash,expires_at) VALUES (?,?,'verify_email',?,?)")
      .bind(id, user.id, await sha256(token), expiry).run();
    const url = new URL("/api/visitor/email/verify", request.url);
    url.searchParams.set("token", token);
    failureStage = "email_send";
    await sendVerificationEmail(email, url.toString());
    failureStage = "rate_limit_update";
    await recordLoginFailure(limitKey);
    return generic();
  } catch {
    // The provider and D1 errors can include secrets, query text or user data.
    // Only emit an allowlisted stage, never the error or request payload.
    console.error("NAGA_EMAIL_REGISTER_FAILURE", failureStage);
    return NextResponse.json({ error: "SERVICE_UNAVAILABLE" }, { status: 503, headers });
  }
}
