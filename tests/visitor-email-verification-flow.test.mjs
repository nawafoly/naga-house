import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

test("email confirmation never consumes tokens on GET", () => {
  const route = read("../src/app/api/visitor/email/verify/route.ts");
  const getSection = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
  assert.doesNotMatch(getSection, /UPDATE visitor_email_tokens|SET consumed_at|sha256\(/);
  assert.match(getSection, /\/verify-email/);
});

test("confirmation requires deliberate same-origin POST and validates a one-use token", () => {
  const route = read("../src/app/api/visitor/email/verify/route.ts");
  const postSection = route.slice(route.indexOf("export async function POST"));
  assert.match(postSection, /request\.headers\.get\("origin"\)/);
  assert.match(postSection, /consumed_at IS NULL/);
  assert.match(postSection, /expires_at > \?/);
  assert.match(postSection, /verifyPassword\(password, row\)/);
  assert.match(postSection, /isLoginBlocked\(limitKey\)/);
  assert.match(postSection, /recordLoginFailure\(limitKey\)/);
  assert.match(postSection, /await db\.batch\(\[/);
  assert.match(postSection, /changes\[0\]\?\.meta\?\.changes !== 1/);
  assert.match(postSection, /changes\[1\]\?\.meta\?\.changes !== 1/);
  const page = read("../src/app/verify-email/page.tsx");
  assert.match(page, /method="post"/);
  assert.match(page, /name="token"/);
  assert.match(page, /name="password"/);
  assert.match(page, /type="password"/);
});
