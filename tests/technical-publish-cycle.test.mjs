import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isTechnicalTestEvent } from "../src/features/events/domain/technical-test-event.ts";

const details = readFileSync(new URL("../src/features/events/components/EventDetailsView.tsx", import.meta.url), "utf8");
const card = readFileSync(new URL("../src/features/events/components/EventCard.tsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../src/app/events/[slug]/page.tsx", import.meta.url), "utf8");

test("only the dedicated staging publish-cycle fixture is a technical non-bookable test", () => {
  assert.equal(isTechnicalTestEvent("naga-publish-cycle-20261208"), true);
  assert.equal(isTechnicalTestEvent("naga-draft-test-20261130"), false);
  assert.equal(isTechnicalTestEvent("the-goats-jeddah-2026"), false);
});

test("publish-cycle test never displays an active ticket booking link", () => {
  assert.match(details, /const canBook = !technicalTest && event\.status === "published"/);
  assert.match(details, /technicalTest \? "لا توجد تذاكر — اختبار تقني"/);
  assert.match(details, /اختبار تقني فقط — ليست فعالية حقيقية/);
  assert.match(card, /اختبار تقني — لا حجوزات/);
  assert.match(card, /هذه ليست فعالية حقيقية ولا تتوفر لها تذاكر/);
  assert.match(page, /isTechnicalTestEvent\(event\.slug\).*robots: \{ index: false, follow: false \}/);
});
