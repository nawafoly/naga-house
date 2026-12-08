# NAGA HOUSE — release-readiness review
Date: 2026-12-08. Environment: **Staging only**. No Production deploy authorized.

## Verified before this review
- Staging worker `naga-house-staging.housenaga95.workers.dev`, D1 binding
  `naga-house-staging-db`, with six existing secrets preserved after deploy.
- 0004 date-only event migration applied on staging; D1 quick_check = ok.
- 114 local tests and TypeScript passed on commit 1a41989; date-only event
  saved as `2027-01-15`, no start hour, remains a draft.
- Staging home, events and categories returned HTTP 200 plus
  `X-Robots-Tag: noindex, nofollow` and frame-protection CSP.
- Admin dashboard and Google visitor login/logout tested interactively;
  unauthenticated admin API endpoints returned 401.
- Public email registration explicitly paused until a verified sending
  domain is configured. Do not claim email signup is active.
- D1 event states at the last recorded read: three drafts, one ended,
  zero published; this is not evidence of live ticket inventory.

## Change under review: external ticket links
Previously `isSpecificTicketUrl()` accepted any HTTPS path. An authorized
operator could accidentally save a login, catalog or FAQ path at a
trusted provider domain; it would be presented as an event booking link.

The updated `isTrustedTicketUrl()` now:
- verifies HTTPS, no userinfo and the provider's exact trusted DNS domain;
- requires known event-detail path shapes for WeBook (/events or
  /experiences), Platinumlist (/event-tickets) and NOFOMO (/events);
- rejects generic and account paths; unknown TicketMX event route
  patterns remain a **manual-review requirement**;
- rejects unsupported `direct` and `other` checkout links;
- has dedicated regression tests in `tests/ticket-link-safety.test.mjs`.

**Important:** URL structure verification proves neither that a given
event exists nor that tickets are available or on sale. Check the link,
date, availability, price and provider page manually before publishing
each real event. Never turn test fixture links into live booking CTAs.

## Remaining release blockers / acceptance criteria
1. **Ticket data:** zero currently published real events in staging.
   Seed only verified active real events; do not use fabricated links.
2. **Email registration:** still disabled due to missing verified sender.
   Either launch as Google-only with transparent UI copy or configure and
   test a verified sending domain and email recovery before enabling.
3. **Account security:** current password hashing uses staged PBKDF2
   rather than a standard single KDF; requires an independent security
   review/migration strategy before enabling broad password signups.
4. **End-to-end QA:** execute mobile/responsive, accessibility, Google
   visitor+admin role separation, booking links, 404/draft privacy,
   session expiry, and recovery checks on actual deployment.
5. **Disaster recovery:** successful export exists but full restoration
   has not been tested into an isolated database.
6. **Legal / privacy copy:** confirm owner-approved privacy disclosures,
   terms, cookie/session notices, contact channel, and use of third-party
   booking platforms. Do not fabricate a legal policy.
7. **Production isolation:** verify Production DB ID/Worker/environment,
   secrets, SEO/robots, and a rollback plan independently before any
   Production migration or deploy.

## Next validation
Run all Node test files, TypeScript and lint locally. Review output.
Build via `vite build --mode staging` only, then deploy to staging.
Recheck routes and verify actual published-link behavior manually.
There is no new database migration for this ticket URL patch.

## Sources
- OWASP unvalidated redirect guidance:
  https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html
- Cloudflare D1 migration guidance:
  https://developers.cloudflare.com/d1/reference/migrations/
