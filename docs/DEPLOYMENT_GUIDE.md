# FUSTECHHub: from your computer to a live website

This guide takes the project you already have, puts it on GitHub, and publishes it on Cloudflare Pages. Every command is for **Windows PowerShell**. Do the steps in order.

## What goes where

| Part | Where it lives | Deployed by |
|---|---|---|
| Website (the `apps/platform` app) | Cloudflare Pages | Automatically, from GitHub |
| Database, sign-in, Edge Functions (backend) | Supabase | You, with the Supabase commands (already done for development) |
| Photos and videos | Backblaze B2 | Already set up |
| Emails (verification, reset, HOD invites) | Resend, through Supabase | Already set up |

Only `apps/platform` is published. `apps/campusly-ai` and `apps/marketplace` are unused placeholders, and Campusly AI is the `/campusly` page inside the platform.

Your Supabase project is the same one for development and live, so there is **no new database to create**. What changes at go-live is the web address, so Supabase, Backblaze and the email links must be told about the new address (Steps 5 and 6).

---

## Step 0: Check the backend is ready (5 minutes)

Do this once. If you followed the earlier setup guides, everything is done.

1. **Migrations.** In Supabase, open **SQL Editor** and confirm every file in `supabase/migrations/` has been run, in file-name order. The newest two are `20261213000000_campusly_ai.sql` and `20261213200000_campusly_quota_and_grants.sql`. (Running one twice usually fails with "already exists". That means it was already applied.)
2. **Edge Functions.** All six must be deployed:
   ```powershell
   cd C:\Users\HomePC\Downloads\fustechhub\fustechhub
   pnpm exec supabase functions deploy media-upload-url --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy media-read-urls --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy hod-invite --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy campusly-chat --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy campusly-ingest --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy campusly-admin-test --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy campusly-admin --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy agent-notify --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy notify-update --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy share-update --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy share-image --project-ref pcqghwkofiajfnigiyrv
   ```
   Add `--use-api` to each command if Docker is not running.
3. **Secrets.** See what is set with `pnpm exec supabase secrets list --project-ref pcqghwkofiajfnigiyrv`. You should see the B2 keys, `RESEND_API_KEY`, `EMAIL_FROM`, `APP_BASE_URL`, `NVIDIA_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY` and `CAMPUSLY_CRON_SECRET`. (Only names are shown, never values.)

---

## Step 1: Check the project builds on your computer

A build that works here will work on Cloudflare. In PowerShell:

```powershell
cd C:\Users\HomePC\Downloads\fustechhub\fustechhub
pnpm install --frozen-lockfile
pnpm typecheck
pnpm --filter @fustechhub/platform build
```

You should end with `built in ...` and a folder `apps\platform\dist`. If `pnpm install --frozen-lockfile` complains that the lockfile is out of date, run `pnpm install` once and commit the changed `pnpm-lock.yaml` in Step 2.

---

## Step 2: Put the project on GitHub

### 2.1 One-time tools
- Install **Git for Windows** from git-scm.com (accept the defaults). Close and reopen PowerShell, then check `git --version`.
- Create a free account at github.com.

### 2.2 Tell Git who you are (once)
```powershell
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```
Use the same email as your GitHub account.

### 2.3 Create an empty repository on GitHub
1. On github.com click **+** (top right), then **New repository**.
2. Name: `fustechhub`. Choose **Private**.
3. Do **not** tick "Add a README", ".gitignore" or "license". Leave the repository completely empty.
4. Click **Create repository** and keep the page open. It shows your repository address, like `https://github.com/YOUR-USERNAME/fustechhub.git`.

### 2.4 Safety check before the first upload
The project's `.gitignore` already excludes `node_modules`, `dist`, and every `.env` file. Confirm it:

```powershell
cd C:\Users\HomePC\Downloads\fustechhub\fustechhub
git init
git add .
git status
```

Read the list. It must **not** contain any of these: `.env`, `.env.local`, `.env.b2`, `supabase/functions/.env`, `node_modules/`. Files named `.env.example` are fine. If a real `.env` file appears, stop and tell me before continuing.

A second check, which should print nothing:
```powershell
git ls-files | Select-String -Pattern "\.env($|\.local|\.b2)", "node_modules"
```

### 2.5 First commit and upload
```powershell
git commit -m "FUSTECHHub first upload"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/fustechhub.git
git push -u origin main
```
Replace `YOUR-USERNAME`. A browser window opens the first time so you can sign in to GitHub. Messages like "LF will be replaced by CRLF" are harmless.

Refresh the GitHub page: your files should be there. Open the `apps/platform` folder and confirm there is no `.env.local`.

---

## Step 3: Create the Cloudflare Pages site

1. Sign in at dash.cloudflare.com (create a free account if needed).
2. Go to **Workers & Pages**, then **Create**, then the **Pages** tab, then **Connect to Git**. (Cloudflare sometimes places Pages behind a small "Looking to deploy Pages? Get started" link. Use it if the Pages tab is not visible.)
3. Click **Connect GitHub**, allow Cloudflare to access your account, and choose **Only select repositories** then `fustechhub`.
4. Select the `fustechhub` repository and click **Begin setup**.
5. Fill in the build settings **exactly**:

| Field | Value |
|---|---|
| Project name | `fustechhub` (this becomes `fustechhub.pages.dev`; pick another if taken) |
| Production branch | `main` |
| Framework preset | `None` |
| Root directory | leave empty (the repository root) |
| Build command | `pnpm install --frozen-lockfile && pnpm --filter @fustechhub/platform build` |
| Build output directory | `apps/platform/dist` |

6. Open **Environment variables (advanced)** and add these. Add each one for both **Production** and **Preview** if the form asks:

| Variable | Value |
|---|---|
| `NODE_VERSION` | `20` |
| `PNPM_VERSION` | `9.15.0` |
| `VITE_SUPABASE_URL` | your project URL, `https://pcqghwkofiajfnigiyrv.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | the **anon / public** key from Supabase (Project Settings, API) |
| `VITE_SUPPORT_EMAIL` | the support email address you want shown on the Contact page |
| `VITE_SUPPORT_WHATSAPP` | the support WhatsApp number in international format with no plus sign, for example `2348012345678` |

   - `NODE_VERSION` and `PNPM_VERSION` matter. Cloudflare does not read the pnpm version from the project's lockfile, so without `PNPM_VERSION` it uses its own default version.
   - Only the **anon** key goes here. **Never** put the `service_role` key, an AI key, or a B2 key into Cloudflare. They live only in Supabase secrets.
   - Every `VITE_` value is baked into the site when it is built. If you change one later, you must redeploy (Step 8).

7. Click **Save and Deploy**. The first build takes two to four minutes. When it says **Success**, click the `https://fustechhub.pages.dev` link.

The file `apps/platform/public/_redirects` is already in the project. It makes links such as `/updates` still work when someone refreshes the page. To check, open `https://fustechhub.pages.dev/updates` directly. It should load the app (or the sign-in page), not a Cloudflare 404.

---

## Step 4: First look at the live site

Open the live address. If you see a blank page, press F12, open **Console**, and read the red message. "Missing VITE_SUPABASE_URL" means a variable in Step 3.6 is missing or misspelled. Fix it in **Settings, Environment variables**, then **Deployments, Retry deployment**.

Sign-in will not work properly until Step 5 is done.

---

## Step 5: Tell Supabase about the live address

In the Supabase dashboard open **Authentication, URL Configuration**.

1. **Site URL**: `https://fustechhub.pages.dev` (use your real address).
2. **Redirect URLs**: add all of these (keep the localhost ones so your own computer still works):
   - `https://fustechhub.pages.dev/**`
   - `https://fustechhub.pages.dev/profile-setup`
   - `https://fustechhub.pages.dev/reset-password`
   - `https://fustechhub.pages.dev/agent/login`
   - `https://fustechhub.pages.dev/agent/reset-password`
   - `https://fustechhub.pages.dev/hod/accept`

   Also add `https://*.fustechhub.pages.dev/**` only if you want Cloudflare's preview builds to sign in.
3. Click **Save**.
4. Update the address used inside HOD invitation emails:
   ```powershell
   pnpm exec supabase secrets set APP_BASE_URL=https://fustechhub.pages.dev --project-ref pcqghwkofiajfnigiyrv
   ```
   Then redeploy the function so it is sure to use it:
   ```powershell
   pnpm exec supabase functions deploy hod-invite --project-ref pcqghwkofiajfnigiyrv
   ```

---

## Step 6: Tell Backblaze B2 about the live address

Photo and video uploads go from the student's browser straight to B2, so B2 must allow your website address, exactly as you did for `localhost`.

1. In Backblaze open **Buckets**, choose your media bucket, then **CORS Rules**.
2. Add the live origin to the allowed origins, with **no trailing slash**: `https://fustechhub.pages.dev`
3. Keep the rule's other settings the same as the working localhost rule: allowed operations S3 PUT, GET and HEAD; allowed header `content-type`; exposed header `etag`.

Test by adding a profile photo on the live site.

---

## Step 7: Test the live site

Use a phone for part of this. Tick each one:

- [ ] Sign up with a new student email, receive the verification email, click the link, and land on the profile setup page of the **live** site, not localhost.
- [ ] Finish profile setup with a photo.
- [ ] Log out and log in again. Try "Forgot password".
- [ ] Open Updates, Find Students, Accommodation and a property's details page.
- [ ] Refresh the browser on `/updates` and on `/accommodation`. Neither should show a 404.
- [ ] Agent: register, verify the email, add a listing with photos and a short video.
- [ ] Admin: sign in to `/admin/login`, approve that listing, and see it appear for students.
- [ ] Campusly AI: ask a question and check the questions-left counter.
- [ ] The footer links (Privacy, Terms, Contact) and the Campus Map page open.
- [ ] On Android Chrome or iPhone Safari, choose "Add to Home Screen" and open it.

---

## Step 8: Updating the site later

For website changes:

```powershell
cd C:\Users\HomePC\Downloads\fustechhub\fustechhub
git add .
git commit -m "Describe what you changed"
git push
```

Cloudflare builds and publishes by itself in a few minutes. Watch it under **Workers & Pages, fustechhub, Deployments**.

- **Bad update?** In Deployments, open an older successful build and choose **Rollback to this deployment**.
- **Changed a `VITE_` variable?** Edit it under **Settings, Environment variables**, then **Deployments, Retry deployment** on the latest build.
- **Backend changes** are not published by GitHub. Run new SQL in the SQL Editor and deploy changed functions with `pnpm exec supabase functions deploy <name> --project-ref pcqghwkofiajfnigiyrv`.

---

## Step 9: Your own domain (optional)

1. In the Pages project open **Custom domains, Set up a custom domain** and enter it (for example `fustechhub.com.ng`). If the domain's DNS is on Cloudflare, it adds the records for you. Otherwise follow the CNAME instructions it shows.
2. When it shows **Active**, repeat these with the new address: Supabase Site URL and Redirect URLs (Step 5), `APP_BASE_URL` (Step 5), and the B2 CORS origin (Step 6). Keep the old `.pages.dev` entries during the change.
3. Check that your email sender domain in Resend is verified so verification emails reach inboxes.

---

## Troubleshooting

| What you see | Likely cause and fix |
|---|---|
| Build fails with a pnpm or "lockfile" error | Check `PNPM_VERSION=9.15.0` and that `pnpm-lock.yaml` was committed. |
| Build fails at `tsc` | Run `pnpm typecheck` on your computer and fix what it reports before pushing. |
| Live site is blank, console says missing `VITE_...` | A variable from Step 3.6 is missing. Add it, then retry the deployment. |
| Refreshing a page gives Cloudflare 404 | `apps/platform/public/_redirects` is missing or was not committed. It must contain `/*    /index.html   200`. |
| Verification or reset email opens `localhost` | Supabase Site URL and Redirect URLs (Step 5) were not updated. |
| "Redirect URL not allowed" after clicking an email link | That exact path is not in the Supabase Redirect URLs list. |
| Photos or videos fail with "The file could not be sent" | The live address is not in the B2 CORS rules (Step 6). |
| Campusly shows "having trouble" | The function is not deployed, or a provider key is missing. Check **Admin, Campusly AI, Test everything**. |
| HOD invitation link goes to the wrong site | `APP_BASE_URL` was not updated (Step 5.4). |
| Changed a `VITE_` value but nothing changed | Variables are read at build time. Retry the deployment. |

## Security rules to keep

- Keep the GitHub repository **Private**.
- Never commit `.env` files. If a real key is ever pushed to GitHub, treat it as leaked: create a new key at the provider, update the Supabase secret, and delete the old key.
- Cloudflare gets **only** the Supabase URL, the anon key, and the two public support contact values.
- The Supabase `service_role` key, AI keys, B2 keys and the Resend key stay in Supabase secrets.
