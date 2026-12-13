# Agent Portal — setup and testing

## 1. Install and run
    pnpm install
    pnpm dev            # platform app
    pnpm typecheck
    pnpm build

## 2. Database (run in this order, Supabase SQL Editor or `pnpm exec supabase db push`)
1. supabase/migrations/20261211120000_agent_portal.sql
2. supabase/migrations/20261211130000_admin_activity_feed.sql

## 3. Edge Functions (two changed)
    pnpm exec supabase functions deploy media-upload-url --remote=pcqghwkofiajfnigiyrv
    pnpm exec supabase functions deploy media-read-urls  --remote=pcqghwkofiajfnigiyrv
(add --use-api if Docker is the problem). B2 secrets are unchanged; Cloudflare R2 config is untouched.

## 4. Supabase Auth settings (dashboard)
- Authentication > Providers > Email: turn "Confirm email" ON.
- Authentication > URL Configuration: add redirect URLs
  <your-site>/agent/login and <your-site>/agent/reset-password (plus localhost versions for testing).
- Authentication > SMTP: use your Resend SMTP with a FUSTECHHub sender so verification and reset emails are branded.

## 5. Manual tests (not yet run in a browser)
Agent: register > email arrives > verify > login > dashboard > add listing (3-4 photos, optional video) >
shows Awaiting approval > admin approves > appears on public /accommodation (logged out too) >
agent edits (public version unchanged) > admin approves/rejects > agent requests deletion >
admin approves > listing disappears. Also: agent cannot open student pages; unverified agent cannot log in.
Admin: Overview activity dropdown (Today/7 days/month), Show more, delete one, Clear.
