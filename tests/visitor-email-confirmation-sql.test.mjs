import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const route = read("../src/app/api/visitor/email/verify/route.ts");
const preparePattern = new RegExp("db\\.prepare\\(\\x60([\\s\\S]*?)\\x60\\)\\.bind\\(", "g");
const statements = [...route.matchAll(preparePattern)].map((m) => m[1]);
assert.equal(statements.length, 3, "verification SELECT and two UPDATEs are covered");
const [, activateSql, consumeSql] = statements;
const NOW = "2026-12-06T12:00:00.000Z";
const FUTURE = "2026-12-06T12:30:00.000Z";
const PAST = "2026-12-06T11:30:00.000Z";

function setup({ purpose = "verify_email", expiry = FUTURE, status = "active" } = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(read("../migrations/0003_visitor_email_auth.sql"));
  db.prepare("INSERT INTO visitor_email_users (id, email, display_name, password_hash, password_salt, password_iterations, status) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run("user-1", "user@example.test", "Test", "hash", "salt", 600000, status);
  db.prepare("INSERT INTO visitor_email_tokens (id, visitor_id, purpose, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)")
    .run("token-1", "user-1", purpose, "token-hash", expiry);
  return db;
}
function batch(db, time = NOW) {
  db.exec("BEGIN");
  try {
    const first = db.prepare(activateSql).run(time, "user-1", "user-1", "token-hash", time);
    const second = db.prepare(consumeSql).run(time, "user-1", "token-hash", time, "user-1");
    db.exec("COMMIT");
    return [first.changes, second.changes];
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function state(db) {
  return {
    verified: db.prepare("SELECT email_verified_at FROM visitor_email_users WHERE id = ?").get("user-1").email_verified_at,
    consumed: db.prepare("SELECT consumed_at FROM visitor_email_tokens WHERE id = ?").get("token-1").consumed_at,
  };
}

test("confirmation activates account and consumes token once", () => {
  const db = setup();
  try {
    assert.deepEqual(batch(db), [1, 1]);
    assert.deepEqual(state(db), { verified: NOW, consumed: NOW });
    assert.deepEqual(batch(db), [0, 0], "replay must not mutate either table");
  } finally { db.close(); }
});
test("expired token cannot activate account", () => {
  const db = setup({ expiry: PAST });
  try {
    assert.deepEqual(batch(db), [0, 0]);
    assert.deepEqual(state(db), { verified: null, consumed: null });
  } finally { db.close(); }
});
test("disabled account cannot activate", () => {
  const db = setup({ status: "disabled" });
  try {
    assert.deepEqual(batch(db), [0, 0]);
    assert.deepEqual(state(db), { verified: null, consumed: null });
  } finally { db.close(); }
});
test("password reset token cannot confirm email", () => {
  const db = setup({ purpose: "reset_password" });
  try {
    assert.deepEqual(batch(db), [0, 0]);
    assert.deepEqual(state(db), { verified: null, consumed: null });
  } finally { db.close(); }
});
