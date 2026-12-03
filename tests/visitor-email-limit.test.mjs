import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("login limit SQL does not shorten an active lockout", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(source("../migrations/0001_admin_foundation.sql"));
    db.exec(source("../migrations/0002_visitor_google.sql"));
    db.exec(source("../migrations/0003_visitor_email_auth.sql"));
    const moduleSource = source("../src/features/visitors/server/login-limit.ts");
    const sql = moduleSource.match(/INSERT INTO visitor_email_login_attempts[\s\S]*?ELSE NULL END/);
    assert.ok(sql, "atomic upsert statement exists");
    const stmt = db.prepare(sql[0]);
    const now = new Date("2026-12-03T12:00:00.000Z").toISOString();
    const cutoff = new Date("2026-12-03T11:45:00.000Z").toISOString();
    const blocked = new Date("2026-12-03T12:15:00.000Z").toISOString();
    const run = () => stmt.run("hash", now, now, cutoff, now, cutoff, now, cutoff, 5, blocked);
    for (let i=0; i<5; i++) run();
    let row = db.prepare("SELECT failed_count,blocked_until FROM visitor_email_login_attempts").get();
    assert.equal(row.failed_count,5);
    assert.equal(row.blocked_until,blocked);
    run();
    row = db.prepare("SELECT failed_count,blocked_until FROM visitor_email_login_attempts").get();
    assert.equal(row.blocked_until,blocked);
    assert.equal(row.failed_count,5);
  } finally { db.close(); }
});
