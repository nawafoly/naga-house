import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const config = readFileSync(new URL("../cloudflare.config.ts", import.meta.url), "utf8");
const mail = readFileSync(new URL("../src/features/visitors/server/send-verification.ts", import.meta.url), "utf8");

test("all outbound-email secrets used by app are declared as worker secret bindings", () => {
  for (const secret of ["RESEND_API_KEY", "AUTH_EMAIL_FROM"]) {
    assert.match(mail, new RegExp("bindings\\." + secret));
    assert.match(config, new RegExp(secret + ": bindings\\.secret\\(\\)"));
  }
});
