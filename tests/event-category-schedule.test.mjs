import test from "node:test";
import assert from "node:assert/strict";
import { eventCategoryKeys, getEventCategoryLabel } from "../src/features/events/domain/event-category.ts";
import { getAdminEventSchedule } from "../src/features/admin/domain/event-schedule.ts";

test("comedy appears in the canonical event categories with an Arabic label", () => {
  assert.ok(eventCategoryKeys.includes("comedy"));
  assert.equal(getEventCategoryLabel("comedy"), "كوميديا");
});

test("admin list uses the schedule description when precise start is unknown", () => {
  assert.equal(
    getAdminEventSchedule(null, "الخميس 12 نوفمبر، فتح الأبواب 8:30 مساءً"),
    "الخميس 12 نوفمبر، فتح الأبواب 8:30 مساءً",
  );
  const expectedTime = new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Riyadh",
  }).format(new Date("2026-12-31T16:00:00.000Z"));
  assert.equal(getAdminEventSchedule("2026-12-31T16:00:00.000Z", null), expectedTime);
  assert.match(expectedTime, /ديسمبر/);
  assert.equal(getAdminEventSchedule("bad legacy date", null), "bad legacy date");
  assert.equal(getAdminEventSchedule(null, "  "), "غير محدد");
});
