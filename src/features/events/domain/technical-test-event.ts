/** Prevent staging QA fixtures from advertising a real ticket checkout. */
export function isTechnicalTestEvent(slug: string): boolean {
  return slug === "naga-publish-cycle-20261208";
}
