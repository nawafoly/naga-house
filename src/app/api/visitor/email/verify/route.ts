import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/features/admin/server/auth";
import { sha256 } from "@/features/admin/server/crypto";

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

/** Only a deliberate same-origin form POST may confirm an email address. */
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
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > 2048) {
      return new Response("Payload too large", { status: 413, headers });
    }
    token = new URLSearchParams(body).get("token");
  } catch {
    return result(request, "invalid");
  }
  if (!token || !TOKEN_PATTERN.test(token)) return result(request, "invalid");
  try {
    const db = getAdminDb();
    const now = new Date().toISOString();
    const row = await db.prepare(`UPDATE visitor_email_tokens SET consumed_at = ?
      WHERE token_hash = ? AND purpose = 'verify_email'
        AND consumed_at IS NULL AND expires_at > ?
      RETURNING visitor_id`).bind(now, await sha256(token), now).first<{ visitor_id: string }>();
    if (!row) return result(request, "invalid");
    await db.prepare(`UPDATE visitor_email_users
      SET email_verified_at = COALESCE(email_verified_at, ?)
      WHERE id = ? AND status = 'active'`).bind(now, row.visitor_id).run();
    return result(request, "success");
  } catch {
    return result(request, "unavailable");
  }
}
