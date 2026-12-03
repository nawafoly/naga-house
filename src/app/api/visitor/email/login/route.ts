import { NextRequest, NextResponse } from "next/server";
import { cookieOptions, getAdminDb } from "@/features/admin/server/auth";
import { validPassword, verifyPassword } from "@/features/visitors/server/password";
import { isLoginBlocked, recordLoginFailure, clearLoginFailures } from "@/features/visitors/server/login-limit";
import {
  createEmailSession,
  EMAIL_SESSION_COOKIE,
  emailSessionMaxAge,
} from "@/features/visitors/server/email-session";

export async function POST(request: NextRequest) {
  const noStore = { "Cache-Control": "no-store" };
  const fail = () => NextResponse.json(
    { error: "INVALID_CREDENTIALS" },
    { status: 401, headers: noStore }
  );

  if (request.headers.get("origin") !== request.nextUrl.origin) {
    return new Response("Forbidden", { status: 403, headers: noStore });
  }

// Do not trust Content-Length; enforce a body cap while streaming.
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return new Response("Unsupported media type", { status: 415, headers: noStore });
  }
  if (Number(request.headers.get("content-length") || 0) > 4096) {
    return new Response("Payload too large", { status: 413, headers: noStore });
  }
  let data: unknown;
  try {
    if (!request.body) return fail();
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > 4096) {
        await reader.cancel();
        return new Response("Payload too large", { status: 413, headers: noStore });
      }
      chunks.push(part.value);
    }
    const buf = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) { buf.set(chunk, offset); offset += chunk.byteLength; }
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buf));
  } catch {
    return fail();
  }

    if (!data || typeof data !== "object") return fail();

  const input = data as Record<string, unknown>;
  const email = typeof input.email === "string"
    ? input.email.trim().toLowerCase()
    : "";

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !validPassword(input.password)
  ) return fail();

  try {
    if (await isLoginBlocked(email)) return fail();

    const user = await getAdminDb().prepare(`
      SELECT id, password_hash, password_salt, password_iterations
      FROM visitor_email_users
      WHERE email = ? COLLATE NOCASE
        AND status = 'active'
        AND email_verified_at IS NOT NULL
      LIMIT 1
    `).bind(email).first<{
      id: string;
      password_hash: string;
      password_salt: string;
      password_iterations: number;
    }>();

    if (!user || !(await verifyPassword(input.password, user))) {
      await recordLoginFailure(email);
      return fail();
    }

    await clearLoginFailures(email);

    const token = await createEmailSession(user.id);
    const response = NextResponse.json(
      { success: true },
      { headers: noStore }
    );

    response.cookies.set(EMAIL_SESSION_COOKIE, token, {
      ...cookieOptions(request.url),
      maxAge: emailSessionMaxAge(),
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "SERVICE_UNAVAILABLE" },
      { status: 503, headers: noStore }
    );
  }
}
