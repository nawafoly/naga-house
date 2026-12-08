import test from "node:test";
import assert from "node:assert/strict";

import nextConfig from "../next.config.ts";

test("all application routes get the browser security baseline", async () => {
  assert.equal(typeof nextConfig.headers, "function");
  const rules = await nextConfig.headers();
  const policy = rules.find((rule) => rule.source === "/:path*");
  assert.ok(policy, "expected an all-path header rule");

  const headers = new Map(policy.headers.map(({ key, value }) => [key.toLowerCase(), value]));
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(headers.get("strict-transport-security"), "max-age=31536000");
  const csp = headers.get("content-security-policy") ?? "";
  assert.match(csp, /(?:^|;\\s*)frame-ancestors 'none'(?:;|$)/);
  assert.match(csp, /(?:^|;\\s*)object-src 'none'(?:;|$)/);
  assert.match(csp, /(?:^|;\\s*)base-uri 'self'(?:;|$)/);
  assert.doesNotMatch(csp, /(?:^|;\\s*)(?:script-src|style-src)\\b/);
  assert.doesNotMatch(headers.get("strict-transport-security"), /includeSubDomains/i);
});
