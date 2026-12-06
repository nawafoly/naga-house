import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync(new URL("../src/app/api/visitor/email/register/route.ts", import.meta.url), "utf8");

test("pending registration requires the previously chosen password before resending email", () => {
  assert.match(route, /password_hash, password_salt, password_iterations/);
  assert.match(route, /verifyPassword\(input\.password, existing\)/);
  const check = route.indexOf("verifyPassword(input.password, existing)");
  const token = route.indexOf("const token = randomToken()");
  assert.ok(check > 0 && token > check, "reject mismatching password before issuing token");
});

test("repeat registration with a mismatched password does not disclose account existence", () => {
  assert.match(route, /if \(existing && !\(await verifyPassword\(input\.password, existing\)\)\) \{\s*(?:failureStage = "rate_limit_update";\s*)?await recordLoginFailure\(limitKey\);\s*return generic\(\);/);
  assert.match(route, /if \(existing\?\.email_verified_at\) return generic\(\)/);
  assert.match(route, /if \(google\) return generic\(\)/);
});
