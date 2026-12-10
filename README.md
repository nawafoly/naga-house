# NAGA HOUSE

Arabic-first event discovery for Jeddah, Saudi Arabia. Visitors browse local
events and follow links to **external official ticket platforms**; NAGA HOUSE
does not process payments or sell tickets.

## Stack

- Next.js 16, React 19, TypeScript, Tailwind CSS
- Vinext / Vite deployed to Cloudflare Workers
- Cloudflare D1 (SQLite) with separate staging and production bindings
- Google OAuth for administrator and visitor sessions

## Status — December 10, 2026

**Production deployed and functionally accepted:** https://naga-house.housenaga95.workers.dev

- Separate Cloudflare Production Worker and D1; the staging database and Worker remain isolated.
- Production administrator and independent visitor Google sign-ins were manually verified, with administrator access denied to the unprivileged visitor.
- One real Rixos Obhur event was reviewed, published, publicly viewable and manually linked to its official Platinumlist ticket page.
- Production health checks, protected redirects and OAuth start routes passed; technical acceptance passed on the owner's Windows workstation.
- **Not yet a final commercial/public SEO launch:** the site remains on a shared `workers.dev` host with public-page `noindex`, Google Audience was last observed in Testing, legal text awaits owner approval, and no independently owned domain is verified.
- Latest code remains in `fix/email-verification-20261206` and PR #25 is draft/unmerged. Do not assume `main` matches the deployed version.
- [**Complete current delivery and acceptance handoff**](docs/HANDOFF-READY-2026-12-10.md)

Staging remains the independent verification environment. Production is never
an automatic promotion target.

- Admins create drafts, preview them privately, edit approved events and
  publish with an explicit slug confirmation.
- Public lists exclude drafts, cancelled/ended events and dated events after
  their display window; direct public details can preserve ended/cancelled
  event information without enabling booking.
- Date-only events are supported via D1 migration 0004; the calendar date
  never invents a start hour.
- Google visitor login works independently of admin login.
- Email/password registration is **paused** until a verified sender domain
  is available. Existing email identity flows are not proof that public
  registration is operational.
- Staging is excluded from search indexing via `X-Robots-Tag`.

## Install and check

Requirements: Node.js 24, npm, access to your Cloudflare account for
deployment. No cloud credentials should be added to Git.

```bash
npm ci
node --test tests/*.test.mjs tests/*.test.js
npm run lint
npx --no-install tsc --noEmit
```

Run anonymous, read-only live staging checks:

```bash
node scripts/smoke-staging.mjs
```

## Staging deployment procedure

1. Select the staging branch and inspect `git status`.
2. Run tests, lint and TypeScript checks. Use the **staging mode** explicitly:
   `npx --no-install vite build --mode staging`.
3. Make a **separate staging D1 backup** before applying any new migration.
   Never apply migrations to a remote database merely because a build passed.
4. Deploy with `npx --no-install cf deploy --mode staging --prebuilt`,
   preserving existing Worker secrets through your team's established
   secret-handling process.
5. Run `node scripts/smoke-staging.mjs`, test real admin/visitor sessions,
   and confirm that unpublished drafts remain private.

This project does not require paid image transformations; images are
configured as unoptimized. Cloudflare usage and any provider quotas still
depend on your account's free-plan limits.

## Deployment safeguards

- Do **not** run generic unqualified deployment commands that select
  Production by default. Always use the intended mode/config.
- Do **not** publish fabricated ticket URLs or technical fixtures.
- Do **not** commit OAuth secrets, D1 exports, recovery codes or user data.
- The form validates ticket provider domains and paths, but someone must
  manually confirm that the official event exists and tickets are active.
- Production needs independent approval, backup, migrations and rollback
  planning; staging success alone is not production readiness.

## Documentation

- [Date-only event migration / safe rollout](docs/event-date-migration.md)
- [Release readiness, verification evidence and blockers](docs/release-readiness-2026-12-08.md)

## References

- [Cloudflare D1](https://developers.cloudflare.com/d1/)
- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [OWASP URL validation guidance](https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html)
