# SaiSeva Connect: Status and To-do

## Status
- Backup workflow: FIXED and succeeded on its latest run; an artifact was downloaded. Restore test NOT yet done.
- Date fix (IST string comparison in src/app/actions.ts, ActivityForm.tsx, api/activities/sync/route.ts) is committed on main. Logic checked in Node and `npm run build` passes; the in-app checks (future-date message, edited draft date, offline 400) are not yet done in a browser.
- Offline queue: entries the server rejects as invalid (400) are removed and listed in a banner; entries waiting for a login (401) or for another Samithi (403/409) stay queued.
- Removed: "Repeat" on activity history, and saved reports (Load/Save) in the Report Builder. The `saved_reports` table is still in the DB.
- Operator Settings section: Convenors tab (edit name and phone) and Logins tab (last login, reset a Samithi password).
- Activities and audit entries store the convenor's name at save time (`submitted_by_name`, `changed_by_name`), so editing a convenor doesn't rewrite history. Migration 2026-11-19 has been run on live.
- Real login BUILT (not yet live): bcrypt hashes in `users.password_hash`, a signed JWT cookie (`SESSION_SECRET`, 90 days, renewed daily), `token_version` for remote logout, a Samithi dropdown login page, and scripts/set-passwords.mjs. Needs migration 2026-11-20, the password script, and SESSION_SECRET in .env and Vercel before deploying.
- Pilot passwords: each Samithi's pincode; district accounts share one password. Insecure by design for the pilot only.
- Custom fields for Eye Camp / Mobile Hospital Camp built; the final DB state and PDF "Additional Details" output need a live-site check.
- Label rename (Participants -> Beneficiaries) done in the UI, PDF and Excel; DB columns unchanged.
- Photo upload was tried (Google Drive) and reverted. The GOOGLE_* variables in .env are left over from it.

## To-do (priority order)
1. Go live with real login: backup, run migration 2026-11-20, run `node --env-file=.env scripts/set-passwords.mjs credentials.csv`, add SESSION_SECRET to .env and Vercel, deploy, test each role. Then delete credentials.csv.
2. After login is confirmed working: migration to drop the plaintext `users.password` column (show the diff first).
3. Test the date fix in the app: future-date message, edited draft keeps its date, offline future date rejected.
4. Restore test: decrypt the artifact (gpg), restore into a scratch Supabase project, compare row counts with live, then delete the scratch project and the decrypted files.
5. Rotate the Supabase DB password (it was exposed in chat). Update .env, Vercel env vars and the GitHub DATABASE_URL secret, then re-run the backup to confirm.
6. README fix: BACKUP_PASSPHRASE is a GitHub Actions secret, not an app env var.
7. Admin taxonomy management UI (add categories and activity types and fields without SQL).
8. Before real use: replace the pincode passwords (`scripts/set-passwords.mjs --generate credentials-new.csv`), remove dummy/test data, check git history for any committed .env, move Supabase/Vercel/GitHub ownership from the personal account to the organisation, stop the 7-day Supabase pause (a keep-alive or the Pro plan), and add service-worker cache versioning (skipWaiting/clients.claim).
9. Pilot with 1-2 Samithis, then roll out.
10. Later / deferred: separate operator/admin accounts per person, photo upload (Cloudflare R2 recommended, 10 GB free, zero egress), approval workflow, notifications, Youth wing, Tamil language, multi-district.
