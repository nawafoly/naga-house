/** Only known QA worker hostnames are excluded from indexing. */
const stagingHostnames = new Set([
  "naga-house-staging.housenaga95.workers.dev",
  "naga-house-staging.nagahouse3.workers.dev",
]);

/** Exact host allowlist; never match production or similar-looking domains. */
export function stagingRobotsHeader(hostname: string): string | null {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  return stagingHostnames.has(normalized) ? "noindex, nofollow" : null;
}
