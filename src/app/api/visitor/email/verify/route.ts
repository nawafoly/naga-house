import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/features/admin/server/auth";
import { sha256 } from "@/features/admin/server/crypto";
import { validPassword, verifyPassword } from "@/features/visitors/server/password";
import { isLoginBlocked, recordLoginFailure, clearLoginFailures } from "@/features/visitors/server/login-limit";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

function result(request: NextRequest, status: "success" | "invalid" | "unavailable") {
  const destination = new URL("/login", request.url);
  destination.searchParams.set("verification", status);
  const response = NextResponse.redirect(destination, 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

/** Browsers and mail security scanners may GET links. GET never consumes tokens. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  if (!token || !TOKEN_PATTERN.test(token)) return result(request, "invalid");
  const destination = new URL("/verify-email", request.url);
  destination.searchParams.set("token", token);
  const response = NextResponse.redirect(destination, 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

/** Email token alone must never activate a password set by somebody else. */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return new Response("Forbidden", { status: 403, headers });
  }
  if (Number(request.headers.get("content-length") || 0) > 2048) {
    return new Response("Payload too large", { status: 413, headers });
  }
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.startsWith("application/x-www-form-urlencoded")) {
    return new Response("Unsupported media type", { status: 415, headers });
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
  } catch {
    return result(request, "invalid");
  }
  if (!token || !TOKEN_PATTERN.test(token) || !validPassword(password)) {
    return result(request, "invalid");
  }
  try {
    const db = getAdminDb();
    const now = new Date().toISOString();
    const tokenHash = await sha256(token);
    const limitKey = "verification:" + tokenHash;
    if (await isLoginBlocked(limitKey)) return result(request, "invalid");
    const row = await db.prepare(`
      SELECT u.id, u.password_hash, u.password_salt, u.password_iterations
      FROM visitor_email_tokens t
      JOIN visitor_email_users u ON u.id = t.visitor_id
      WHERE t.token_hash = ? AND t.purpose = 'verify_email'
        AND t.consumed_at IS NULL AND t.expires_at > ?
        AND u.status = 'active' AND u.email_verified_at IS NULL
      LIMIT 1
    `).bind(tokenHash, now).first<{
      id: string;
      password_hash: string;
      password_salt: string;
      password_iterations: number;
    }>();
    if (!row || !(await verifyPassword(password, row))) {
      await recordLoginFailure(limitKey);
      return result(request, "invalid");
    }
    // D1 batch commits both writes together; validity is rechecked for concurrency.
    const changes = await db.batch([
      db.prepare(`
        UPDATE visitor_email_users SET email_verified_at = ?
        WHERE id = ? AND status = 'active' AND email_verified_at IS NULL
          AND EXISTS (
            SELECT 1 FROM visitor_email_tokens
            WHERE visitor_id = ? AND token_hash = ? AND purpose = 'verify_email'
              AND consumed_at IS NULL AND expires_at > ?
          )
      `).bind(now, row.id, row.id, tokenHash, now),
      db.prepare(`
        UPDATE visitor_email_tokens SET consumed_at = ?
        WHERE visitor_id = ? AND token_hash = ? AND purpose = 'verify_email'
          AND consumed_at IS NULL AND expires_at > ?
          AND EXISTS (
            SELECT 1 FROM visitor_email_users
            WHERE id = ? AND status = 'active' AND email_verified_at IS NOT NULL
          )
      `).bind(now, row.id, tokenHash, now, row.id),
    ]);
    if (changes[0]?.meta?.changes !== 1 || changes[1]?.meta?.changes !== 1) {
      return result(request, "invalid");
    }
    await clearLoginFailures(limitKey);
    return result(request, "success");
  } catch {
    return result(request, "unavailable");
  }
}
