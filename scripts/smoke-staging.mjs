/**
 * Read-only, anonymous smoke checks for the dedicated NAGA HOUSE staging host.
 * No login, no cookies, no POST requests, no D1 mutations.
 *
 * Usage: node scripts/smoke-staging.mjs
 */
const base = "https://naga-house-staging.housenaga95.workers.dev";
let failed = 0;

async function inspect(path, expectedStatus, options = {}) {
  const response = await fetch(new URL(path, base), {
    method: "GET",
    redirect: "manual",
    cache: "no-store",
    headers: { "User-Agent": "NAGA-HOUSE-Staging-Smoke-Test/1.0" },
  });
  const statusOk = response.status === expectedStatus;
  const robots = response.headers.get("x-robots-tag") ?? "";
  const csp = response.headers.get("content-security-policy") ?? "";
  const robotsOk = !options.robots || /(?:^|[,\s])noindex(?:[,\s]|$)/i.test(robots);
  const cspOk = !options.security || csp.includes("frame-ancestors 'none'");
  const location = response.headers.get("location") ?? "";
  const redirectOk = !options.redirectTo || location.includes(options.redirectTo);

  const ok = statusOk && robotsOk && cspOk && redirectOk;
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"} ${path}: HTTP ${response.status}${options.robots ? ` | robots=${robots || "MISSING"}` : ""}${options.security ? ` | CSP=${cspOk ? "OK" : "MISSING"}` : ""}${options.redirectTo ? ` | location=${location || "MISSING"}` : ""}`);
}

const checks = [
  ["/", 200, { robots: true, security: true }],
  ["/events", 200, { robots: true, security: true }],
  ["/categories", 200, { robots: true, security: true }],
  ["/privacy", 200, { robots: true, security: true }],
  ["/terms", 200, { robots: true, security: true }],
  ["/login", 200, { security: true }],
  ["/admin/login", 200, { security: true }],
  ["/account", 307, { redirectTo: "/login" }],
  ["/admin/events", 307, { redirectTo: "/admin/login" }],
  ["/events/naga-publish-cycle-20261208", 404, { robots: true }],
  ["/events/the-goats-jeddah-2026", 200, { robots: true }],
  // Owner-approved real event, publicly published in Staging on Dec 10.
  ["/events/new-year-gala-dinner-rixos-obhur-jeddah-2026", 200, { robots: true, security: true }],
];

for (const [path, expectedStatus, options] of checks) {
  try {
    await inspect(path, expectedStatus, options);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${path}: ${error instanceof Error ? error.message : "network error"}`);
  }
}

if (failed) {
  console.error(`STAGING_SMOKE_FAILED: ${failed} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log("STAGING_SMOKE_PASSED");
}
