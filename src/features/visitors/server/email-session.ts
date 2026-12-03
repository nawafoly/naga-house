import { getAdminDb } from "@/features/admin/server/auth";
import { randomToken, sha256 } from "@/features/admin/server/crypto";

const SESSION_SECONDS = 60 * 60 * 24 * 7;

export const EMAIL_SESSION_COOKIE = "naga_visitor_email_session";

export type EmailVisitor = {
  id: string;
  email: string;
  display_name: string;
};

export async function createEmailSession(
  visitorId: string
): Promise<string> {
  const db = getAdminDb();

  const token = randomToken();
  const tokenHash = await sha256(token);

  const expiresAt = new Date(
    Date.now() + SESSION_SECONDS * 1000
  ).toISOString();

  await db.prepare(`
    INSERT INTO visitor_email_sessions
      (id, visitor_id, token_hash, expires_at)
    VALUES (?, ?, ?, ?)
  `)
    .bind(crypto.randomUUID(), visitorId, tokenHash, expiresAt)
    .run();

  return token;
}

export async function emailVisitorByToken(
  token: string | undefined
): Promise<EmailVisitor | null> {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return null;
  }

  const db = getAdminDb();

  return db.prepare(`
    SELECT u.id, u.email, u.display_name
    FROM visitor_email_sessions s
    JOIN visitor_email_users u ON u.id = s.visitor_id
    WHERE s.token_hash = ?
      AND s.revoked_at IS NULL
      AND s.expires_at > ?
      AND u.email_verified_at IS NOT NULL
      AND u.status = 'active'
    LIMIT 1
  `)
    .bind(await sha256(token), new Date().toISOString())
    .first<EmailVisitor>();
}

export async function revokeEmailSession(
  token: string | undefined
): Promise<void> {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return;
  }

  await getAdminDb().prepare(`
    UPDATE visitor_email_sessions
    SET revoked_at = ?
    WHERE token_hash = ?
      AND revoked_at IS NULL
  `)
    .bind(new Date().toISOString(), await sha256(token))
    .run();
}

export function emailSessionMaxAge(): number {
  return SESSION_SECONDS;
}
