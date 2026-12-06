import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const route = read("../src/app/api/visitor/email/reset/confirm/route.ts");
const pattern = new RegExp("db\\.prepare\\(\\x60([\\s\\S]*?)\\x60\\)\\.bind\\(", "g");
const sql = [...route.matchAll(pattern)].map((match) => match[1]);
assert.equal(sql.length, 5, "expect one SELECT and four atomic write statements");
const [, passwordSql, consumeSql, sessionsSql, revokeTokensSql] = sql;
const now = "2026-12-06T12:00:00.000Z";
const expiry = "2026-12-06T12:30:00.000Z";

function setup({ unverified = true } = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  db.exec(read("../migrations/0003_visitor_email_auth.sql"));
  db.prepare("INSERT INTO visitor_email_users (id,email,display_name,password_hash,password_salt,password_iterations,email_verified_at) VALUES (?,?,?,?,?,?,?)")
    .run("visitor", "test@example.test", "Test", "old", "old-salt", 600000, unverified ? null : "2026-11-01T00:00:00.000Z");
  db.prepare("INSERT INTO visitor_email_tokens (id,visitor_id,purpose,token_hash,expires_at) VALUES (?,?,?,?,?)")
    .run("reset", "visitor", "reset_password", "reset-token", expiry);
  db.prepare("INSERT INTO visitor_email_tokens (id,visitor_id,purpose,token_hash,expires_at) VALUES (?,?,?,?,?)")
    .run("verify", "visitor", "verify_email", "verify-token", expiry);
  db.prepare("INSERT INTO visitor_email_sessions (id,visitor_id,token_hash,expires_at) VALUES (?,?,?,?)")
    .run("session", "visitor", "session-token", expiry);
  return db;
}

function apply(db, hash = "reset-token") {
  db.exec("BEGIN");
  try {
    const affected = [
      db.prepare(passwordSql).run("new-hash", "new-salt", 600000, now, "visitor", "visitor", hash, now).changes,
      db.prepare(consumeSql).run(now, "visitor", hash, now).changes,
      db.prepare(sessionsSql).run(now, "visitor", "visitor", hash, now).changes,
      db.prepare(revokeTokensSql).run(now, "visitor", "visitor", hash, now).changes,
    ];
    db.exec("COMMIT");
    return affected;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

test("recovery updates password, verifies pending email, revokes sessions and tokens", () => {
  const db = setup();
  try {
    assert.deepEqual(apply(db), [1, 1, 1, 1]);
    const user = db.prepare("SELECT password_hash,email_verified_at FROM visitor_email_users").get();
    assert.equal(user.password_hash, "new-hash");
    assert.equal(user.email_verified_at, now);
    assert.equal(db.prepare("SELECT revoked_at FROM visitor_email_sessions").get().revoked_at, now);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM visitor_email_tokens WHERE consumed_at IS NULL").get().n, 0);
    assert.deepEqual(apply(db), [0, 0, 0, 0]);
  } finally { db.close(); }
});

test("wrong recovery token never changes password", () => {
  const db = setup();
  try {
    const result = apply(db, "wrong-token");
    assert.equal(result[0], 0);
    assert.deepEqual(result, [0, 0, 0, 0]);
    assert.equal(db.prepare("SELECT password_hash FROM visitor_email_users").get().password_hash, "old");
  } finally { db.close(); }
});

test("recovery resets an existing verified user without clearing verified status", () => {
  const db = setup({ unverified: false });
  try {
    assert.equal(apply(db)[0], 1);
    assert.equal(db.prepare("SELECT email_verified_at FROM visitor_email_users").get().email_verified_at, "2026-11-01T00:00:00.000Z");
  } finally { db.close(); }
});

test("recovery HTTP flow rejects cross-origin and provides one-use semantics", () => {
  assert.match(route, /request\.headers\.get\("origin"\)/);
  assert.match(route, /await isLoginBlocked\(limitKey\)/);
  assert.match(route, /await db\.batch\(\[/);
  assert.match(route, /purpose = 'reset_password'/);
  assert.match(route, /consumed_at IS NULL/);
  assert.match(route, /results\[0\]\?\.meta\?\.changes !== 1/);
  const requestRoute = read("../src/app/api/visitor/email/reset/request/route.ts");
  assert.match(requestRoute, /recordLoginFailure\(limitKey\)/);
  assert.match(requestRoute, /sendPasswordResetEmail\(email, url\.toString\(\)\)/);
  assert.match(read("../src/app/login/page.tsx"), /href="\/forgot-password"/);
});
