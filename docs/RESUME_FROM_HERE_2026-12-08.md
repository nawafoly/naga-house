# NAGA HOUSE — pause checkpoint / resume from here
**Recorded:** 2026-12-08
**Instruction from operator:** STOP work now. Do not deploy, publish events, merge the pull request or modify Cloudflare databases until the operator explicitly asks to resume.

## Repository / branch / review
- GitHub repository: https://github.com/nawafoly/naga-house
- Current work branch: `fix/email-verification-20261206`.
- Open **draft** PR #25: https://github.com/nawafoly/naga-house/pull/25, target `main`. **Not merged.**
- Last code/content commit prior to this checkpoint: `8512237b06990509685f15013538fa9debe6c86d`.
- Verified passing CI and compiled local-Worker diagnostic at `498e96ada050d203f6ff3217b2a3b9ae8b5c84f6`:
  - https://github.com/nawafoly/naga-house/actions/runs/48077222472
  - https://github.com/nawafoly/naga-house/actions/runs/48077208726
- A newer CI run for content-only commit `8512237` was still in progress at checkpoint time: https://github.com/nawafoly/naga-house/actions/runs/48077852566. Check its final result at resume; do not describe it as passed prematurely.

## Live staging (Cloudflare; distinct from GitHub source)
- Staging URL: https://naga-house-staging.housenaga95.workers.dev
- Dedicated Worker: `naga-house-staging`; D1 binding: `naga-house-staging-db`.
- Successfully published staging Worker version: `d3adb610-dffe-4397-abf7-8740bae2f191`.
- Local compiled Worker, staging deployment and nine post-deploy anonymous route smoke checks passed (`STAGING_RELEASE_PASSED`).
- The operator personally confirmed working admin login/dashboard, visitor account, access denial to the admin area for a visitor, and normal appearance/behavior on mobile.
- **Important:** later branch changes (Saudi Arabic date formatting on admin list, required category selection, Arabic city label, and a notice for generic illustrative images) are saved to GitHub but **have NOT yet been deployed** to Cloudflare staging.
- No Production deployment, remote migration or Production merge was performed in this session.

## Current real event draft in staging D1
- Event: `حفل عشاء رأس السنة في ريكسوس أبحر جدة`
- Slug: `new-year-gala-dinner-rixos-obhur-jeddah-2026`
- Status: **draft / unpublished**. Operator created and updated it through the admin dashboard, with successful D1 save and private preview screenshots. No public listing or active booking CTA yet.
- Date/time: Thursday 2026-12-31, 19:00 Asia/Riyadh (the database stores `2026-12-31T16:00:00.000Z`).
- Category revised and visually confirmed: `dining` / مطاعم وتجارب.
- Description revised and visually confirmed: child (age 6–12) tickets from SAR 299; adult tickets from SAR 599; venue and program details; explicitly illustrative imagery.
- Official event-specific booking link: https://jeddah.platinumlist.net/event-tickets/110469/new-year-gala-dinner-at-rixos-abhur
- **Unfinished:** the staging draft still displayed the original generic dining image with stemware in the last screenshots. A different generic Unsplash photo URL was prepared as a **proposal** in the repo, but **no evidence it was entered into D1**. Replace/review the image only after operator resumes. Do not treat the proposed image as official event artwork.
- Proposed event details and image URL (GitHub source only): `docs/staging-event-drafts/rixos-obhur-gala-2026.json`.
- Preview is admin-only and its booking button is disabled. The public event stays inaccessible until explicitly published.

## Resume checklist (do in order; no need to repeat completed checks)
1. Verify GitHub branch HEAD, latest CI result and draft PR #25 state; protect local uncommitted work, if any.
2. Review/replace draft event image (per licensing and accuracy), then inspect the admin-only preview. No automatic event publication.
3. If explicitly requested, deploy the tested *latest candidate* to **staging only** with `scripts/release-staging-safe.ps1`, and verify all post-deploy smoke routes, admin/visitor flows and the corrected Arabic labels. Do not use Production or migrate remote D1 as part of this.
4. Only after human sign-off, consider publishing the *real* event on Staging. Confirm the event-specific third-party booking page, ticket categories, current availability, and disclaimer immediately prior to publishing.
5. Independently complete pre-Production gates: active events, GDPR/privacy/terms/contact owner review, email signup sender verification or Google-only launch notice, isolated D1 restore drill, Production DB/secrets/domain/SEO isolation, and explicit Production rollback and authorization.
6. Keep PR #25 draft/unmerged until release acceptance.

## What is and is not saved in GitHub
- **Saved:** all source code, tests, CI workflows, release scripts, event-draft proposals and these handoff notes committed to the branch above.
- **Not stored by GitHub repository:** live Cloudflare D1 database contents, Cloudflare secret values or session cookies, and the operator's local uncommitted files. The staging D1 event itself is stored **on Cloudflare**, with only a descriptive proposal in GitHub. Do not claim GitHub is a verified live-DB backup. The proper backup/restore verification is still outstanding.
- Nothing in this checkpoint authorizes a chargeable service or an irreversible production action.
