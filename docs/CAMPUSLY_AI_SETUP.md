# Campusly AI: setup, testing and deployment

Campusly AI is a page inside the platform app (`/campusly`). Its backend runs on Supabase Edge Functions.
No AI key is ever in the browser. Cloudflare Pages, Supabase and Backblaze B2 are unchanged.

## What was built

| Part | Where |
|---|---|
| Chat page | `apps/platform/src/pages/campusly/index.tsx`, `services/campusly.ts`, `lib/miniMarkdown.tsx` |
| Admin page (API tests + knowledge base) | `apps/platform/src/pages/admin/AdminCampuslyPage.tsx` (menu: Admin > Campusly AI) |
| Chat function (streaming, failover, retrieval) | `supabase/functions/campusly-chat` |
| Ingestion function | `supabase/functions/campusly-ingest` |
| Admin-only test function | `supabase/functions/campusly-admin-test` |
| Shared code (ONE config used everywhere) | `supabase/functions/_shared/campusly/` (`config.ts`, `chat.ts`, `nvidia.ts`, `rag.ts`, `ingest.ts`, `selftest.ts`, `http.ts`) |
| Database | `supabase/migrations/20261213000000_campusly_ai.sql` (pgvector) |
| Command-line API test | `pnpm campusly:test` |
| Offline logic tests | `pnpm campusly:logic-test` |

## Models and endpoints (checked against provider documentation, December 2026)

| Job | Model | Endpoint |
|---|---|---|
| Chat 1st | Groq `openai/gpt-oss-120b` (text only) | `https://api.groq.com/openai/v1/chat/completions` |
| Chat 2nd | Gemini `gemini-3.5-flash` (images + PDF) | `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:streamGenerateContent?alt=sse` |
| Chat 3rd | NVIDIA `nvidia/nemotron-3.5-super-vl-120b-a12b` (images) | `https://integrate.api.nvidia.com/v1/chat/completions` |
| Embeddings | `nvidia/nemotron-3.5-embed-8b` | `https://integrate.api.nvidia.com/v1/embeddings` |
| Reranking | `nvidia/nemotron-3.5-rerank-8b` | `https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-8b/reranking` |
| Document parsing | `nvidia/nemotron-3.5-parse` | `https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-parse/parse` |

Groq's older Llama models used earlier were retired in 2026, so `openai/gpt-oss-120b` is used. Every model ID,
endpoint and timeout can be changed in `_shared/campusly/config.ts` or with the environment variables listed
in `supabase/functions/.env.example`. Provider order is `CAMPUSLY_PROVIDER_ORDER` (default `groq,gemini,nvidia`).

Embeddings are cut from the model's native 4096 numbers to **1024** using the API's `dimensions` option so they can be indexed
(pgvector indexes up to 2000). `EMBED_DIMENSIONS` in config and `vector(1024)` in the migration must match; change both and re-ingest if you ever change it.

## One-time setup

1. **Database.** Open `supabase/migrations/20261213000000_campusly_ai.sql`, copy the FILE CONTENTS into the Supabase SQL Editor and run it.
   (If it says the `vector` extension is unavailable, enable "vector" under Database > Extensions and run it again.)
2. **Keys (you set these, never paste them in chat or code):**
   ```powershell
   pnpm exec supabase secrets set NVIDIA_API_KEY=... GEMINI_API_KEY=... GROQ_API_KEY=... CAMPUSLY_CRON_SECRET=<a long random string> --project-ref pcqghwkofiajfnigiyrv
   ```
   One `NVIDIA_API_KEY` covers Nemotron chat, embed, rerank and parse.
3. **Deploy the three functions:**
   ```powershell
   pnpm exec supabase functions deploy campusly-chat --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy campusly-ingest --project-ref pcqghwkofiajfnigiyrv
   pnpm exec supabase functions deploy campusly-admin-test --project-ref pcqghwkofiajfnigiyrv
   ```
   (Add `--use-api` if Docker is not running.)
4. **Test the services:** sign in to the admin area, open **Campusly AI** in the menu, press **Test everything**.
5. **Official website address.** The official FUSTECH website address was not confirmed, so the seeded value
   `https://fustech.edu.ng` must be checked. In the admin page, fix the address, press **Save address**, then **Read website now**.
6. **Load FUSTECHHub data:** press **Sync updates and accommodation**. Do this again after new updates are posted, or schedule it (below).

## Local testing

Copy `supabase/functions/.env.example` to `supabase/functions/.env` and fill in the three keys (the file is git-ignored). Then:

```powershell
pnpm campusly:test            # all six checks
pnpm campusly:test embed      # one check: groq | gemini | nvidia | embed | rerank | parse
pnpm campusly:logic-test      # offline logic tests (no keys needed)
```

The command-line test uses the same configuration and the same test code as the deployed admin function.

## Scheduled ingestion (optional but recommended)

In the SQL Editor, store the secret once in Vault, then schedule (replace the project address and secret name as shown):

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('<the same value as CAMPUSLY_CRON_SECRET>', 'campusly_cron_secret');

select cron.schedule('campusly-daily-ingest', '0 3 * * *', $$
  select net.http_post(
    url := 'https://pcqghwkofiajfnigiyrv.supabase.co/functions/v1/campusly-ingest',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'campusly_cron_secret')),
    body := '{"action":"run_all"}'::jsonb);
$$);
```

Each run reads at most 12 new or changed website pages (so a run stays inside the time limit); a large site fills in over several nights.

## Privacy and security

- Keys exist only as Supabase secrets / `supabase/functions/.env`. They are not in the browser, the database or Git.
- Only active student accounts can chat. Only admins can run tests or ingestion. Agents, suspended students and visitors are refused.
- Pictures and PDFs are sent from the student's browser to the chat function, forwarded to the AI provider and dropped. They are not saved in Supabase or Backblaze, and request bodies are never logged (logs hold only provider names and outcomes).
- **Provider retention:** once a file is sent to Groq, Google or NVIDIA, their own data-retention and abuse-monitoring policies apply. Free-tier API terms may allow use of data for improvement. Check each provider's current terms before inviting students to upload sensitive documents.
- Conversations are not saved. Refreshing the page clears them. Rate limiting stores counts only (12 per minute, 200 per day per student).
- Answers use only the knowledge base, the published updates and any attached file. When nothing reliable is found, Campusly says so. Update cards are built from database rows (validated against what was retrieved), never from model text.
- The old `apps/campusly-ai` stub app is no longer used.

## Update: how Campusly answers (December 2026)

- **Every question searches every source.** Official website pages, the admin knowledge base, FUSTECHHub content and the newest published updates are all searched together, and the best evidence is used. The words "fustech", "campus" or "hub" no longer pick a source.
- **Admin knowledge base:** Admin, Campusly AI, "Knowledge you add". Type confirmed facts and Campusly can use them at once. Requires migration `20261216000000_campusly_knowledge.sql`.
- **Live web search:** when stored knowledge is weak, or a fresh question has no official source, Campusly checks the web through the existing Gemini key (Google Search grounding) and labels the result unofficial. Switch it off in Admin, Campusly AI, Settings. No new key is needed.
- **Page reader (backup):** if the official site cannot be downloaded directly (JavaScript or bot protection), pages are read through a page-reader service. An optional `JINA_API_KEY` secret raises its rate limit.
- **Deploy:** run the migration, then deploy `campusly-chat`, `campusly-ingest` and `campusly-admin`.
