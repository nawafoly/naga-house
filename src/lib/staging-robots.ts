/** Exact workers.dev QA/prelaunch hostnames are excluded from indexing.
 * The real production custom domain is deliberately not listed here. */
const stagingHostnames = new Set([
  "naga-house.housenaga95.workers.dev",
  "naga-house-staging.housenaga95.workers.dev",
  "naga-house-staging.nagahouse3.workers.dev",
]);

/** Exact host allowlist: hide worker previews, not a future approved custom domain. */
export function stagingRobotsHeader(hostname: string): string | null {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  return stagingHostnames.has(normalized) ? "noindex, nofollow" : null;
}
