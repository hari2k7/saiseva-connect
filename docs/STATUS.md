# SaiSeva Connect: Status and To-do

## Status
- Backup workflow: FIXED and succeeded on its latest run; an artifact was downloaded. Restore test NOT yet done.
- Date fix (IST string comparison in src/app/actions.ts, ActivityForm.tsx, api/activities/sync/route.ts) is committed on main. Logic checked in Node and `npm run build` passes; the in-app checks (future-date message, edited draft date, offline 400) are not yet done in a browser.
- Offline queue: entries the server rejects as invalid (400) are removed and listed in a banner; entries waiting for a login (401) or for another Samithi (403/409) stay queued.
- Removed: "Repeat" on activity history, and saved reports (Load/Save) in the Report Builder. The `saved_reports` table is still in the DB.
- Settings section: Convenors (operator edits name and phone), Logins (last login; operator resets Samithi passwords), Categories (admin adds, renames, removes/restores categories, activity types and category custom fields). Migration 2026-11-22 run on live.
- Activities and audit entries store the convenor's name at save time (`submitted_by_name`, `changed_by_name`), so editing a convenor doesn't rewrite history. Migration 2026-11-19 has been run on live.
- Real login: bcrypt hashes in `users.password_hash`, a signed JWT cookie (`SESSION_SECRET`, 90 days, renewed daily), `token_version` for remote logout, a Samithi dropdown login page, and scripts/set-passwords.mjs. On live: migration 2026-11-20 run, all 27 accounts have hashes, SESSION_SECRET is in .env, and accounts have logged in with it. Not yet confirmed: SESSION_SECRET in Vercel and the deployed site working.
- Pilot passwords: each Samithi's pincode; district accounts share one password. Insecure by design for the pilot only.
- The old plaintext `users.password` column is still in the live DB (app no longer reads it). Migration 2026-11-21 drops it; schema.sql and seed_data.sql already reflect the column being gone.
- DB password has been rotated.
- Custom fields for Eye Camp / Mobile Hospital Camp built; the final DB state and PDF "Additional Details" output need a live-site check.
- Label rename (Participants -> Beneficiaries) done in the UI, PDF and Excel; DB columns unchanged.
- Photo upload was tried (Google Drive) and reverted. The leftover GOOGLE_* settings were removed from .env.

- Production-readiness pass (2026-11-19): Next.js 14.2.35; shared input validation; duplicate guard (client_ref, migration 2026-11-23 run on live); offline form opens without internet, weak-connection fallback, sync lock; calendar per month; activity history paged; Official PDF 13x faster and capped at 1,000 listed activities; Indian date format; DB pool tuned; vercel.json -> bom1. Tested: 73/73 page/API/role checks, 12/12 headless offline checks, full convenor/operator/admin UI flows, load test with 0 errors at 60 simultaneous users (local).

- Photo upload (2026-11-19): Cloudinary free plan (no card), up to 3 photos per activity, compressed on the phone (~85 KB each), private with signed links; add/remove on new activities and drafts, shown on the operator activity page, counted in Excel, deleted with a deleted draft. Migration 2026-11-24 run on live. Tested: 17/17 photo checks with real uploads. Decided: no photos in the Official PDF for now. Excel export lists each photo's URL (clickable) in Photo 1-3 columns, no images inside the file (decided), and real dates; xlsx replaced by exceljs (removes its unfixed advisory; exceljs pulls in an old uuid with a moderate advisory that does not apply to how it is used). Tested 11/11. Convenors see full details incl. photos at /activities/[id] (13/13 checks). Photos get readable names on save (saiseva/Pollachi/2026-11/2026-11-08_Eye-Camp_A76_1) with Cloudinary search tags; the one existing photo (A98) was renamed. Not yet: offline photos, clean-up of photos from abandoned forms, photo backup.

- Organisation year April-March (2026-11-20): Report Builder buttons for the current year (Full Year, H1, H2, Q1-Q4, Year to date) plus Last Year; no year dropdown (decided); operator dashboard This Quarter / This Year use the FY and IST date. Tested 13/13.

- Drafts hidden from operators everywhere (list, crafted URLs, detail pages); operator Activities tab shows Submitted By instead of Status. Convenor Activity History has a Filters button (dates, status, wings, categories, types; tested 17/17). Tested 15/15 (2026-11-20).

- Convenors can correct submitted activities; each change is recorded field by field (old -> new) and shown in the activity history to operators and convenors. Tested 12/12 (2026-11-20).

- Daily health check (2026-11-20): keep-alive, space alerts (DB + Cloudinary at 80%), app error summary, website check, via GitHub Actions; failure = email. Error logging to app_errors (migration 2026-11-25 run on live). Tested locally: all good / errors / space alert / flood guard. GitHub setup deferred until the move to the organisation account (see to-do). Cloudinary still holds its own ~173 MB of sample files (not the app's).

## To-do (priority order)
0. Deploy checklist for this release: (a) Vercel: confirm Functions region is Mumbai (bom1) after deploy; (b) Vercel DATABASE_URL -> Supabase transaction pooler (port 6543), keep 5432 in the GitHub backup secret; (c) SESSION_SECRET set in Vercel; (d) after deploy, open the app once online on each phone so the offline form is saved.
1. Finish real login go-live: SESSION_SECRET in Vercel, deploy, test each role on the live site in incognito. Then delete credentials.csv.
2. Once the live login works: fresh backup, then run migration 2026-11-21 (drops the plaintext `users.password` column).
3. Test the date fix in the app: future-date message, edited draft keeps its date, offline future date rejected.
4. Restore test: decrypt the artifact (gpg), restore into a scratch Supabase project, compare row counts with live, then delete the scratch project and the decrypted files.
5. Test Settings → Categories as admin on the live site (tested locally against live DB: add, rename, hide/restore, remove all work).
6. Before real use: replace the pincode passwords (`scripts/set-passwords.mjs --generate credentials-new.csv`), remove dummy/test data, check git history for any committed .env, move Supabase/Vercel/GitHub/Cloudinary ownership from the personal account to the organisation, and then finish the health check: add GitHub secrets CLOUDINARY_CLOUD_NAME/_API_KEY/_API_SECRET and variable APP_URL, run "Daily Health Check" once by hand, turn on email for failed workflows for the organisation account, and delete Cloudinary's own sample files (~170 MB), and plan the Next.js 15 upgrade (remaining advisories need it; none affect features this app uses).
7. Pilot with 1-2 Samithis, then roll out.
8. Later / deferred: separate operator/admin accounts per person, drop the unused `saved_reports` table, move `themeColor` to `viewport`, photo upload phase 2 (offline photos, clean-up of uploads from abandoned forms, periodic photo backup), approval workflow, notifications, Youth wing, Tamil language, multi-district.
