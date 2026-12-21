-- 0009: security fixes from the 2026-12-21 audit + shared helpers.
--
-- Fixes:
--  * adult_leave_settings: the old FOR ALL policy let any member DELETE other
--    adults' leave settings (WITH CHECK does not apply to DELETE). Policies are
--    now split per command; only the household owner or the member the row
--    belongs to may write it.
--  * household_members: direct INSERT is removed entirely. Memberships are
--    created only by the SECURITY DEFINER RPCs create_household() (bootstrap
--    owner) and accept_household_invitation() (role forced to 'adult'), so an
--    owner can no longer insert arbitrary user_ids as owner, bypassing the
--    invitation/consent flow. A trigger also protects the last owner from
--    demotion/deletion (orphaned households).
--  * Invitation tokens: only a SHA-256 hash is stored (enforced by a CHECK on
--    the hash format); the plaintext token never touches the database.
--  * digest()/pgcrypto schema problem: on Supabase, pgcrypto typically lives
--    in the `extensions` schema, so the unqualified digest() call in 0002 with
--    search_path=public could fail on a live project. We avoid pgcrypto
--    entirely and use the core PostgreSQL sha256(bytea) function (PG 14+,
--    Supabase runs 15+), which needs no extension and no schema qualification.
--  * children/trips/trip child tables: FOR ALL policies split per command.
--    Children are owner-writable; trips are member-writable but deletable only
--    by the owner or the creator.
--  * Helper functions get a fixed search_path and EXECUTE is revoked from
--    PUBLIC/anon.
--
-- Idempotent where possible: safe to re-run on a database that already has
-- 0001-0008 (and safe to re-run itself).

-- ---------------------------------------------------------------------------
-- Extensions / hashing
-- ---------------------------------------------------------------------------
-- pgcrypto is kept only for gen_random_uuid() compatibility on very old
-- setups; on Supabase it already exists in `extensions` and this is a no-op.
-- Nothing in 0009+ depends on pgcrypto being in `public`.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- SHA-256 hex of a text value, using only core PostgreSQL.
create or replace function public.sha256_hex(input text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select encode(sha256(convert_to(input, 'UTF8')), 'hex');
$$;
revoke all on function public.sha256_hex(text) from public, anon;
grant execute on function public.sha256_hex(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Membership helpers (SECURITY DEFINER to avoid recursive RLS evaluation)
-- ---------------------------------------------------------------------------
create or replace function public.is_household_member(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1 from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = auth.uid()
  );
$$;

create or replace function public.is_household_owner(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1 from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = auth.uid()
      and hm.role = 'owner'
  );
$$;

-- Current caller's household_members.id in a household (null if not a member).
create or replace function public.current_member_id(target_household_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select hm.id from public.household_members hm
  where hm.household_id = target_household_id and hm.user_id = auth.uid()
  limit 1;
$$;

-- Household that owns a trip (null if the trip does not exist).
create or replace function public.trip_household_id(target_trip_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select t.household_id from public.trips t where t.id = target_trip_id;
$$;

revoke all on function public.is_household_member(uuid) from public, anon;
revoke all on function public.is_household_owner(uuid) from public, anon;
revoke all on function public.current_member_id(uuid) from public, anon;
revoke all on function public.trip_household_id(uuid) from public, anon;
grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_owner(uuid) to authenticated;
grant execute on function public.current_member_id(uuid) to authenticated;
grant execute on function public.trip_household_id(uuid) to authenticated;

-- Generic updated_at maintenance, reused by tables added in 0010+.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- households: no direct INSERT (bootstrap via create_household RPC only)
-- ---------------------------------------------------------------------------
alter table public.households enable row level security;
drop policy if exists "households_select_member" on public.households;
drop policy if exists "households_insert" on public.households;
drop policy if exists "households_update_owner" on public.households;
drop policy if exists "households_delete_owner" on public.households;
create policy "households_select_member" on public.households
  for select to authenticated using (public.is_household_member(id));
create policy "households_update_owner" on public.households
  for update to authenticated
  using (public.is_household_owner(id))
  with check (public.is_household_owner(id));
create policy "households_delete_owner" on public.households
  for delete to authenticated using (public.is_household_owner(id));
revoke insert on public.households from authenticated;
grant select, update, delete on public.households to authenticated;

-- Recreate the bootstrap RPC with a fixed search_path (same signature).
create or replace function public.create_household(
  household_name text,
  household_home_city text default null,
  household_home_country char(2) default null,
  household_timezone text default 'Europe/Berlin',
  member_display_name text default 'Household owner'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  new_household_id uuid;
  creator_email text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if nullif(trim(household_name), '') is null then
    raise exception 'Household name is required';
  end if;
  if household_home_country is not null and household_home_country !~ '^[A-Z]{2}$' then
    raise exception 'home_country must be an ISO 3166-1 alpha-2 code';
  end if;

  select lower(email) into creator_email from auth.users where id = auth.uid();

  insert into public.households(name, home_city, home_country, timezone)
  values (trim(household_name), household_home_city, household_home_country,
          coalesce(nullif(trim(household_timezone), ''), 'Europe/Berlin'))
  returning id into new_household_id;

  insert into public.household_members(household_id, user_id, role, display_name, email)
  values (new_household_id, auth.uid(), 'owner',
          coalesce(nullif(trim(member_display_name), ''), 'Household owner'),
          creator_email);

  return new_household_id;
end;
$$;
revoke all on function public.create_household(text,text,char,text,text) from public, anon;
grant execute on function public.create_household(text,text,char,text,text) to authenticated;

-- ---------------------------------------------------------------------------
-- household_members: insert only via RPC; last-owner protection
-- ---------------------------------------------------------------------------
alter table public.household_members enable row level security;
drop policy if exists "members_select_household" on public.household_members;
drop policy if exists "members_insert_owner_only" on public.household_members;
drop policy if exists "members_update_owner_only" on public.household_members;
drop policy if exists "members_update_owner_or_self" on public.household_members;
drop policy if exists "members_delete_owner_or_self" on public.household_members;
create policy "members_select_household" on public.household_members
  for select to authenticated using (public.is_household_member(household_id));
-- Deliberately NO insert policy: see header. create_household() and
-- accept_household_invitation() are SECURITY DEFINER and bypass RLS.
create policy "members_update_owner_only" on public.household_members
  for update to authenticated
  using (public.is_household_owner(household_id))
  with check (public.is_household_owner(household_id));
create policy "members_delete_owner_or_self" on public.household_members
  for delete to authenticated
  using (user_id = auth.uid() or public.is_household_owner(household_id));
revoke insert on public.household_members from authenticated;
grant select, update, delete on public.household_members to authenticated;

-- Identity columns are immutable through the API, and the last owner of a
-- household can neither be demoted nor removed. (The service role bypasses
-- RLS but not triggers; account deletion in 0012 deletes whole households
-- first, which cascades, so it is not blocked by this guard.)
create or replace function public.guard_household_member_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  owner_count integer;
begin
  if tg_op = 'UPDATE' then
    if new.household_id <> old.household_id or new.user_id <> old.user_id then
      raise exception 'household_id and user_id of a membership are immutable';
    end if;
    if old.role = 'owner' and new.role <> 'owner' then
      select count(*) into owner_count from public.household_members
        where household_id = old.household_id and role = 'owner';
      if owner_count <= 1 then
        raise exception 'Cannot demote the last owner of a household';
      end if;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    -- Cascade deletes from households/auth.users arrive with the parent row
    -- already gone; only guard direct membership deletions.
    if old.role = 'owner'
       and exists (select 1 from public.households h where h.id = old.household_id)
       and exists (select 1 from auth.users u where u.id = old.user_id) then
      select count(*) into owner_count from public.household_members
        where household_id = old.household_id and role = 'owner';
      if owner_count <= 1 then
        raise exception 'Cannot remove the last owner of a household; delete the household or promote another owner first';
      end if;
    end if;
    return old;
  end if;
  return null;
end;
$$;
drop trigger if exists household_members_guard on public.household_members;
create trigger household_members_guard
  before update or delete on public.household_members
  for each row execute function public.guard_household_member_change();

-- ---------------------------------------------------------------------------
-- household_invitations: hash-only tokens, revocation, core sha256
-- ---------------------------------------------------------------------------
alter table public.household_invitations
  add column if not exists revoked_at timestamptz,
  add column if not exists accepted_by uuid references auth.users(id) on delete set null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'household_invitations_token_hash_format') then
    alter table public.household_invitations
      add constraint household_invitations_token_hash_format
      check (token_hash ~ '^[0-9a-f]{64}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'household_invitations_email_format') then
    alter table public.household_invitations
      add constraint household_invitations_email_format
      check (email = lower(email) and position('@' in email) > 1);
  end if;
end $$;

alter table public.household_invitations enable row level security;
drop policy if exists "invitations_select_owner" on public.household_invitations;
drop policy if exists "invitations_delete_owner" on public.household_invitations;
create policy "invitations_select_owner" on public.household_invitations
  for select to authenticated using (public.is_household_owner(household_id));
create policy "invitations_delete_owner" on public.household_invitations
  for delete to authenticated using (public.is_household_owner(household_id));
-- No insert/update policies: creation/acceptance/revocation go through RPCs,
-- so token_hash can never be written directly by a client.
revoke insert, update on public.household_invitations from authenticated;
grant select, delete on public.household_invitations to authenticated;

create or replace function public.create_household_invitation(
  target_household_id uuid,
  invite_email text,
  invite_display_name text,
  invite_token_hash text
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare invitation_id uuid;
begin
  if auth.uid() is null or not public.is_household_owner(target_household_id) then
    raise exception 'Household owner permission required';
  end if;
  if nullif(trim(invite_email), '') is null or position('@' in invite_email) <= 1 then
    raise exception 'A valid email is required';
  end if;
  -- The client sends sha256(token) hex; the plaintext token is shown to the
  -- owner exactly once (in the invite link fragment) and never stored.
  if invite_token_hash is null or invite_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid invitation token hash';
  end if;
  if exists (
    select 1 from public.household_members hm
    where hm.household_id = target_household_id
      and lower(coalesce(hm.email, '')) = lower(trim(invite_email))
  ) then
    raise exception 'That email already belongs to a household member';
  end if;

  -- A fresh invitation supersedes older pending ones for the same email.
  update public.household_invitations
     set revoked_at = now()
   where household_id = target_household_id
     and email = lower(trim(invite_email))
     and accepted_at is null and revoked_at is null;

  insert into public.household_invitations(household_id, email, display_name, token_hash, expires_at, created_by)
  values (target_household_id, lower(trim(invite_email)),
          coalesce(nullif(trim(invite_display_name), ''), 'Family member'),
          invite_token_hash, now() + interval '7 days', auth.uid())
  returning id into invitation_id;
  return invitation_id;
end;
$$;

create or replace function public.accept_household_invitation(invitation_token text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  invitation public.household_invitations%rowtype;
  current_email text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if invitation_token is null or length(invitation_token) < 16 then
    raise exception 'Invitation is invalid, expired, or already used';
  end if;
  select lower(email) into current_email from auth.users where id = auth.uid();
  if current_email is null then raise exception 'Authenticated email required'; end if;

  select * into invitation
  from public.household_invitations
  where token_hash = public.sha256_hex(invitation_token)
    and accepted_at is null and revoked_at is null and expires_at > now()
  for update;

  if not found then raise exception 'Invitation is invalid, expired, or already used'; end if;
  if current_email <> invitation.email then
    raise exception 'Sign in with the invited email address';
  end if;

  -- Role is forced to 'adult': an invitation can never grant ownership.
  insert into public.household_members(household_id, user_id, role, display_name, email)
  values (invitation.household_id, auth.uid(), 'adult', invitation.display_name, current_email)
  on conflict (household_id, user_id) do nothing;

  update public.household_invitations
     set accepted_at = now(), accepted_by = auth.uid()
   where id = invitation.id;
  return invitation.household_id;
end;
$$;

create or replace function public.revoke_household_invitation(invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare target_household_id uuid;
begin
  select household_id into target_household_id
    from public.household_invitations where id = invitation_id;
  if target_household_id is null or not public.is_household_owner(target_household_id) then
    raise exception 'Household owner permission required';
  end if;
  update public.household_invitations set revoked_at = now()
   where id = invitation_id and accepted_at is null;
end;
$$;

revoke all on function public.create_household_invitation(uuid,text,text,text) from public, anon;
revoke all on function public.accept_household_invitation(text) from public, anon;
revoke all on function public.revoke_household_invitation(uuid) from public, anon;
grant execute on function public.create_household_invitation(uuid,text,text,text) to authenticated;
grant execute on function public.accept_household_invitation(text) to authenticated;
grant execute on function public.revoke_household_invitation(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- adult_leave_settings: per-command policies (audit fix)
-- Write access: household owner, or the member the row belongs to.
-- ---------------------------------------------------------------------------
alter table public.adult_leave_settings enable row level security;
drop policy if exists "adult_leave_household_access" on public.adult_leave_settings;
drop policy if exists "adult_leave_select_member" on public.adult_leave_settings;
drop policy if exists "adult_leave_insert_owner_or_self" on public.adult_leave_settings;
drop policy if exists "adult_leave_update_owner_or_self" on public.adult_leave_settings;
drop policy if exists "adult_leave_delete_owner_or_self" on public.adult_leave_settings;
create policy "adult_leave_select_member" on public.adult_leave_settings
  for select to authenticated using (public.is_household_member(household_id));
create policy "adult_leave_insert_owner_or_self" on public.adult_leave_settings
  for insert to authenticated with check (
    exists (select 1 from public.household_members hm
            where hm.id = household_member_id and hm.household_id = adult_leave_settings.household_id)
    and (public.is_household_owner(household_id)
         or household_member_id = public.current_member_id(household_id))
  );
create policy "adult_leave_update_owner_or_self" on public.adult_leave_settings
  for update to authenticated
  using (public.is_household_owner(household_id)
         or household_member_id = public.current_member_id(household_id))
  with check (
    exists (select 1 from public.household_members hm
            where hm.id = household_member_id and hm.household_id = adult_leave_settings.household_id)
    and (public.is_household_owner(household_id)
         or household_member_id = public.current_member_id(household_id))
  );
create policy "adult_leave_delete_owner_or_self" on public.adult_leave_settings
  for delete to authenticated
  using (public.is_household_owner(household_id)
         or household_member_id = public.current_member_id(household_id));
grant select, insert, update, delete on public.adult_leave_settings to authenticated;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'adult_leave_settings_working_weekdays_valid') then
    alter table public.adult_leave_settings
      add constraint adult_leave_settings_working_weekdays_valid
      check (working_weekdays <@ array[1,2,3,4,5,6,7]::smallint[]);
  end if;
end $$;
drop trigger if exists adult_leave_settings_updated_at on public.adult_leave_settings;
create trigger adult_leave_settings_updated_at
  before update on public.adult_leave_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- children: readable by members, writable by owner only
-- ---------------------------------------------------------------------------
alter table public.children enable row level security;
drop policy if exists "children_household_access" on public.children;
drop policy if exists "children_select_member" on public.children;
drop policy if exists "children_insert_owner" on public.children;
drop policy if exists "children_update_owner" on public.children;
drop policy if exists "children_delete_owner" on public.children;
create policy "children_select_member" on public.children
  for select to authenticated using (public.is_household_member(household_id));
create policy "children_insert_owner" on public.children
  for insert to authenticated with check (public.is_household_owner(household_id));
create policy "children_update_owner" on public.children
  for update to authenticated
  using (public.is_household_owner(household_id))
  with check (public.is_household_owner(household_id));
create policy "children_delete_owner" on public.children
  for delete to authenticated using (public.is_household_owner(household_id));
grant select, insert, update, delete on public.children to authenticated;

-- ---------------------------------------------------------------------------
-- trips + child tables: per-command policies.
-- Members collaborate on trips; deleting a trip needs owner or creator.
-- ---------------------------------------------------------------------------
alter table public.trips
  add column if not exists travellers jsonb not null default '[]'::jsonb,
  add column if not exists origin_city text,
  add column if not exists destination_summary text,
  add column if not exists is_detailed boolean not null default false,
  add column if not exists detailed_at timestamptz;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'trips_travellers_is_array') then
    alter table public.trips add constraint trips_travellers_is_array
      check (jsonb_typeof(travellers) = 'array');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'trips_currency_format') then
    alter table public.trips add constraint trips_currency_format
      check (currency ~ '^[A-Z]{3}$');
  end if;
end $$;

alter table public.trips enable row level security;
drop policy if exists "trips_household_access" on public.trips;
drop policy if exists "trips_select_member" on public.trips;
drop policy if exists "trips_insert_member" on public.trips;
drop policy if exists "trips_update_member" on public.trips;
drop policy if exists "trips_delete_owner_or_creator" on public.trips;
create policy "trips_select_member" on public.trips
  for select to authenticated using (public.is_household_member(household_id));
create policy "trips_insert_member" on public.trips
  for insert to authenticated with check (public.is_household_member(household_id));
create policy "trips_update_member" on public.trips
  for update to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy "trips_delete_owner_or_creator" on public.trips
  for delete to authenticated
  using (public.is_household_owner(household_id) or created_by = auth.uid());
grant select, insert, update, delete on public.trips to authenticated;
drop trigger if exists trips_updated_at on public.trips;
create trigger trips_updated_at before update on public.trips
  for each row execute function public.set_updated_at();

-- Coordinate sanity for stops (audit M4).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'trip_stops_latitude_range') then
    alter table public.trip_stops add constraint trip_stops_latitude_range
      check (latitude is null or (latitude >= -90 and latitude <= 90));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'trip_stops_longitude_range') then
    alter table public.trip_stops add constraint trip_stops_longitude_range
      check (longitude is null or (longitude >= -180 and longitude <= 180));
  end if;
end $$;

-- trip_stops / transport_legs / accommodations / trip_activities
alter table public.trip_stops enable row level security;
drop policy if exists "trip_stops_household_access" on public.trip_stops;
drop policy if exists "trip_stops_select_member" on public.trip_stops;
drop policy if exists "trip_stops_insert_member" on public.trip_stops;
drop policy if exists "trip_stops_update_member" on public.trip_stops;
drop policy if exists "trip_stops_delete_member" on public.trip_stops;
create policy "trip_stops_select_member" on public.trip_stops
  for select to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)));
create policy "trip_stops_insert_member" on public.trip_stops
  for insert to authenticated
  with check (public.is_household_member(public.trip_household_id(trip_id)));
create policy "trip_stops_update_member" on public.trip_stops
  for update to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)))
  with check (public.is_household_member(public.trip_household_id(trip_id)));
create policy "trip_stops_delete_member" on public.trip_stops
  for delete to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)));

alter table public.transport_legs enable row level security;
drop policy if exists "transport_legs_household_access" on public.transport_legs;
drop policy if exists "transport_legs_select_member" on public.transport_legs;
drop policy if exists "transport_legs_insert_member" on public.transport_legs;
drop policy if exists "transport_legs_update_member" on public.transport_legs;
drop policy if exists "transport_legs_delete_member" on public.transport_legs;
create policy "transport_legs_select_member" on public.transport_legs
  for select to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)));
create policy "transport_legs_insert_member" on public.transport_legs
  for insert to authenticated with check (
    public.is_household_member(public.trip_household_id(trip_id))
    and exists (select 1 from public.trip_stops s where s.id = from_stop_id and s.trip_id = transport_legs.trip_id)
    and exists (select 1 from public.trip_stops s where s.id = to_stop_id and s.trip_id = transport_legs.trip_id)
  );
create policy "transport_legs_update_member" on public.transport_legs
  for update to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)))
  with check (
    public.is_household_member(public.trip_household_id(trip_id))
    and exists (select 1 from public.trip_stops s where s.id = from_stop_id and s.trip_id = transport_legs.trip_id)
    and exists (select 1 from public.trip_stops s where s.id = to_stop_id and s.trip_id = transport_legs.trip_id)
  );
create policy "transport_legs_delete_member" on public.transport_legs
  for delete to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)));

alter table public.accommodations enable row level security;
drop policy if exists "accommodations_household_access" on public.accommodations;
drop policy if exists "accommodations_select_member" on public.accommodations;
drop policy if exists "accommodations_insert_member" on public.accommodations;
drop policy if exists "accommodations_update_member" on public.accommodations;
drop policy if exists "accommodations_delete_member" on public.accommodations;
create policy "accommodations_select_member" on public.accommodations
  for select to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)));
create policy "accommodations_insert_member" on public.accommodations
  for insert to authenticated with check (
    public.is_household_member(public.trip_household_id(trip_id))
    and exists (select 1 from public.trip_stops s where s.id = stop_id and s.trip_id = accommodations.trip_id)
  );
create policy "accommodations_update_member" on public.accommodations
  for update to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)))
  with check (
    public.is_household_member(public.trip_household_id(trip_id))
    and exists (select 1 from public.trip_stops s where s.id = stop_id and s.trip_id = accommodations.trip_id)
  );
create policy "accommodations_delete_member" on public.accommodations
  for delete to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)));

alter table public.trip_activities enable row level security;
drop policy if exists "activities_household_access" on public.trip_activities;
drop policy if exists "activities_select_member" on public.trip_activities;
drop policy if exists "activities_insert_member" on public.trip_activities;
drop policy if exists "activities_update_member" on public.trip_activities;
drop policy if exists "activities_delete_member" on public.trip_activities;
create policy "activities_select_member" on public.trip_activities
  for select to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)));
create policy "activities_insert_member" on public.trip_activities
  for insert to authenticated with check (
    public.is_household_member(public.trip_household_id(trip_id))
    and exists (select 1 from public.trip_stops s where s.id = stop_id and s.trip_id = trip_activities.trip_id)
  );
create policy "activities_update_member" on public.trip_activities
  for update to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)))
  with check (
    public.is_household_member(public.trip_household_id(trip_id))
    and exists (select 1 from public.trip_stops s where s.id = stop_id and s.trip_id = trip_activities.trip_id)
  );
create policy "activities_delete_member" on public.trip_activities
  for delete to authenticated
  using (public.is_household_member(public.trip_household_id(trip_id)));

grant select, insert, update, delete on
  public.trip_stops, public.transport_legs, public.accommodations, public.trip_activities
to authenticated;
