import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adminEntryForPath } from "../src/components/layout/admin-entry-model.ts";

const header = readFileSync(new URL("../src/components/layout/SiteHeader.tsx", import.meta.url), "utf8");
const login = readFileSync(new URL("../src/app/admin/login/page.tsx", import.meta.url), "utf8");
const adminLink = readFileSync(new URL("../src/components/layout/AdminHeaderLink.tsx", import.meta.url), "utf8");

test("desktop header CTA links to the existing protected admin login", () => {
  assert.match(header, /<AdminHeaderLink visitorCookiePresent=\{visitorCookiePresent\}\s*\/>/);
  assert.deepEqual(adminEntryForPath("/", false), {
    href: "/login",
    label: "تسجيل الدخول",
    ariaLabel: "تسجيل الدخول إلى حساب الزائر",
  });
  assert.doesNotMatch(header, /اكتشف الفعاليات/);
  assert.match(login, /getCurrentAdmin\(\)/);
});

test("mobile menu keeps an admin login link without hiding navigation", () => {
  assert.match(header, /aria-label="قائمة الجوال"[\s\S]*?<AdminHeaderLink mobile visitorCookiePresent=\{visitorCookiePresent\}\s*\/>/);
  assert.match(header, /{navigationItems\.map\(\(item\) => \(/);
  assert.equal(adminEntryForPath("/events", true).label, "دخول");
});

test("protected admin pages show dashboard entry, without another session lookup", () => {
  assert.deepEqual(adminEntryForPath("/admin/events", false), {
    href: "/admin",
    label: "لوحة التحكم",
    ariaLabel: "لوحة التحكم",
  });
  assert.equal(adminEntryForPath("/admin", true).label, "لوحة");
  assert.equal(adminEntryForPath("/admin/login", true).label, "دخول");
  assert.equal(adminEntryForPath("/admin/login", false).href, "/admin/login");
  assert.match(adminLink, /usePathname\(\)/);
  assert.doesNotMatch(adminLink, /getCurrentAdmin|fetch\(/);
  assert.doesNotMatch(header, /getCurrentAdmin|fetch\(/);
});

test("visitor session changes public header to account without granting admin access", () => {
  assert.deepEqual(adminEntryForPath("/events", false, true), {
    href: "/account", label: "حسابي", ariaLabel: "الانتقال إلى حسابي",
  });
  assert.equal(adminEntryForPath("/events", true, true).label, "حسابي");
  assert.equal(adminEntryForPath("/admin/events", false, true).href, "/admin");
  assert.match(header, /jar\.get\("naga_visitor_session"\)/);
  assert.match(header, /jar\.get\("naga_visitor_email_session"\)/);
  assert.doesNotMatch(header, /currentVisitor|getAdminDb/);
});
