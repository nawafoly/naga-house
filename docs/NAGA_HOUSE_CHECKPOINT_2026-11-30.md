# NAGA HOUSE — Staging Checkpoint — 2026-11-30

This is a **non-secret operational handoff** documenting manual staging verification on November 30, 2026. It does not contain a database backup, credentials, OAuth IDs/secrets, API tokens, user subjects, or session values.

## Repository and deployment

- Repository: `nawafoly/naga-house`.
- Working branch: `feat/cloudflare-staging-account-migration` (not merged into `main`).
- Last application-code commit before this checkpoint: `db94664525503f72b93b22f750df56ab38e75d57`.
- Staging app: https://naga-house-staging.housenaga95.workers.dev
- Cloudflare Worker: `naga-house-staging`.
- Staging database binding: `naga-house-staging-db` (Cloudflare D1).
- The existing production deployment/configuration was intentionally left untouched by this work.
- All work should remain on free tiers unless independently reviewed and explicitly approved.

## Manually verified on 2026-11-30

- Google OAuth: admin login succeeded with owner role after correcting the stored Google user subject. The new Google OAuth client secret was configured for the staging Worker. The previous client secret was disabled, and admin login succeeded again.
- Visitor Google OAuth: signed into `/account`, saw the visitor profile, and signed out; unauthenticated visit to `/account` redirected to login.
- Admin: `/admin` loaded and read D1 event counts; `/admin/events` listed the events.
- Draft editing: a test draft was modified, saved, and reopened with the new description persisted.
- Draft creation: a second test draft was created using the admin form; D1 save success was visible and the new item appeared in the admin list.
- Private previews: draft preview rendered correctly for an authenticated admin.
- Anonymous access: after closing all incognito windows to clear shared sessions, unauthenticated `/admin` and private draft preview redirected to the admin login page. This is a manual browser check, not a full security audit.
- Public event visibility: public `/events` showed the published listing; an unpublished draft was unavailable by public slug with a 404.
- Event counts at checkpoint: 3 total, 1 published, 2 drafts.

## Cautions

- Two drafts are internal testing artifacts. Do **not** publish them: they use sample metadata, image and external ticket URL that do not describe actual sellable tickets.
- The published event has a November 12, 2026 date, already past by this checkpoint. Review expired-event visibility, state transitions and ticket-link behavior before releasing the public catalog.
- Visitor email/password login is displayed as 'under construction' and has not been implemented/verified.
- The successful staging tests do not prove production readiness, comprehensive RBAC enforcement, or end-to-end abuse prevention.
- Google OAuth was retested for admin after the old secret was disabled; visitor OAuth should be rechecked if desired after that rotation.
- `main` and production were not updated. Avoid merging unrelated visitor-auth migrations without reconciling schema changes.
- GitHub stores source code and this checkpoint, **not** the live D1 contents or secret values. Keep encrypted, verified off-repo D1 backups and recovery instructions.
- The state of the user's local Windows working tree cannot be determined via the GitHub connection. Before further development, pull this branch, check `git status` and preserve any local modifications.
- Prior temporary Cloudflare deploy tokens have expired. Create a new least-privilege token only if redeployment is needed; do not commit or transmit tokens.

## Remaining release work

1. Decide expired-event behavior and verify listing/detail/ticket links for ended, cancelled and sold-out states.
2. Revalidate visitor and admin auth after secret rotation; test logout, protected routes, role boundaries and session expiry systematically.
3. Implement and test visitor email/password signup, verification and password reset **if included in the release scope**. Otherwise explicitly defer and remove misleading affordances.
4. Review public-facing UX, event data quality, images, mobile responsiveness, accessibility, SEO, and broken links.
5. Add automated smoke/integration tests and check Cloudflare Workers/D1 free-plan use and backup/recovery.
6. Plan a separate, verified production deployment and OAuth/D1 configuration only when explicitly authorized; do not deploy production as part of this checkpoint.

## Safe resumption

Continue from: **review expired events and final production-readiness checklist**. No extra Google client-secret rotation or D1 user-subject updates are needed unless a new symptom is observed.

Keep this file public-safe. Never add secrets, full OAuth callback URLs, database dumps, session hashes, or personal identity identifiers here.
