import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/features/admin/server/auth";
import { sha256 } from "@/features/admin/server/crypto";
import { hashPassword, validPassword } from "@/features/visitors/server/password";
import { isLoginBlocked, recordLoginFailure, clearLoginFailures } from "@/features/visitors/server/login-limit";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
function result(request: NextRequest, status: "success" | "invalid" | "unavailable") {
  const url = new URL("/login", request.url);
  url.searchParams.set("recovery", status);
  const response = NextResponse.redirect(url, 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return new Response("Forbidden", { status: 403, headers });
  }
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return new Response("Unsupported media type", { status: 415, headers });
  }
  if (Number(request.headers.get("content-length") || 0) > 2048) {
    return new Response("Payload too large", { status: 413, headers });
  }
  let token: string | null;
  let password: string | null;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > 2048) {
      return new Response("Payload too large", { status: 413, headers });
    }
    const form = new URLSearchParams(body);
    token = form.get("token");
    password = form.get("password");
  } catch { return result(request, "invalid"); }
  if (!token || !TOKEN_PATTERN.test(token) || !validPassword(password)) {
    return result(request, "invalid");
  }

  try {
    const db = getAdminDb();
    const now = new Date().toISOString();
    const tokenHash = await sha256(token);
    const limitKey = "reset:" + tokenHash;
    if (await isLoginBlocked(limitKey)) return result(request, "invalid");
    const row = await db.prepare(`
      SELECT u.id
      FROM visitor_email_tokens t
      JOIN visitor_email_users u ON u.id = t.visitor_id
      WHERE t.token_hash = ? AND t.purpose = 'reset_password'
        AND t.consumed_at IS NULL AND t.expires_at > ?
        AND u.status = 'active'
      LIMIT 1
    `).bind(tokenHash, now).first<{ id: string }>();
    if (!row) {
      await recordLoginFailure(limitKey);
      return result(request, "invalid");
    }
    const hashed = await hashPassword(password);
    // All three updates commit or roll back together in a D1 batch.
    // Mailbox ownership also activates a previously pending, unverified account.
    const results = await db.batch([
      db.prepare(`
        UPDATE visitor_email_users
        SET password_hash = ?, password_salt = ?, password_iterations = ?,
            email_verified_at = COALESCE(email_verified_at, ?)
        WHERE id = ? AND status = 'active'
          AND EXISTS (
            SELECT 1 FROM visitor_email_tokens
            WHERE visitor_id = ? AND token_hash = ? AND purpose = 'reset_password'
              AND consumed_at IS NULL AND expires_at > ?
          )
      `).bind(hashed.password_hash, hashed.password_salt, hashed.password_iterations,
        now, row.id, row.id, tokenHash, now),
      db.prepare(`
        UPDATE visitor_email_tokens SET consumed_at = ?
        WHERE visitor_id = ? AND token_hash = ? AND purpose = 'reset_password'
          AND consumed_at IS NULL AND expires_at > ?
      `).bind(now, row.id, tokenHash, now),
      db.prepare(`
        UPDATE visitor_email_sessions SET revoked_at = ?
        WHERE visitor_id = ? AND revoked_at IS NULL
          AND EXISTS (SELECT 1 FROM visitor_email_tokens
            WHERE visitor_id = ? AND token_hash = ? AND purpose = 'reset_password'
              AND consumed_at = ?)
      `).bind(now, row.id, row.id, tokenHash, now),
      db.prepare(`
        UPDATE visitor_email_tokens SET consumed_at = ?
        WHERE visitor_id = ? AND purpose IN ('verify_email', 'reset_password')
          AND consumed_at IS NULL
          AND EXISTS (SELECT 1 FROM visitor_email_tokens
            WHERE visitor_id = ? AND token_hash = ? AND purpose = 'reset_password'
              AND consumed_at = ?)
      `).bind(now, row.id, row.id, tokenHash, now),
    ]);
    if (results[0]?.meta?.changes !== 1 || results[1]?.meta?.changes !== 1) {
      return result(request, "invalid");
    }
    await clearLoginFailures(limitKey);
    return result(request, "success");
  } catch {
    return result(request, "unavailable");
  }
}
