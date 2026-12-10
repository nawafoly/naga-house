import assert from "node:assert/strict";
import test from "node:test";

import { hasEventTimeElapsed } from "../src/features/events/domain/event-availability.ts";
import { EventService } from "../src/features/events/services/event.service.ts";

const now = Date.parse("2026-12-02T09:00:00+03:00");

test("explicit event end takes precedence over start; boundary is inclusive", () => {
  const event = {
    startAt: "2026-11-30T20:00:00+03:00",
    endAt: "2026-12-02T12:00:00+03:00",
  };
  assert.equal(hasEventTimeElapsed(event, now), false);
  assert.equal(hasEventTimeElapsed(event, Date.parse(event.endAt)), true);
});

test("unknown end permits 24h after start; undated events remain visible", () => {
  const startAt = "2026-12-01T20:00:00+03:00";
  assert.equal(hasEventTimeElapsed({ startAt }, Date.parse("2026-12-02T19:59:59+03:00")), false);
  assert.equal(hasEventTimeElapsed({ startAt }, Date.parse("2026-12-02T20:00:00+03:00")), true);
  assert.equal(hasEventTimeElapsed({}, now), false);
  assert.equal(hasEventTimeElapsed({ startAt: "unknown" }, now), false);
  assert.equal(hasEventTimeElapsed({ startAt }, NaN), false);
});

test("public discovery filters old published events but preserves direct detail lookup", async () => {
  const old = {
    id: "old", slug: "old", status: "published", featured: true,
    category: "music", startAt: "2026-11-12T20:30:00+03:00",
    location: { city: "jeddah", venue: "Old stage" },
  };
  const upcoming = {
    id: "future", slug: "future", status: "published", featured: false,
    category: "theater", startAt: "2099-01-01T20:30:00+03:00",
    location: { city: "jeddah", venue: "Next stage" },
  };
  const undecided = {
    id: "undecided", slug: "undecided", status: "published", featured: false,
    category: "family", scheduleLabel: "قريبًا",
    location: { city: "jeddah", venue: "To be announced" },
  };
  const list = [old, upcoming, undecided];
  const service = new EventService({
    getPublished: async () => list,
    getFeatured: async () => [old],
    searchPublished: async () => list,
    getBySlug: async (slug) => list.find((event) => event.slug === slug) ?? null,
    getAll: async () => list,
  });

  assert.deepEqual((await service.getPublishedEvents()).map((event) => event.slug), ["future", "undecided"]);
  assert.deepEqual((await service.searchPublishedEvents({})).map((event) => event.slug), ["future", "undecided"]);
  assert.deepEqual(await service.getPublishedCategories(), ["family", "theater"]);
  assert.deepEqual((await service.getFeaturedEvents()).map((event) => event.slug), ["future", "undecided"]);
  assert.equal((await service.getEventBySlug("old"))?.slug, "old");
});
