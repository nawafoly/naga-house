import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hashPassword, verifyPassword } from "../src/features/visitors/server/password.ts";

const source = readFileSync(new URL("../src/features/visitors/server/password.ts", import.meta.url), "utf8");

test("password KDF uses six domain-separated native PBKDF2 stages below Workers cap", () => {
  assert.match(source, /const ITERATIONS = 600_000;/);
  assert.match(source, /const PBKDF2_ROUNDS = 6;/);
  assert.match(source, /PBKDF2_PER_ROUND = ITERATIONS \/ PBKDF2_ROUNDS/);
  assert.match(source, /roundSalt\[roundSalt\.length - 1\] = round/);
});

test("passwords roundtrip with the Cloudflare-compatible staged KDF", async () => {
  const password = "Long-test-password-for-NAGA-2026!";
  const stored = await hashPassword(password);
  assert.equal(stored.password_iterations, 600_000);
  assert.equal(await verifyPassword(password, stored), true);
  assert.equal(await verifyPassword("Wrong-test-password-for-NAGA!", stored), false);
  const other = await hashPassword(password);
  assert.notEqual(stored.password_salt, other.password_salt);
  assert.notEqual(stored.password_hash, other.password_hash);
});
