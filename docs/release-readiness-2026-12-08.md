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

## Staging HTTP 500 incident (2026-12-08)

- Release candidate commit: `1ae3e54971e29af316376acb7af380c7ea1d22db`.
- Worker version: `7b1d90a6-146b-4420-9602-9e3ed41bbb40`, deployed
  at approximately 12:59 UTC.
- After successful build and deployment, the post-deploy anonymous smoke test
  reported HTTP 500 for `/`, `/events`, `/categories` and two event details;
  `/login`, `/admin/login`, and unauthenticated redirects still passed.
- Attempted Wrangler rollback to previously verified Worker version
  `ab7d1000-c3cc-41ba-90a8-4dfad5260fd6` failed due to
  `No access to the specified resource` on Cloudflare deployments API.
- Restored service by checking out tested commit `1a41989` in detached
  HEAD, building with `vite build --mode staging`, and deploying to the
  `naga-house-staging` Worker with `cf deploy --mode staging --prebuilt`.
  The action was unintentionally repeated once, creating a second equivalent
  version. Latest known-good active Worker version:
  `522fac91-2f48-472b-973f-1b6505ad736a`.
- After restoration all nine anonymous smoke checks passed; public pages are
  HTTP 200, protected drafts HTTP 404, and staging robots remain noindex.
- Returned local Git branch to `fix/email-verification-20261206` for work.
- No database rollback, schema migration, secret rotation or Production
  deployment was performed as part of the recovery.

**Root cause not established.** Node tests, lint, TypeScript and Vite build
all passed before the failing release. The failed version's issue occurrence
or Worker exception stack should be inspected before attempting to deploy
`1ae3e54` again. Review the Cloudflare dashboard under **Workers & Pages →
naga-house-staging → Observability / Issues**, focusing on UTC
12:59–13:05 on 2026-12-08 and the failed version ID. Do not enable a
billable logging feature merely for this investigation without checking
plan limits and explicit approval. Cloudflare Issues detects failures
without Workers Logs when the feature is available.

A successful deploy command is **not** a successful release; always perform
`node scripts/smoke-staging.mjs` immediately after deployment, and hold
further rollouts on failure.

Cloudflare guidance: https://developers.cloudflare.com/workers/observability/issues/investigate/

### CLI access and source-diff follow-up (13:11 UTC)

- `cf o11y issues list` returned Cloudflare API `[10000] Authentication error`,
  HTTP 403 from `/accounts/.../workers/observability/issues`.
  Historical issue data is **not currently accessible** with the active
  credentials. Never print or commit credentials to troubleshoot this.
- Compared `1a41989...1ae3e54` on GitHub: application source edits were
  confined to `ticket-provider.ts`, email-password recovery cleanup, and
  an email-login client navigation change. Other changes are docs/tests and
  the read-only smoke script. No D1 migration or public event query code
  changed in this commit range.
- The failure pattern is correlated with routes performing public event D1
  reads, but the exact exception and cause remain **unconfirmed**.
  Do not blame a particular file or modify production based on this alone.
- `wrangler tail` can stream **future** runtime exceptions with appropriate
  Workers Tail permissions; it does not reconstruct logs from the already
  recovered failing deployment. Cloudflare's Issues endpoint requires
  authorization and cannot be bypassed by changing shell commands.
- Last known-good staging stays active. No redeployment required to record
  this incident update.

Reference: https://developers.cloudflare.com/workers/authorization/workers/

### Offline reproduction without Cloudflare observability permissions

A local compiled-worker diagnostic was added in
`scripts/diagnose-local-worker.mjs`. It is designed to run on the user's
computer using the project's already-installed Cloudflare CLI and Vite:

```powershell
git pull --ff-only
node scripts/diagnose-local-worker.mjs
```

The diagnostic creates its own LOCAL D1 persistence directory underneath
the gitignored `.cloudflare/local-diagnostics/`, applies migrations
0001–0004 **locally only**, seeds three synthetic fixtures, builds with
`vite build --mode staging`, and tests the compiled Worker with
`vite preview --host 127.0.0.1`. It does **not** use `cf deploy`,
`wrangler --remote`, remote logging APIs, or real event/user data. A
special `NAGA_DIAG_PERSIST_TO` option in Vite config isolates local
preview storage and is inert in ordinary builds.

The preview must pass homepage, catalog, categories, published and ended
event detail, draft 404, login, and admin-redirect checks. Failures stop
the diagnostic and retain its local log for investigation. The previous
real Cloudflare staging deployment must remain pinned to the restored
known-good version until this diagnostic, and a subsequent isolated
canary/rollout strategy, both pass.

**Scope limit:** local `vite preview` tests a compiled Worker in
workerd but cannot reproduce every remote D1 or Cloudflare edge condition.
A successful local preview alone does not justify redeploying the
previously failing staging release.

### Successful staging recovery and candidate rollout (December 8, 2026, 13:44 UTC)

The user supplied the Windows PowerShell output of `scripts/release-staging-safe.ps1` executed from `C:\Users\M\Downloads\naga-house`.

- Latest candidate passed isolated local D1 migrations and 10 local HTTP route checks (`LOCAL_WORKER_PREVIEW_PASSED`), including a published event, ended event, draft privacy, homepage/catalog, logins, and unauthorized redirects.
- The pre-deploy live staging smoke check passed.
- `cf deploy --mode staging --prebuilt` succeeded. Worker: `naga-house-staging`; URL: `https://naga-house-staging.housenaga95.workers.dev`; new version: `d3adb610-dffe-4397-abf7-8740bae2f191`.
- All nine post-deploy smoke checks passed, including `/`, `/events`, `/categories`, login pages, redirects and protected drafts. Terminal markers `STAGING_SMOKE_PASSED` and `STAGING_RELEASE_PASSED` were present.
- The original 500 regression was reproduced in local workerd and traced to eager validation of a *legacy curated fixture* with an untrusted direct ticket URL (`taste-of-shangrila-jeddah-2026`). Candidate commit `aba4548` changed curated fixtures to be validated lazily and excludes unsafe ticket URLs while preserving D1-backed public event reads. Local compiled Worker tests passed after the fix.
- An earlier attempt hit Cloudflare HTTP 401 after uploading assets; the script successfully restored the previous stable source before retrying. The **later** deployment and smoke both succeeded. Do not cite the earlier 401 as an outstanding blocker for this successful staging deployment.
- No real remote D1 migrations, Production deployments, secret changes, or billable features were performed by the rollout script.

**Release status:** `Staging deployed and anonymous smoke verified`. This is not Production approval. The remaining sign-off gates are interactive Google visitor/admin OAuth and role separation, actual verified active event listings and external booking links, responsive/accessibility QA, backup restore drill, privacy/terms review, and explicit Production environment/rollback verification. Public email signup remains intentionally disabled pending sender/domain verification and security review.

CI evidence:
- https://github.com/nawafoly/naga-house/actions/runs/48072917966
- https://github.com/nawafoly/naga-house/actions/runs/48071856079

### Visual smoke after successful Staging deploy (December 8, 2026, ~13:50 UTC)

The operator provided four screenshots of the deployed staging URL:
- `/admin/events` renders the admin event management page and its server-side data table; the operator explicitly confirmed successful admin access. Two draft/test records and one ended event are visible.
- `/events` renders its header, event discovery hero, search and category controls.
- `/account` renders the visitor-only profile screen with an email and logout control, showing an active visitor session (email intentionally not copied to this report).
- `/login` renders Google and email/password fields.

**Observed pass:** Admin page accessibility with an authenticated operator, visitor account page rendering, public event page rendering, and login UI rendering.

**Not yet validated:** Interactive OAuth round-trip during these screenshots (existing session may have been reused), ordinary non-admin visitor being denied `/admin/events` in an isolated browser profile, mobile viewport and accessibility, live real event publication and external booking integrity. Admin/visitor cookies are checked independently server-side (`naga_admin_session` vs `naga_visitor_session`), but source inspection alone is not an end-to-end authorization test.

**Do not publish:** Internal draft slugs `naga-publish-cycle-20261208` and `naga-draft-test-20261130` are test artifacts. No new Production deployment or Cloudflare database mutation was requested or performed in this visual review.

### Operator acceptance checkpoints (December 8, 2026, ~13:55 UTC)

The operator confirmed after opening the successful staging deployment:
- Google-backed admin event dashboard accessible as an administrator, with event records visible.
- A normal visitor account was refused access to the administration area from an isolated browser session. **Role-separation manual check passed** as reported by the operator; no privileged visitor access was observed.
- The deployed staging site was reviewed on a mobile phone; the operator reported that layout and interactions were orderly and working. **Manual mobile visual smoke passed**, limited to the device and paths actually inspected.

Remaining external launch requirements have **not** been passed by these operator confirmations: verified future real event and official ticket link, privacy/terms and contact copy, fresh OAuth login/logout and session expiry/recovery regression, independent isolated D1 restore drill, and Production configuration/rollback confirmation. Preserve existing Staging DB and never publish internal test drafts.
