/**
 * Anonymous, non-mutating Production HTTP differential diagnosis.
 * Prints response metadata and OAuth redirect shapes, never cookie values,
 * secrets, authorization codes or Google OAuth state.
 */
const origin = "https://naga-house.housenaga95.workers.dev";
const paths = ["/", "/events", "/categories", "/privacy", "/terms", "/login", "/admin", "/admin/login", "/admin/events", "/api/events/search", "/api/auth/google/start", "/api/visitor/google/start"];
for (const path of paths) {
  try {
    const response = await fetch(origin + path, {
      method: "GET", redirect: "manual", cache: "no-store",
      headers: { "User-Agent": "NAGA-HOUSE-Prelaunch-Readonly-Diagnostic/1.0", "Accept": "text/html,application/json" },
      signal: AbortSignal.timeout(12000),
    });
    const location = response.headers.get("location");
    let redirectedTo = null;
    let googleOAuthParams = null;
    if (location) {
      const target = new URL(location, origin);
      redirectedTo = target.origin + target.pathname;
      if (target.hostname === "accounts.google.com") {
        googleOAuthParams = {
          clientIdPrefixMatches: (target.searchParams.get("client_id") ?? "").startsWith("991431014730-o24"),
          callbackMatches: (target.searchParams.get("redirect_uri") ?? "").startsWith(origin + "/api/"),
          scopeContainsOpenid: (target.searchParams.get("scope") ?? "").includes("openid"),
        };
      } else {
        const errorName = target.searchParams.get("error");
        if (errorName) googleOAuthParams = { errorClassification: errorName.slice(0, 50) };
      }
    }
    const cookieNames = (response.headers.get("set-cookie") ?? "")
      .split(/,(?=\s*[A-Za-z0-9_-]+=)/)
      .map(v => v.split("=")[0].trim())
      .filter(Boolean);
    const title = response.headers.get("content-type")?.includes("html")
      ? (await response.text()).match(/<title[^>]*>([^<]{0,120})<\/title>/i)?.[1] ?? null
      : null;
    console.log(JSON.stringify({ path, status: response.status,
      type: response.headers.get("content-type")?.split(";")[0] ?? null,
      server: response.headers.get("server"),
      robots: response.headers.get("x-robots-tag"),
      title, redirectedTo, oauth: googleOAuthParams, cookieNames }));
  } catch (err) {
    console.log(JSON.stringify({ path, failed: String(err) }));
  }
}
