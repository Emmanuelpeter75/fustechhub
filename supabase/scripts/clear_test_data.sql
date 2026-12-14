-- Clears test data before launch. KEEPS: admin accounts, schema, Campusly settings and knowledge base, campus_places.
-- Run in the Supabase SQL editor. Step 1 first (preview), then step 2.

-- STEP 1: preview what will be removed
select
  (select count(*) from auth.users where id not in (select user_id from public.admin_users)) as accounts_to_delete,
  (select count(*) from public.admin_users) as admins_kept,
  (select count(*) from public.accommodation_listings) as listings,
  (select count(*) from public.updates) as updates;

-- STEP 2: delete (select this block and run it separately)
begin;
  delete from public.listing_change_requests;
  delete from public.accommodation_listings;
  delete from public.updates;
  delete from public.user_blocks;
  delete from public.profile_contacts;
  delete from public.hod_invitations;
  delete from public.hod_appointments;
  delete from public.admin_activity_log;
  delete from public.admin_dismissed_activity;
  delete from public.campusly_rate_limits;
  delete from public.campusly_usage;
  -- Removes every non-admin account; profiles and agents linked to them go with it.
  delete from auth.users where id not in (select user_id from public.admin_users);
  delete from public.profiles where id not in (select user_id from public.admin_users);
commit;
