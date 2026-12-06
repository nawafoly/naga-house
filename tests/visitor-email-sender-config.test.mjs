import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("registration fails closed before D1 writes when outbound email is unconfigured", () => {
  const route = read("../src/app/api/visitor/email/register/route.ts");
  assert.match(route, /import \{ emailSenderConfig, sendVerificationEmail \}/);
  const sender = route.indexOf("    emailSenderConfig();");
  const db = route.indexOf("    const db = getAdminDb();");
  const firstWrite = route.indexOf("INSERT OR IGNORE INTO visitor_email_users");
  assert.ok(sender > 0 && db > sender && firstWrite > db,
    "sender config must be checked before fetching or writing email user records");
});

test("mail helper requires both API key and sender without exposing secrets", () => {
  const helper = read("../src/features/visitors/server/send-verification.ts");
  assert.match(helper, /export function emailSenderConfig/);
  assert.match(helper, /EMAIL_PROVIDER_NOT_CONFIGURED/);
  assert.match(helper, /RESEND_API_KEY/);
  assert.match(helper, /AUTH_EMAIL_FROM/);
  assert.match(helper, /const \{ apiKey, from \} = emailSenderConfig\(\)/);
});
