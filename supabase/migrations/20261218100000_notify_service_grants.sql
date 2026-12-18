-- supabase/migrations/20261218100000_notify_service_grants.sql (NEW)
-- The notify-update function runs with the server (service_role) key. This project does not give that role
-- access to new tables automatically, so push_subscriptions (created with grants for signed-in users only)
-- could not be read by the function. These grants are server-side only. Students and the public get no new access.
grant select on public.profiles to service_role;
grant select, delete on public.push_subscriptions to service_role;
