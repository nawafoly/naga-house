# NAGA HOUSE — date-only event scheduling (0004)

## Why
A public event can have an announced calendar day but no confirmed start time.
Previously an old day embedded only in `schedule_label` was never eligible for
automatic expiry, because `start_at` was NULL.

## Behavior
- `start_at`: exact Saudi local start when known.
- `event_date`: YYYY-MM-DD calendar day; does **not** invent a start hour.
- `schedule_label`: human-friendly schedule; remains valid for genuinely
  undated events such as “يحدد لاحقًا”.
- If `event_date` is entered with no `start_at`, the form supplies “الوقت يحدد لاحقًا”
  when needed by the legacy D1 table CHECK constraint.
- Listing/search hides a date-only event from 00:00 Saudi time on the **second
  day after its event date**, giving a full following day as overnight grace.
- Exact `end_at` takes precedence; exact `start_at` is used otherwise.
- Expiry does not mutate D1 status or audit history; admins may still mark
  events `ended`.
- Publishing and reactivation reject already elapsed structured dates and
  schedules containing an explicit day buried only in free text.
- Existing rows are unchanged and retain `event_date = NULL`.

## Deployment order — staging ONLY
1. Keep production untouched. Take a **fresh** named SQL export of staging
   after any recent status changes. Keep it out of GitHub.
2. Run local Node tests including both *.test.mjs and *.test.js, TypeScript
   `tsc --noEmit`, then stage build `vite build --mode staging`.
3. Preflight: `PRAGMA table_info(events);`; if `event_date` is already
   present, do not execute migration again.
4. Apply **only** `migrations/0004_event_date.sql` to the remote staging D1
   using the known staging-only wrangler config. Do not use `migrations apply`
   blindly (older migrations may not be tracked the same way).
5. Verify `PRAGMA table_info(events);` and `PRAGMA quick_check;`.
6. Deploy the prebuilt Worker with `cf deploy --mode staging --prebuilt`,
   retaining all six remote Worker secrets as before.
7. Confirm Google/admin login, draft edit/preview and date-only display.
   Never publish a fabricated ticket URL or any fixture without QA protection.

## Production
Applying 0004 to production requires its **own** backup, migration, and
deployment approval. Do not run these staging commands against production.
