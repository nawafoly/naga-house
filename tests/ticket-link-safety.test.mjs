import assert from "node:assert/strict";
import test from "node:test";

import {
  isSpecificTicketUrl,
  isTrustedTicketUrl,
} from "../src/features/events/domain/ticket-provider.ts";

test("accepts event-detail paths used by approved ticket platforms", () => {
  const valid = [
    ["webook", "https://webook.com/en/events/example-concert"],
    ["webook", "https://webook.com/ar/sa/experiences/mn-el-kees-5th-of-nov"],
    ["platinumlist", "https://jeddah.platinumlist.net/event-tickets/109274/the-goats-stand-up-comedy-show-in-jeddah"],
    ["platinumlist", "https://riyadh.platinumlist.net/event-tickets/jump-saudi"],
    ["nofomo", "https://www.nofomo.com/events/attache-winter-12-dec"],
    ["ticketmx", "https://www.ticketmx.com/ar-US/Events/Example-Show"],
  ];
  for (const [provider, url] of valid) {
    assert.equal(isTrustedTicketUrl(provider, url), true, `${provider}: ${url}`);
  }
});

test("rejects platform homepages, generic catalogs, login and help pages", () => {
  const invalid = [
    ["webook", "https://webook.com/en/explore"],
    ["webook", "https://webook.com/en/events"],
    ["webook", "https://webook.com/en/login"],
    ["platinumlist", "https://jeddah.platinumlist.net/reset-password"],
    ["platinumlist", "https://jeddah.platinumlist.net/event-tickets"],
    ["platinumlist", "https://jeddah.platinumlist.net/calendar"],
    ["nofomo", "https://nofomo.com/events"],
    ["nofomo", "https://nofomo.com/pages/frequency-room-faqs"],
    ["ticketmx", "https://ticketmx.com/en"],
    ["ticketmx", "https://ticketmx.com/ar/terms"],
    ["ticketmx", "https://ticketmx.com/ar-US/Account/Register"],
  ];
  for (const [provider, url] of invalid) {
    assert.equal(isTrustedTicketUrl(provider, url), false, `${provider}: ${url}`);
  }
});

test("provider URL checks prevent domain spoofing, plaintext and cross-provider links", () => {
  assert.equal(isTrustedTicketUrl("webook", "https://webook.com.evil.invalid/en/events/show"), false);
  assert.equal(isTrustedTicketUrl("webook", "http://webook.com/en/events/show"), false);
  assert.equal(isTrustedTicketUrl("webook", "https://webook.com@evil.invalid/en/events/show"), false);
  assert.equal(isTrustedTicketUrl("webook", "https://ticketmx.com/en/events/show"), false);
  assert.equal(isTrustedTicketUrl("nofomo", "https://nofomo.com.evil.invalid/events/show"), false);
  assert.equal(isTrustedTicketUrl("direct", "https://evil.invalid/checkout"), false);
  assert.equal(isTrustedTicketUrl("other", "https://webook.com/en/events/show"), false);
  assert.equal(isSpecificTicketUrl("https://webook.com"), false);
});

test("same domain with unrelated path is not proof of a particular event", () => {
  assert.equal(isTrustedTicketUrl("webook", "https://webook.com/en/experiences"), false);
  assert.equal(isTrustedTicketUrl("platinumlist", "https://jeddah.platinumlist.net/event/top"), false);
  assert.equal(isTrustedTicketUrl("nofomo", "https://nofomo.com/ar"), false);
});
