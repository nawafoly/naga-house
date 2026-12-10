import { getAdminDb } from "@/features/admin/server/auth";
import { sha256 } from "@/features/admin/server/crypto";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const stamp = (ms: number) => new Date(ms).toISOString();
const identity = (email: string) => sha256(email.trim().toLowerCase());

export async function isLoginBlocked(email: string): Promise<boolean> {
  const key = await identity(email);
  const row = await getAdminDb().prepare(`
    SELECT blocked_until FROM visitor_email_login_attempts WHERE identity_hash = ?
  `).bind(key).first<{ blocked_until: string | null }>();
  return !!row?.blocked_until && row.blocked_until > stamp(Date.now());
}

/** Single atomic D1 statement; subsequent failures cannot shorten an active block. */
export async function recordLoginFailure(email: string): Promise<void> {
  const key = await identity(email);
  const now = Date.now();
  const current = stamp(now);
  const cutoff = stamp(now - WINDOW_MS);
  const blocked = stamp(now + WINDOW_MS);
  await getAdminDb().prepare(`
    INSERT INTO visitor_email_login_attempts
      (identity_hash, failed_count, window_started_at, blocked_until)
    VALUES (?, 1, ?, NULL)
    ON CONFLICT(identity_hash) DO UPDATE SET
      failed_count = CASE
        WHEN blocked_until IS NOT NULL AND blocked_until > ? THEN failed_count
        WHEN window_started_at < ? THEN 1
        ELSE failed_count + 1 END,
      window_started_at = CASE
        WHEN blocked_until IS NOT NULL AND blocked_until > ? THEN window_started_at
        WHEN window_started_at < ? THEN excluded.window_started_at
        ELSE window_started_at END,
      blocked_until = CASE
        WHEN blocked_until IS NOT NULL AND blocked_until > ? THEN blocked_until
        WHEN window_started_at < ? THEN NULL
        WHEN failed_count + 1 >= ? THEN ?
        ELSE NULL END
  `).bind(key, current, current, cutoff, current, cutoff,
          current, cutoff, MAX_FAILURES, blocked).run();
}

export async function clearLoginFailures(email: string): Promise<void> {
  await getAdminDb().prepare(`
    DELETE FROM visitor_email_login_attempts WHERE identity_hash = ?
  `).bind(await identity(email)).run();
}
