/**
 * Anonymous, read-only checks for a newly deployed, isolated Production Worker.
 * No OAuth callback, no session creation, and no POST / D1 mutation.
 * Run only after Production has been explicitly deployed.
 */
const base = "https://naga-house.housenaga95.workers.dev";
let failures = 0;

async function inspect(path, expectedStatus, opts = {}) {
  const response = await fetch(new URL(path, base), {
    method: "GET", redirect: "manual", cache: "no-store",
    headers: { "User-Agent": "NAGA-HOUSE-Production-Prelaunch-Check/1.0" },
  });
  const robots = response.headers.get("x-robots-tag") ?? "";
  const csp = response.headers.get("content-security-policy") ?? "";
  const location = response.headers.get("location") ?? "";
  const ok = response.status === expectedStatus
    && (!opts.robots || /(?:^|[,\s])noindex(?:[,\s]|$)/i.test(robots))
    && (!opts.security || csp.includes("frame-ancestors 'none'"))
    && (!opts.redirectTo || location.includes(opts.redirectTo));
  console.log(`${ok ? "PASS" : "FAIL"} ${path}: HTTP ${response.status}${opts.robots ? " | noindex=" + /noindex/i.test(robots) : ""}`);
  if (!ok) failures++;
  return response;
}

const pages = [
  ["/", 200, { robots: true, security: true }],
  ["/events", 200, { robots: true, security: true }],
  ["/categories", 200, { robots: true, security: true }],
  ["/privacy", 200, { robots: true, security: true }],
  ["/terms", 200, { robots: true, security: true }],
  ["/login", 200, { security: true }],
  ["/admin/login", 200, { security: true }],
  ["/account", 307, { redirectTo: "/login" }],
  ["/admin/events", 307, { redirectTo: "/admin/login" }],
  ["/events/new-year-gala-dinner-rixos-obhur-jeddah-2026", 404, {}],
];

for (const [path, expected, opts] of pages) {
  try { await inspect(path, expected, opts); }
  catch (error) { failures++; console.error("FAIL " + path + ": " + (error instanceof Error ? error.message : String(error))); }
}

for (const [path, expectedCallback] of [
  ["/api/auth/google/start", "/api/auth/callback/google"],
  ["/api/visitor/google/start", "/api/visitor/google/callback"],
]) {
  try {
    const response = await fetch(new URL(path, base), { method: "GET", redirect: "manual", cache: "no-store" });
    const destination = new URL(response.headers.get("location") ?? "about:blank");
    const actualCallback = destination.searchParams.get("redirect_uri");
    const clientId = destination.searchParams.get("client_id") ?? "";
    const scope = destination.searchParams.get("scope") ?? "";
    const ok = response.status === 307 || response.status === 302;
    const configured = ok
      && destination.hostname === "accounts.google.com"
      && actualCallback === base + expectedCallback
      && clientId.startsWith("991431014730-o24")
      && clientId.endsWith(".apps.googleusercontent.com")
      && scope.includes("openid") && scope.includes("email")
      && (response.headers.get("set-cookie") ?? "").includes("naga_");
    console.log(`${configured ? "PASS" : "FAIL"} ${path}: OAuth redirect ${configured ? "configured" : "invalid"}`);
    if (!configured) failures++;
  } catch (error) { failures++; console.error("FAIL OAuth start: " + (error instanceof Error ? error.message : String(error))); }
}

if (failures) {
  console.error("PRODUCTION_PRELAUNCH_SMOKE_FAILED: " + failures + " check(s)");
  process.exitCode = 1;
} else {
  console.log("PRODUCTION_PRELAUNCH_SMOKE_PASSED");
}
