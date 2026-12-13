# Setup

## Prerequisites

- Node.js 20 (see `.nvmrc`)
- pnpm 9: `npm install -g pnpm@9`
- Docker Desktop, only if you run Supabase locally

## First-time setup

1. From the project root, run `pnpm install`.
2. In each app folder, copy `.env.example` to `.env.local` and fill in the values. See [environment.md](environment.md).
3. Start the apps you need:
   - `pnpm dev:platform` at http://localhost:5173
   - `pnpm dev:campusly-ai` at http://localhost:5174
   - `pnpm dev:marketplace` at http://localhost:5175

## Local Supabase

```bash
npx supabase start
npx supabase db reset
npx supabase gen types typescript --local > packages/shared/src/supabase/database.types.ts
```

`db reset` applies the migrations and the seed file. Run the last command after each schema change.

To run Edge Functions locally, copy `supabase/functions/.env.example` to `supabase/functions/.env`, then run:

```bash
npx supabase functions serve --env-file supabase/functions/.env
```

## Cloudflare Pages

Create one Pages project per app from this repository. Leave the root directory blank and use these settings:

| Project | Build command | Output directory |
|---|---|---|
| Platform | `pnpm --filter @fustechhub/platform build` | `apps/platform/dist` |
| Campusly AI | `pnpm --filter @fustechhub/campusly-ai build` | `apps/campusly-ai/dist` |
| Marketplace | `pnpm --filter @fustechhub/marketplace build` | `apps/marketplace/dist` |

Add the `VITE_` variables from [environment.md](environment.md) to each project's environment settings, and set `NODE_VERSION` to `20`.
