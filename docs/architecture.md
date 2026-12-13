# Architecture

## Applications

FUSTECHHub has three React apps. Each one builds to static files and is deployed as its own Cloudflare Pages project.

- **Main Platform** (`apps/platform`): homepage, accounts, student profiles, Find Students, accommodation, updates, campus map, settings, and the admin area.
- **Campusly AI**: a page inside the platform app (`/campusly`), so it shares the student's sign-in and theme. Its backend is three Edge Functions (`campusly-chat`, `campusly-ingest`, `campusly-admin-test`) plus shared code in `supabase/functions/_shared/campusly/`. `apps/campusly-ai` is an unused stub and can be deleted. See `docs/CAMPUSLY_AI_SETUP.md`.
- **Marketplace** (`apps/marketplace`): a Coming Soon page for now.

## Shared code

- `packages/ui` (`@fustechhub/ui`): components shared by the apps.
- `packages/shared` (`@fustechhub/shared`): the Supabase client, generated database types, shared types and utilities.

Apps import these packages directly from source through pnpm workspaces. The packages have no separate build step.

## Backend

- **Supabase PostgreSQL** holds all application data. Schema changes live in `supabase/migrations/`.
- **Row Level Security** controls who can read and write each table.
- **Supabase Auth** handles sign-up and login. Each app keeps its own session in V1.
- **Edge Functions** (`supabase/functions/`) handle work that needs secrets or elevated access: the Campusly AI endpoint and presigned Cloudflare R2 upload links.
- **Cloudflare R2** stores media files. The browser uploads directly to R2 with a presigned link, then saves the public URL in the database.

## How a request flows

1. The browser loads a static app from Cloudflare Pages.
2. For ordinary data, the app calls Supabase directly with the public anon key, and RLS applies.
3. For work that needs a secret, the app calls an Edge Function with the user's session token. The function checks the user before acting.
4. For uploads, the app asks `media-upload-url` for a link, uploads the file to R2, then stores the returned URL with its record.

## Decisions for V1

- Each app has its own sign-in.
- Admin is part of the Main Platform and is protected by a role check.
- Marketplace stays a Coming Soon page.
