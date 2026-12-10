import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { isValidEventDate, scheduleHasExplicitDate, formatSaudiEventDate } from "../src/features/events/domain/event-date.ts";
import { parseDraftEventForm, validateDraftEventForm } from "../src/features/admin/domain/parse-draft-event.ts";
import { hasEventTimeElapsed } from "../src/features/events/domain/event-availability.ts";

function form(overrides = {}) {
  const values = {
    slug: "date-only-event",
    titleAr: "فعالية ذات يوم معروف",
    titleEn: "",
    descriptionAr: "",
    imageUrl: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30",
    category: "music",
    venue: "جدة",
    startAt: "",
    eventDate: "2099-01-12",
    scheduleLabel: "",
    amountFrom: "",
    ticketProvider: "webook",
    ticketUrl: "https://webook.com/ar/sa/experiences/sample",
    ...overrides,
  };
  const result = new FormData();
  for (const [key, value] of Object.entries(values)) result.set(key, value);
  return result;
}

test("calendar dates are real Gregorian days, not fabricated start times", () => {
  assert.equal(isValidEventDate("2024-02-29"), true);
  for (const bad of ["2026-02-29", "2026-04-31", "2026-13-01", "12 نوفمبر 2026", "2026-1-2"]) {
    assert.equal(isValidEventDate(bad), false, bad);
  }
  assert.match(formatSaudiEventDate("2026-11-12"), /نوفمبر/);
});

test("date-only draft automatically preserves the existing schedule-label D1 constraint", () => {
  const data = parseDraftEventForm(form());
  assert.ok(data);
  assert.equal(data.startAt, null);
  assert.equal(data.eventDate, "2099-01-12");
  assert.equal(data.scheduleLabel, "الوقت يحدد لاحقًا");
  assert.equal(parseDraftEventForm(form({ eventDate: "", scheduleLabel: "يحدد لاحقًا" }))?.eventDate, null);
  assert.equal(parseDraftEventForm(form({ startAt: "2099-01-12T19:30", eventDate: "" }))?.eventDate, "2099-01-12");
});

test("known days cannot be buried only in free-text schedules", () => {
  assert.equal(scheduleHasExplicitDate("الخميس 12 نوفمبر 2026، فتح الأبواب 8:30 مساءً"), true);
  assert.equal(scheduleHasExplicitDate("الخميس ١٢ نوفمبر ٢٠٢٦"), true);
  assert.equal(scheduleHasExplicitDate("2026-11-12"), true);
  assert.equal(scheduleHasExplicitDate("موعد يعلن لاحقًا"), false);
  assert.ok(validateDraftEventForm(form({ startAt: "", eventDate: "", scheduleLabel: "الخميس 12 نوفمبر 2026" })).errors.eventDate);
  assert.ok(validateDraftEventForm(form({ startAt: "2099-01-13T19:30", eventDate: "2099-01-12" })).errors.eventDate);
  assert.ok(validateDraftEventForm(form({ eventDate: "2026-02-30" })).errors.eventDate);
});

test("date-only events expire after the following Riyadh day; precise end retains precedence", () => {
  const event = { eventDate: "2026-11-12" };
  assert.equal(hasEventTimeElapsed(event, Date.parse("2026-11-13T23:59:59+03:00")), false);
  assert.equal(hasEventTimeElapsed(event, Date.parse("2026-11-14T00:00:00+03:00")), true);
  assert.equal(hasEventTimeElapsed({ ...event, startAt: "2099-01-12T20:00:00+03:00" }, Date.parse("2026-12-08T00:00:00+03:00")), false);
  assert.equal(hasEventTimeElapsed({ ...event, endAt: "2026-11-13T20:00:00+03:00" }, Date.parse("2026-11-13T20:00:00+03:00")), true);
  assert.equal(hasEventTimeElapsed({}, Date.parse("2026-12-08T00:00:00+03:00")), false);
});

test("0004 migration preserves existing events and accepts only ISO calendar date shapes", () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    sqlite.exec(readFileSync(new URL("../migrations/0001_admin_foundation.sql", import.meta.url), "utf8"));
    sqlite.prepare(`INSERT INTO events (id, slug, title_ar, image_url, category, city, venue, schedule_label, ticket_provider, ticket_url)
      VALUES (?, ?, 'فعالية قديمة', 'https://images.unsplash.com/photo-test', 'music', 'jeddah', 'جدة', 'قريبًا', 'webook', 'https://webook.com/ar/sa/experiences/test')`)
      .run("legacy", "legacy-event");
    sqlite.exec(readFileSync(new URL("../migrations/0004_event_date.sql", import.meta.url), "utf8"));
    assert.equal(sqlite.prepare("SELECT event_date FROM events WHERE id = 'legacy'").get().event_date, null);
    sqlite.prepare("UPDATE events SET event_date = ? WHERE id = 'legacy'").run("2026-11-12");
    assert.equal(sqlite.prepare("SELECT event_date FROM events WHERE id = 'legacy'").get().event_date, "2026-11-12");
    assert.throws(() => sqlite.prepare("UPDATE events SET event_date = ? WHERE id = 'legacy'").run("12 Nov 2026"));
  } finally {
    sqlite.close();
  }
});
