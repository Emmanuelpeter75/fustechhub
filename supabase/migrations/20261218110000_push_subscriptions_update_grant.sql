-- supabase/migrations/20261218110000_push_subscriptions_update_grant.sql (NEW)
-- The app saves a device with "insert, or update if it already exists" (an upsert). Postgres needs the UPDATE
-- privilege for that, even when the row is new. Without it every save failed silently, so no device was ever
-- stored and update notifications reached nobody. The existing policy still limits each student to their own rows.
grant update on public.push_subscriptions to authenticated;
