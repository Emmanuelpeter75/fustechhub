# Environment variables

Never put a secret key in a `VITE_` variable. Every `VITE_` variable is included in the browser build and is visible to anyone.

## Frontend apps

Used by `apps/platform` and `apps/campusly-ai`. Copy each app's `.env.example` to `.env.local`.

| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Public anon key. Access is controlled by RLS. |

The Marketplace app has no variables yet.

## Edge Functions

Local values go in `supabase/functions/.env`. Production secrets are set with the Supabase CLI.

| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Set automatically when deployed. Needed locally. |
| `SUPABASE_ANON_KEY` | Set automatically when deployed. Needed locally. |
| `R2_ACCOUNT_ID` | Cloudflare account ID for R2 |
| `R2_ACCESS_KEY_ID` | R2 API token access key |
| `R2_SECRET_ACCESS_KEY` | R2 API token secret |
| `R2_BUCKET_NAME` | Name of the R2 bucket |
| `R2_PUBLIC_BASE_URL` | Public URL of the bucket, used to build stored file links |

Example production command:

```bash
npx supabase secrets set R2_ACCOUNT_ID=your-value
```

Supabase reserves secret names that start with `SUPABASE_`, so do not set those in production. Campusly AI keys (`NVIDIA_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `CAMPUSLY_CRON_SECRET`) are set as Supabase secrets. See `docs/CAMPUSLY_AI_SETUP.md`.
