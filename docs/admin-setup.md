# Admin Dashboard and HOD Dashboard: setup

All commands run in PowerShell from the project root. Project ref: `pcqghwkofiajfnigiyrv`.
Nothing here asks you to share a secret. You enter secrets only in your own terminal or the Supabase Dashboard.

## 1. Install and check
```powershell
pnpm install
pnpm typecheck
pnpm build
```

## 2. Database migrations
Four new files in `supabase/migrations/`:
`20261210100000_admin_core.sql`, `20261210110000_hod_and_updates.sql`,
`20261210120000_accommodation_admin.sql`, `20261210130000_admin_overview.sql`.

Apply them with either:
```powershell
pnpm exec supabase link --project-ref pcqghwkofiajfnigiyrv
pnpm exec supabase db push
```
or paste each file, in order, into Supabase Dashboard > SQL Editor > Run.

## 3. Create the admin (works before any student exists)
1. Dashboard > Authentication > Users > Add user. Use your admin email and a password. Tick "Auto Confirm User".
2. Dashboard > SQL Editor, run once (choose your own Admin Key, at least 12 characters):
```sql
select public.bootstrap_admin('your-admin-email@example.com', 'your-own-admin-key');
```
That function is not callable from the app. Clear the SQL Editor tab afterwards.
3. Open `/admin/login` and sign in with email, password and Admin Key.

## 4. Edge Functions
Email for HOD invitations uses Resend (https://resend.com). Create an API key there and verify a sending domain
(without a verified domain Resend only delivers to your own address).

Set secrets (you will be prompted by your shell; replace the values with your own):
```powershell
pnpm exec supabase secrets set RESEND_API_KEY=re_xxx EMAIL_FROM="FUSTECHHub <no-reply@your-domain.com>" APP_BASE_URL=https://your-site.pages.dev --project-ref pcqghwkofiajfnigiyrv
```
The existing B2 secrets stay as they are. Cloudflare R2 settings are untouched. `SUPABASE_SERVICE_ROLE_KEY` is provided to functions automatically.

Deploy (the Docker-free form; add `--use-api` if Docker causes trouble):
```powershell
pnpm exec supabase functions deploy hod-invite --remote=pcqghwkofiajfnigiyrv
pnpm exec supabase functions deploy media-upload-url --remote=pcqghwkofiajfnigiyrv
pnpm exec supabase functions deploy media-read-urls --remote=pcqghwkofiajfnigiyrv
```
`supabase/config.toml` already has `verify_jwt = false` for `hod-invite` (the function checks the admin itself).

## 5. Supabase Auth settings
Dashboard > Authentication > URL Configuration:
- Site URL: your live address.
- Redirect URLs: add your live address plus `http://localhost:5173/**`.
Invitation emails are sent by the `hod-invite` function through Resend, not by Supabase Auth, so no Supabase SMTP change is needed for them.

## 6. Front-end environment (`apps/platform/.env.local`)
Optional, for the Account Suspended page support buttons (each shown only if set):
```
VITE_SUPPORT_EMAIL=support@your-domain.com
VITE_SUPPORT_WHATSAPP=2348012345678
```
Also set them in Cloudflare Pages environment variables. Never put a service-role key in any `VITE_` variable.

## 7. Run
```powershell
pnpm dev
```
Admin: `/admin/login`. HOD invitation link: `/hod/accept?token=...` (arrives by email).

## 8. Testing accommodation approval
There is no student/agent submission form yet, so insert a pending listing in the SQL Editor:
```sql
insert into public.accommodation_agents (id, name, phone) values ('11111111-1111-1111-1111-111111111111', 'Test Agent', '08000000000');
insert into public.accommodation_listings (title, property_type, area, annual_price_naira, agent_id, description, image_keys, is_published)
values ('Test self-contain', 'Self-contain', 'Epe', 450000, '11111111-1111-1111-1111-111111111111', 'Test listing.', '{}', false);
```
Photos live in the private B2 bucket under `accommodation/...`; put those keys in `image_keys` once a submission process uploads them.

## Notes and limits
- Admin sessions last 8 hours; 5 wrong Admin Keys in 15 minutes locks attempts for 15 minutes.
- Suspension is enforced in the database. An already-issued sign-in token is not revoked, but the database blocks the suspended student's data access and the app signs them out.
- B2 files are not deleted when an update or listing is deleted.
- The approved faculty/department list lives in `apps/platform/src/constants/academic.ts`; the database only checks they are not empty.
- The admin signs in through the same Supabase client as students, so an admin session also counts as that browser's signed-in user.
- `packages/shared` exports `db`, an untyped client used for the new tables. Regenerating `database.types.ts` is optional.

## Later changes (2026-12-11)
- New migration `20261211090000_hobby_search_and_members_only.sql`: searchable hobby filter, and signed-out visitors can no longer read updates or accommodation through the API. Apply with `pnpm exec supabase db push`.
- The whole site now requires sign-in. Only `/login`, `/sign-up`, `/reset-password`, `/profile-setup`, `/account-suspended` and `/admin/login` are open.
- The Resumption Guide steps are in `apps/platform/src/constants/resumptionGuide.ts`. Edit them to match FUSTECH.
- The bell's "seen" state is stored in the browser, per student, not in the database.
