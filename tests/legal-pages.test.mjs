import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("privacy disclosure describes OAuth and actual third-party ticket handoff", () => {
  const page = source("src/app/privacy/page.tsx");
  for (const word of ["Google", "Cloudflare D1", "Platinumlist", "openid email profile", "mailto:housenaga95@gmail.com"]) {
    assert.ok(page.includes(word), "missing disclosure: " + word);
  }
});

test("terms explicitly disclose external ticket purchasing", () => {
  const page = source("src/app/terms/page.tsx");
  assert.match(page, /لا تتم عمليات شراء التذاكر أو الدفع داخل NAGA HOUSE/);
  assert.match(page, /href="\/privacy"/);
});

test("global layout provides visible footer links to both policy pages", () => {
  const footer = source("src/components/layout/SiteFooter.tsx");
  const layout = source("src/app/layout.tsx");
  assert.match(footer, /href="\/privacy"/);
  assert.match(footer, /href="\/terms"/);
  assert.match(footer, /mailto:housenaga95@gmail.com/);
  assert.match(layout, /<SiteFooter\s*\/>/);
});
