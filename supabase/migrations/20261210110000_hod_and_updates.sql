-- 20261210110000_hod_and_updates.sql
-- HOD appointments (invitation + acceptance) and the shared Updates table.

-- ---------------------------------------------------------------- HOD tables
create table public.hod_appointments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  faculty text,
  department text,
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  appointed_by uuid,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  revoked_at timestamptz
);

-- A student can hold only one pending-or-active appointment at a time.
create unique index hod_one_open_appointment
  on public.hod_appointments (student_id) where status in ('pending', 'active');

create table public.hod_invitations (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.hod_appointments (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create index hod_invitations_appointment_idx on public.hod_invitations (appointment_id);

alter table public.hod_appointments enable row level security;
alter table public.hod_invitations enable row level security;
revoke all on public.hod_appointments, public.hod_invitations from anon, authenticated;

-- A student may read their own appointment (drives the sidebar item). Nothing else is exposed.
grant select on public.hod_appointments to authenticated;
create policy hod_appointments_own_read on public.hod_appointments
  for select to authenticated using (student_id = auth.uid());

create or replace function public.is_active_hod()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_active_user() and exists (
    select 1 from public.hod_appointments a
    where a.student_id = auth.uid() and a.status = 'active'
  );
$$;

create or replace function public.can_publish_updates()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or public.is_active_hod();
$$;

revoke all on function public.is_active_hod(), public.can_publish_updates() from public, anon;
grant execute on function public.is_active_hod(), public.can_publish_updates() to authenticated;

-- ---------------------------------------------------------------- invitations (service role only)
-- Called by the hod-invite Edge Function after it has confirmed the caller is an admin.
create or replace function public.create_hod_invitation(p_student_id uuid, p_admin_id uuid)
returns table (token text, student_email text, student_name text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_profile public.profiles%rowtype;
  v_appt public.hod_appointments%rowtype;
  v_token text;
  v_expires timestamptz := now() + interval '7 days';
  v_email text;
begin
  select * into v_profile from public.profiles where id = p_student_id;
  if not found then
    raise exception 'Student not found.' using errcode = 'P0002';
  end if;
  if v_profile.status <> 'active' then
    raise exception 'Suspended students cannot be invited.' using errcode = '22023';
  end if;

  select * into v_appt from public.hod_appointments
  where student_id = p_student_id and status in ('pending', 'active');

  if found then
    if v_appt.status = 'active' then
      raise exception 'This student is already an HOD.' using errcode = '23505';
    end if;
    -- Pending: a new invitation is allowed only once the previous one has expired.
    if exists (
      select 1 from public.hod_invitations i
      where i.appointment_id = v_appt.id and i.status = 'pending' and i.expires_at > now()
    ) then
      raise exception 'An invitation is already pending for this student.' using errcode = '23505';
    end if;
    update public.hod_invitations set status = 'cancelled'
    where appointment_id = v_appt.id and status = 'pending';
  else
    insert into public.hod_appointments (student_id, appointed_by)
    values (p_student_id, p_admin_id)
    returning * into v_appt;
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.hod_invitations (appointment_id, student_id, token_hash, expires_at)
  values (v_appt.id, p_student_id, encode(extensions.digest(v_token, 'sha256'), 'hex'), v_expires);

  select u.email into v_email from auth.users u where u.id = p_student_id;

  insert into public.admin_activity_log (kind, subject_name, actor_id)
  values ('hod_invited', v_profile.full_name, p_admin_id);

  return query select v_token, v_email, v_profile.full_name, v_expires;
end;
$$;

-- Used when the email could not be sent.
create or replace function public.cancel_hod_invitation(p_student_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt_id uuid;
begin
  select id into v_appt_id from public.hod_appointments
  where student_id = p_student_id and status = 'pending';
  if v_appt_id is null then return; end if;

  update public.hod_invitations set status = 'cancelled'
  where appointment_id = v_appt_id and status = 'pending';

  -- A pending appointment with no live invitation and no earlier history is removed.
  delete from public.hod_appointments a
  where a.id = v_appt_id
    and not exists (select 1 from public.hod_invitations i where i.appointment_id = a.id and i.status <> 'cancelled');
end;
$$;

revoke all on function public.create_hod_invitation(uuid, uuid), public.cancel_hod_invitation(uuid)
  from public, anon, authenticated;
grant execute on function public.create_hod_invitation(uuid, uuid), public.cancel_hod_invitation(uuid)
  to service_role;

-- ---------------------------------------------------------------- accepting an invitation
-- Both functions give the same generic error for every failure so a link reveals nothing.
create or replace function public.get_hod_invitation(p_token text)
returns table (student_name text, level text)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_inv public.hod_invitations%rowtype;
begin
  select * into v_inv from public.hod_invitations
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');

  if not found
     or v_inv.student_id is distinct from auth.uid()
     or v_inv.status <> 'pending'
     or v_inv.expires_at <= now()
     or not public.is_active_user() then
    raise exception 'This invitation is invalid or has expired.' using errcode = 'P0001';
  end if;

  return query select p.full_name, p.level::text from public.profiles p where p.id = v_inv.student_id;
end;
$$;

create or replace function public.accept_hod_invitation(p_token text, p_faculty text, p_department text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_inv public.hod_invitations%rowtype;
  v_name text;
begin
  select * into v_inv from public.hod_invitations
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
  for update;

  if not found
     or v_inv.student_id is distinct from auth.uid()
     or v_inv.status <> 'pending'
     or v_inv.expires_at <= now()
     or not public.is_active_user() then
    raise exception 'This invitation is invalid or has expired.' using errcode = 'P0001';
  end if;

  if coalesce(btrim(p_faculty), '') = '' or coalesce(btrim(p_department), '') = '' then
    raise exception 'Choose a faculty and a department.' using errcode = '22023';
  end if;

  update public.hod_invitations set status = 'accepted', accepted_at = now() where id = v_inv.id;

  update public.hod_appointments
  set status = 'active', faculty = btrim(p_faculty), department = btrim(p_department), accepted_at = now()
  where id = v_inv.appointment_id and status = 'pending';

  select full_name into v_name from public.profiles where id = v_inv.student_id;
  insert into public.admin_activity_log (kind, subject_name, actor_id)
  values ('hod_accepted', v_name, auth.uid());
end;
$$;

revoke all on function public.get_hod_invitation(text), public.accept_hod_invitation(text, text, text)
  from public, anon;
grant execute on function public.get_hod_invitation(text), public.accept_hod_invitation(text, text, text)
  to authenticated;

-- ---------------------------------------------------------------- admin HOD management
-- status: pending | accepted | expired (expired is computed from the latest invitation).
create or replace function public.admin_list_hods()
returns table (
  appointment_id uuid, student_id uuid, full_name text, username text, avatar_url text,
  level text, faculty text, department text, status text, invited_at timestamptz, expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  return query
  select a.id, a.student_id, p.full_name, p.username, p.avatar_url, p.level::text,
         coalesce(a.faculty, p.faculty), coalesce(a.department, p.department),
         case
           when a.status = 'active' then 'accepted'
           when li.expires_at is null or li.expires_at <= now() then 'expired'
           else 'pending'
         end,
         a.created_at, li.expires_at
  from public.hod_appointments a
  join public.profiles p on p.id = a.student_id
  left join lateral (
    select i.expires_at from public.hod_invitations i
    where i.appointment_id = a.id and i.status = 'pending'
    order by i.created_at desc limit 1
  ) li on true
  where a.status in ('pending', 'active')
  order by a.created_at desc;
end;
$$;

create or replace function public.admin_update_hod_assignment(p_appointment_id uuid, p_faculty text, p_department text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if coalesce(btrim(p_faculty), '') = '' or coalesce(btrim(p_department), '') = '' then
    raise exception 'Choose a faculty and a department.' using errcode = '22023';
  end if;

  update public.hod_appointments
  set faculty = btrim(p_faculty), department = btrim(p_department)
  where id = p_appointment_id and status in ('pending', 'active');

  if not found then
    raise exception 'HOD appointment not found.' using errcode = 'P0002';
  end if;
end;
$$;

-- Removes HOD privileges only. The student's account is untouched.
create or replace function public.admin_revoke_hod(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  update public.hod_appointments
  set status = 'revoked', revoked_at = now()
  where id = p_appointment_id and status in ('pending', 'active');

  if not found then
    raise exception 'HOD appointment not found.' using errcode = 'P0002';
  end if;

  update public.hod_invitations set status = 'cancelled'
  where appointment_id = p_appointment_id and status = 'pending';

  select p.full_name into v_name from public.hod_appointments a
  join public.profiles p on p.id = a.student_id where a.id = p_appointment_id;
  insert into public.admin_activity_log (kind, subject_name, actor_id)
  values ('hod_revoked', v_name, auth.uid());
end;
$$;

revoke all on function public.admin_list_hods(), public.admin_update_hod_assignment(uuid, text, text),
  public.admin_revoke_hod(uuid) from public, anon;
grant execute on function public.admin_list_hods(), public.admin_update_hod_assignment(uuid, text, text),
  public.admin_revoke_hod(uuid) to authenticated;

-- ---------------------------------------------------------------- updates
create table public.updates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null check (char_length(btrim(body)) between 1 and 20000),
  cover_image_key text check (cover_image_key is null or cover_image_key like 'updates/%'),
  cta_label text check (cta_label is null or char_length(btrim(cta_label)) between 1 and 60),
  cta_url text check (cta_url is null or cta_url ~* '^https?://[^\s]+$'),
  event_at timestamptz,
  publisher_id uuid default auth.uid(),
  publisher_role text not null default 'admin' check (publisher_role in ('admin', 'hod', 'faculty_rep')),
  publisher_name text not null default 'Admin',
  publisher_department text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint updates_cta_pair check ((cta_label is null) = (cta_url is null))
);

create index updates_created_idx on public.updates (created_at desc);
create index updates_publisher_idx on public.updates (publisher_id);

-- Publisher identity is decided here, never by the client.
create or replace function public.updates_set_publisher()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.is_admin();
  v_dept text;
  v_name text;
begin
  if tg_op = 'INSERT' then
    if v_admin then
      new.publisher_id := v_uid;
      new.publisher_role := 'admin';
      new.publisher_name := 'Admin';
      new.publisher_department := null;
    else
      select a.department, p.full_name into v_dept, v_name
      from public.hod_appointments a join public.profiles p on p.id = a.student_id
      where a.student_id = v_uid and a.status = 'active';
      if v_name is null then
        raise exception 'Only admins and active HODs can publish updates.' using errcode = '42501';
      end if;
      new.publisher_id := v_uid;
      new.publisher_role := 'hod';
      new.publisher_name := v_name;
      new.publisher_department := v_dept;
    end if;
    new.created_at := now();
  else
    -- Original attribution always survives an edit, including an admin editing someone else's post.
    new.publisher_id := old.publisher_id;
    new.publisher_role := old.publisher_role;
    new.publisher_name := old.publisher_name;
    new.publisher_department := old.publisher_department;
    new.created_at := old.created_at;
  end if;

  if not v_admin and new.cover_image_key is not null
     and new.cover_image_key not like 'updates/' || v_uid::text || '/%' then
    raise exception 'Invalid cover image.' using errcode = '22023';
  end if;

  new.updated_at := now();
  new.updated_by := v_uid;
  return new;
end;
$$;

create trigger updates_set_publisher
  before insert or update on public.updates
  for each row execute function public.updates_set_publisher();

alter table public.updates enable row level security;

revoke all on public.updates from anon, authenticated;
grant select on public.updates to anon, authenticated;
grant insert, update, delete on public.updates to authenticated;

create policy updates_public_read on public.updates for select to anon, authenticated using (true);
create policy updates_insert on public.updates for insert to authenticated
  with check (public.can_publish_updates());
create policy updates_update on public.updates for update to authenticated
  using (public.is_admin() or (publisher_id = auth.uid() and public.is_active_hod()))
  with check (public.is_admin() or (publisher_id = auth.uid() and public.is_active_hod()));
create policy updates_delete on public.updates for delete to authenticated
  using (public.is_admin() or (publisher_id = auth.uid() and public.is_active_hod()));
